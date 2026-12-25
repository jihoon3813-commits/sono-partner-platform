"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MAEUM_CATEGORIES, MAEUM_STAGES } from "@/lib/maeum-v2/types";

interface KnowledgeItem {
    _id: string;
    logicalId: string;
    version: number;
    category: string;
    title: string;
    keywords: string;
    answer: string;
    source: string;
    priority: number;
    status: string;
    active: boolean;
    fromSlack?: boolean;
    approvedBy?: string;
    approvedAt?: string;
}

interface ReviewItem {
    _id: string;
    sourceType: string;
    dedupeId: string;
    sourceLabel: string;
    maskedQuestion: string;
    maskedAnswer: string;
    category: string;
    keywords: string;
    priority: number;
    state: string;
    createdAt: string;
}

interface MetricsData {
    summary: {
        activeCount: number;
        totalCount: number;
        draftCount: number;
        slackApprovedCount: number;
        satisfactionPercent: number | null;
        feedbackTotal: number;
        pendingReviewCount: number;
        leadConvertedTotal: number;
    };
    ratings: Array<{
        intent: string;
        mode: string;
        positive: number;
        negative: number;
        percent: number;
    }>;
    reasonCounts: Record<string, number>;
    signalCounts: Record<string, { total: number; converted: number }>;
    usage: {
        monthKST: string;
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
        byFeature: Record<string, number>;
        byOutcome: Record<string, number>;
        last14: Array<{ day: string; tokens: number }>;
    };
}

interface SettingsPayload {
    settings: {
        aiEnabled: boolean;
        model: string;
        budget: number;
        alertThreshold: number;
        hardLimit: boolean;
        lastTestedAt: string;
        lastTestStatus: string;
        updatedAt: string;
    };
    keyConfigured: boolean;
    slackConfigured: boolean;
    models: Array<{ id: string; label: string }>;
}

interface EditorState {
    open: boolean;
    logicalId?: string;
    expectedVersion?: number;
    reviewId?: string;
    fromSlack?: boolean;
    category: string;
    priority: number;
    title: string;
    keywords: string;
    answer: string;
    source: string;
    active: boolean;
}

const EMPTY_EDITOR: EditorState = {
    open: false,
    category: MAEUM_CATEGORIES[0],
    priority: 70,
    title: "",
    keywords: "",
    answer: "",
    source: "관리자 작성",
    active: false,
};

function getAdminHeaders(): Record<string, string> {
    let adminId = "admin";
    try {
        const raw = localStorage.getItem("partnerSession");
        if (raw) {
            const parsed = JSON.parse(raw);
            adminId = parsed.partnerId || parsed.loginId || parsed.name || "admin";
        }
    } catch {
        // fallback
    }
    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-admin-id": adminId,
    };
    const key = process.env.NEXT_PUBLIC_ADMIN_SECRET_KEY;
    if (key) headers["x-admin-key"] = key;
    return headers;
}

const TRIAL_PROMPTS = [
    "어머니를 위해 알아봐요",
    "만 78세세요",
    "36회까지 냈다면?",
    "그럼 85회는?",
    "가입을 고민 중이에요",
    "가입하고 싶어요",
    "오후에 통화할게요",
    "지금은 설명만 들을게요",
];

export default function MaeumChatbotManagement() {
    const [tab, setTab] = useState<"kb" | "feedback" | "slack" | "ai">("kb");
    const [loading, setLoading] = useState(true);
    const [toast, setToast] = useState<string | null>(null);

    const [items, setItems] = useState<KnowledgeItem[]>([]);
    const [reviews, setReviews] = useState<ReviewItem[]>([]);
    const [metrics, setMetrics] = useState<MetricsData | null>(null);
    const [settingsData, setSettingsData] = useState<SettingsPayload | null>(null);

    // Filters
    const [search, setSearch] = useState("");
    const [filterCategory, setFilterCategory] = useState("전체 카테고리");
    const [filterStatus, setFilterStatus] = useState<"전체" | "활성" | "비활성">("전체");

    // Draft organizer
    const [draftInput, setDraftInput] = useState("");
    const [organizing, setOrganizing] = useState(false);

    // Editor modal
    const [editor, setEditor] = useState<EditorState>(EMPTY_EDITOR);
    const [savingEditor, setSavingEditor] = useState(false);

    // Bulk import modal
    const [importOpen, setImportOpen] = useState(false);
    const [importText, setImportText] = useState("");
    const [preflight, setPreflight] = useState<{
        total: number;
        newCount: number;
        duplicates: number;
        conflicts: number;
        errors: Array<number | string>;
        firstTitle: string;
    } | null>(null);
    const [importing, setImporting] = useState(false);

    // Slack ingest
    const [slackSource, setSlackSource] = useState("");
    const [slackText, setSlackText] = useState("");
    const [ingesting, setIngesting] = useState(false);

    // AI Settings form
    const [aiEnabled, setAiEnabled] = useState(true);
    const [aiModel, setAiModel] = useState("gpt-4o-mini");
    const [aiBudget, setAiBudget] = useState(2000000);
    const [aiThreshold, setAiThreshold] = useState(80);
    const [aiHardLimit, setAiHardLimit] = useState(true);
    const [savingSettings, setSavingSettings] = useState(false);
    const [connTestMsg, setConnTestMsg] = useState("");

    // Answer Test modal
    const [testOpen, setTestOpen] = useState(false);
    const [testInput, setTestInput] = useState("");
    const [testSession, setTestSession] = useState<string | null>(null);
    const [testHistory, setTestHistory] = useState<Array<{ q: string; a: string; meta: string }>>([]);
    const [testStageText, setTestStageText] = useState("새 대화 · 정보 탐색");
    const [testing, setTesting] = useState(false);

    const notify = (msg: string) => {
        setToast(msg);
        setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3600);
    };

    const loadAll = useCallback(async () => {
        setLoading(true);
        const headers = getAdminHeaders();
        try {
            const [kbRes, revRes, metRes, setRes] = await Promise.all([
                fetch("/api/admin/maeum/knowledge", { headers }),
                fetch("/api/admin/maeum/reviews", { headers }),
                fetch("/api/admin/maeum/metrics", { headers }),
                fetch("/api/admin/maeum/settings", { headers }),
            ]);
            const [kb, rev, met, set] = await Promise.all([
                kbRes.json(),
                revRes.json(),
                metRes.json(),
                setRes.json(),
            ]);
            if (kb.success) setItems(kb.items || []);
            if (rev.success) setReviews(rev.items || []);
            if (met.success) setMetrics(met);
            if (set.success) {
                setSettingsData(set);
                setAiEnabled(Boolean(set.settings.aiEnabled));
                setAiModel(set.settings.model || "gpt-4o-mini");
                setAiBudget(Number(set.settings.budget || 2000000));
                setAiThreshold(Number(set.settings.alertThreshold ?? 80));
                setAiHardLimit(set.settings.hardLimit !== false);
            }
        } catch {
            notify("데이터를 불러오지 못했습니다.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadAll();
    }, [loadAll]);

    const filteredItems = useMemo(() => {
        const q = search.trim().toLowerCase();
        return items.filter(
            (k) =>
                (filterCategory === "전체 카테고리" || k.category === filterCategory) &&
                (filterStatus === "전체" || (filterStatus === "활성") === k.active) &&
                (!q || [k.title, k.keywords, k.answer, k.source].join(" ").toLowerCase().includes(q))
        );
    }, [items, search, filterCategory, filterStatus]);

    const handleToggleActive = async (item: KnowledgeItem) => {
        const next = !item.active;
        if (!window.confirm(`"${item.title}" 항목을 ${next ? "활성화" : "비활성화"}할까요?`)) return;
        const res = await fetch(`/api/admin/maeum/knowledge/${encodeURIComponent(item.logicalId)}`, {
            method: "PATCH",
            headers: getAdminHeaders(),
            body: JSON.stringify({ active: next, expectedVersion: item.version }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) return notify(data.message || "상태 변경 실패");
        notify(next ? "지식을 활성화했습니다." : "지식을 비활성화했습니다.");
        void loadAll();
    };

    const handleArchive = async (item: KnowledgeItem) => {
        if (!window.confirm(`"${item.title}" 항목을 보관(삭제) 처리할까요?`)) return;
        const res = await fetch(`/api/admin/maeum/knowledge/${encodeURIComponent(item.logicalId)}`, {
            method: "DELETE",
            headers: getAdminHeaders(),
        });
        const data = await res.json();
        if (!res.ok || !data.success) return notify(data.message || "보관 처리 실패");
        notify("항목을 보관 처리했습니다.");
        void loadAll();
    };

    const handleActivateAll = async () => {
        const inactiveCount = items.filter((i) => !i.active).length;
        if (!inactiveCount) return;
        if (!window.confirm(`검수 대기 중인 비활성 지식 ${inactiveCount}건을 모두 승인·활성화할까요?`)) return;
        const res = await fetch("/api/admin/maeum/knowledge/activate-all", {
            method: "POST",
            headers: getAdminHeaders(),
        });
        const data = await res.json();
        if (!res.ok || !data.success) return notify(data.message || "일괄 활성화 실패");
        notify(`${data.activated}건을 승인·활성화했습니다.`);
        void loadAll();
    };

    const handleOrganize = async () => {
        if (!draftInput.trim()) return notify("안내 문구를 입력해 주세요.");
        setOrganizing(true);
        try {
            const res = await fetch("/api/admin/maeum/organize", {
                method: "POST",
                headers: getAdminHeaders(),
                body: JSON.stringify({ text: draftInput }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) return notify(data.message || "FAQ 정리 실패");
            setEditor({
                open: true,
                category: data.draft.category,
                priority: 70,
                title: data.draft.title,
                keywords: data.draft.keywords,
                answer: data.draft.answer,
                source: data.mode === "openai" ? "AI 초안 정리 · 검수 필요" : "규칙 초안 정리 · 검수 필요",
                active: false,
            });
            setDraftInput("");
        } finally {
            setOrganizing(false);
        }
    };

    const handleSaveEditor = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingEditor(true);
        try {
            const res = await fetch("/api/admin/maeum/knowledge", {
                method: "POST",
                headers: getAdminHeaders(),
                body: JSON.stringify({
                    logicalId: editor.logicalId,
                    expectedVersion: editor.expectedVersion,
                    reviewId: editor.reviewId,
                    fromSlack: editor.fromSlack,
                    category: editor.category,
                    priority: Number(editor.priority),
                    title: editor.title,
                    keywords: editor.keywords,
                    answer: editor.answer,
                    source: editor.source,
                    active: editor.active,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) return notify(data.message || "저장 실패");
            setEditor(EMPTY_EDITOR);
            notify(editor.reviewId ? "검수 승인 및 지식 반영이 완료되었습니다." : "저장되었습니다.");
            void loadAll();
        } finally {
            setSavingEditor(false);
        }
    };

    const runPreflight = async (opts: { useDefaultFaq100?: boolean; rawText?: string }) => {
        setImporting(true);
        try {
            const res = await fetch("/api/admin/maeum/knowledge/import", {
                method: "POST",
                headers: getAdminHeaders(),
                body: JSON.stringify({ mode: "preflight", ...opts }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) return notify(data.message || "검사 실패");
            setPreflight({
                total: data.total,
                newCount: data.newCount,
                duplicates: data.duplicates,
                conflicts: data.conflicts,
                errors: data.errors || [],
                firstTitle: data.firstTitle || "",
            });
        } finally {
            setImporting(false);
        }
    };

    const commitImport = async () => {
        if (!preflight || preflight.errors.length > 0 || preflight.newCount === 0) return;
        setImporting(true);
        try {
            const res = await fetch("/api/admin/maeum/knowledge/import", {
                method: "POST",
                headers: getAdminHeaders(),
                body: JSON.stringify({
                    mode: "commit",
                    useDefaultFaq100: !importText.trim(),
                    rawText: importText.trim() || undefined,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) return notify(data.message || "일괄 등록 실패");
            setImportOpen(false);
            setImportText("");
            setPreflight(null);
            notify(`신규 ${data.inserted}건 등록 (중복 ${data.duplicates} · 충돌 ${data.conflicts})`);
            void loadAll();
        } finally {
            setImporting(false);
        }
    };

    const handleDownloadFaq100 = async () => {
        const res = await fetch("/api/admin/maeum/knowledge/import", { headers: getAdminHeaders() });
        if (!res.ok) return notify("다운로드 실패");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "Maeum5-FAQ-100.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
    };

    const handleSlackIngest = async () => {
        if (!slackText.trim()) return notify("상담 예시 문구를 입력해 주세요.");
        setIngesting(true);
        try {
            const res = await fetch("/api/admin/maeum/reviews", {
                method: "POST",
                headers: getAdminHeaders(),
                body: JSON.stringify({ sourceLabel: slackSource || "슬랙 상담 전사", text: slackText }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) return notify(data.message || "검수 요청 실패");
            setSlackSource("");
            setSlackText("");
            notify(`검수함에 ${data.added}건 추가 (중복 ${data.skipped}건)`);
            void loadAll();
        } finally {
            setIngesting(false);
        }
    };

    const handleRejectReview = async (reviewId: string) => {
        const res = await fetch("/api/admin/maeum/reviews", {
            method: "POST",
            headers: getAdminHeaders(),
            body: JSON.stringify({ action: "reject", reviewId }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) return notify(data.message || "제외 처리 실패");
        notify("검수 항목을 제외했습니다.");
        void loadAll();
    };

    const handleSaveSettings = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingSettings(true);
        try {
            const res = await fetch("/api/admin/maeum/settings", {
                method: "PATCH",
                headers: getAdminHeaders(),
                body: JSON.stringify({
                    aiEnabled,
                    model: aiModel,
                    budget: Number(aiBudget),
                    alertThreshold: Number(aiThreshold),
                    hardLimit: aiHardLimit,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) return notify(data.message || "설정 저장 실패");
            notify("AI 설정을 저장했습니다.");
            void loadAll();
        } finally {
            setSavingSettings(false);
        }
    };

    const handleConnectionTest = async () => {
        setConnTestMsg("연결을 확인하고 있습니다...");
        const res = await fetch("/api/admin/maeum/test", {
            method: "POST",
            headers: getAdminHeaders(),
            body: JSON.stringify({ action: "connection" }),
        });
        const data = await res.json();
        setConnTestMsg(data.message || "응답 없음");
        void loadAll();
    };

    const runAnswerTest = async (question: string) => {
        const q = question.trim();
        if (!q || testing) return;
        setTestInput("");
        setTesting(true);
        try {
            const res = await fetch("/api/admin/maeum/test", {
                method: "POST",
                headers: getAdminHeaders(),
                body: JSON.stringify({ action: "chat", question: q, sessionToken: testSession }),
            });
            const data = await res.json();
            if (data.sessionToken) setTestSession(data.sessionToken);
            setTestStageText(
                `${data.stageLabel || "탐색"} · 대상: ${data.person || "미선택"} · 회차: ${data.paid ? `${data.paid}회` : "—"} · 시간: ${data.time || "상시"}${data.noCall ? " · 권유중지" : ""}`
            );
            setTestHistory((prev) => [
                ...prev,
                {
                    q,
                    a: data.answer || "응답 없음",
                    meta: `mode=${data.mode} · id=${data.id} · 출처=${data.source || "없음"}${data.reason ? ` · 사유=${data.reason}` : ""}`,
                },
            ]);
        } finally {
            setTesting(false);
        }
    };

    const resetAnswerTest = () => {
        setTestSession(null);
        setTestHistory([]);
        setTestStageText("새 대화 · 정보 탐색");
    };

    const summary = metrics?.summary;
    const usagePercent = Math.min(
        100,
        Math.round(((metrics?.usage.totalTokens || 0) / Math.max(1, aiBudget)) * 100)
    );
    const maxDaily = Math.max(1, ...(metrics?.usage.last14 || []).map((d) => d.tokens));

    return (
        <div className="space-y-5">
            {toast && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[1200] bg-[#122f3f] text-white text-xs font-bold px-5 py-3 rounded-xl shadow-xl">
                    {toast}
                </div>
            )}

            {/* Header */}
            <div className="adm-panel p-5 md:p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="text-[11px] font-bold text-[#007f72] tracking-wider uppercase">총괄 어드민 / 운영관리 / 챗봇 지식관리</div>
                    <h1 className="text-xl md:text-2xl font-bold text-[#122f3f] mt-1">마음든든 5 AI 챗봇 지식관리</h1>
                    <p className="text-xs text-[#506473] mt-1">
                        승인된 지식만 고객 AI 상담에 사용됩니다. ·{" "}
                        <Link href="/products/maeum-v2" target="_blank" className="text-[#007f72] underline font-bold">
                            검수용 PC 랜딩 ↗
                        </Link>{" "}
                        ·{" "}
                        <Link href="/products/maeum-v2/mobile" target="_blank" className="text-[#007f72] underline font-bold">
                            모바일 시안 ↗
                        </Link>{" "}
                        ·{" "}
                        <Link href="/products/maeum-v2/faq" target="_blank" className="text-[#007f72] underline font-bold">
                            100문답 읽기 ↗
                        </Link>
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => { resetAnswerTest(); setTestOpen(true); }}
                    className="px-4 py-2.5 rounded-lg bg-[#007f72] hover:bg-[#00695f] text-white text-xs font-bold cursor-pointer"
                >
                    답변 테스트
                </button>
            </div>

            {/* 4 KPI Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="adm-panel p-4">
                    <div className="text-xs text-[#506473] font-semibold">활성 지식 / 전체</div>
                    <div className="text-2xl font-bold text-[#007f72] mt-1 tabular-nums">
                        {summary ? `${summary.activeCount} / ${summary.totalCount}건` : "—"}
                    </div>
                </div>
                <div className="adm-panel p-4">
                    <div className="text-xs text-[#506473] font-semibold">슬랙 반영 지식</div>
                    <div className="text-2xl font-bold text-[#122f3f] mt-1 tabular-nums">
                        {summary ? `${summary.slackApprovedCount}건` : "—"}
                    </div>
                </div>
                <div className="adm-panel p-4">
                    <div className="text-xs text-[#506473] font-semibold">익명 답변 만족도</div>
                    <div className="text-2xl font-bold text-[#122f3f] mt-1 tabular-nums">
                        {summary?.satisfactionPercent !== null && summary?.satisfactionPercent !== undefined
                            ? `${summary.satisfactionPercent}%`
                            : "—"}
                    </div>
                </div>
                <div className="adm-panel p-4">
                    <div className="text-xs text-[#506473] font-semibold">슬랙 검수 대기</div>
                    <div className="text-2xl font-bold text-[#122f3f] mt-1 tabular-nums">
                        {summary ? `${summary.pendingReviewCount}건` : "—"}
                    </div>
                </div>
            </div>

            {/* 4 Tabs */}
            <div className="flex border-b border-[#cfdbdf] gap-6 overflow-x-auto">
                {[
                    { id: "kb", label: "승인 지식베이스" },
                    { id: "feedback", label: "익명 답변 피드백" },
                    { id: "slack", label: "슬랙 상담 검수" },
                    { id: "ai", label: "AI 설정 · 사용량" },
                ].map((t) => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id as typeof tab)}
                        className={`pb-3 text-sm font-bold whitespace-nowrap border-b-[3px] transition-colors cursor-pointer ${
                            tab === t.id
                                ? "text-[#007f72] border-[#007f72]"
                                : "text-[#586e7b] border-transparent hover:text-[#122f3f]"
                        }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* Tab 1: 지식베이스 */}
            {tab === "kb" && (
                <div className="space-y-4">
                    <div className="adm-panel p-5">
                        <h2 className="text-sm font-bold text-[#122f3f]">안내 문구를 FAQ로 정리하기</h2>
                        <p className="text-xs text-[#506473] mt-1">상담에 쓸 문구를 입력하면 편집 가능한 초안을 생성합니다. (검수 전 비활성)</p>
                        <div className="flex flex-col sm:flex-row gap-2.5 mt-3">
                            <textarea
                                value={draftInput}
                                onChange={(e) => setDraftInput(e.target.value)}
                                rows={2}
                                maxLength={1000}
                                placeholder="예) 부모님 두 분을 한 구좌로 지정할 수 있나요? 한 구좌에는 한 분만 지정할 수 있습니다."
                                className="flex-1 border border-[#cbd9da] rounded-lg p-2.5 text-sm"
                            />
                            <button
                                type="button"
                                onClick={handleOrganize}
                                disabled={organizing}
                                className="px-4 py-2.5 rounded-lg bg-[#122f3f] text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
                            >
                                {organizing ? "정리 중..." : "FAQ로 정리"}
                            </button>
                        </div>
                    </div>

                    <div className="adm-panel p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <h2 className="text-sm font-bold text-[#122f3f]">
                                지식 목록 <span className="text-[#007f72] ml-1">{filteredItems.length}건</span>
                            </h2>
                            <div className="flex flex-wrap gap-2">
                                <button type="button" onClick={handleActivateAll} disabled={items.every((i) => i.active)} className="adm-btn small disabled:opacity-40">
                                    전체 활성
                                </button>
                                <button type="button" onClick={handleDownloadFaq100} className="adm-btn small">
                                    100문답 JSON ↓
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setImportText(""); setPreflight(null); setImportOpen(true); }}
                                    className="adm-btn small"
                                >
                                    일괄 등록
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEditor({ ...EMPTY_EDITOR, open: true })}
                                    className="px-3.5 py-2 rounded-lg bg-[#007f72] text-white text-xs font-bold cursor-pointer"
                                >
                                    + 지식 등록
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2 mb-4">
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="제목, 키워드, 답변 검색"
                                className="flex-1 min-w-[200px] border border-[#cbd9da] rounded-lg px-3 py-2 text-xs"
                            />
                            <select
                                value={filterCategory}
                                onChange={(e) => setFilterCategory(e.target.value)}
                                className="border border-[#cbd9da] rounded-lg px-3 py-2 text-xs bg-white"
                            >
                                <option value="전체 카테고리">전체 카테고리</option>
                                {MAEUM_CATEGORIES.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                            <select
                                value={filterStatus}
                                onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
                                className="border border-[#cbd9da] rounded-lg px-3 py-2 text-xs bg-white"
                            >
                                <option value="전체">상태 전체</option>
                                <option value="활성">활성</option>
                                <option value="비활성">비활성 (검수 대기)</option>
                            </select>
                        </div>

                        {loading ? (
                            <div className="py-10 text-center text-xs text-[#506473]">불러오는 중...</div>
                        ) : filteredItems.length === 0 ? (
                            <div className="py-10 text-center text-xs text-[#506473] bg-[#f6f9fa] rounded-lg">
                                일치하는 지식이 없습니다. 상단의 &apos;일괄 등록&apos;에서 FAQ 100개를 검수 대기 상태로 등록할 수 있습니다.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-[#f1f5f7] text-[#586f7a]">
                                            <th className="p-3 whitespace-nowrap">상태</th>
                                            <th className="p-3">제목 · 출처</th>
                                            <th className="p-3">키워드</th>
                                            <th className="p-3">답변 가이드</th>
                                            <th className="p-3 whitespace-nowrap">관리</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredItems.map((k) => (
                                            <tr key={k._id} className="border-b border-[#e8eef0] align-top">
                                                <td className="p-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleActive(k)}
                                                        className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                                                            k.active
                                                                ? "bg-[#e2f7ee] text-[#08765a]"
                                                                : "bg-[#eef0f1] text-[#627280]"
                                                        }`}
                                                    >
                                                        {k.active ? "활성" : "검수대기"}
                                                    </button>
                                                </td>
                                                <td className="p-3 min-w-[220px]">
                                                    <span className="text-[11px] font-bold text-[#007f72]">{k.category}</span>
                                                    <div className="font-bold text-[#122f3f] mt-0.5">{k.title}</div>
                                                    <div className="text-[11px] text-[#647783] mt-0.5">
                                                        우선순위 {k.priority} · {k.source} · v{k.version}
                                                    </div>
                                                </td>
                                                <td className="p-3 max-w-[180px] text-[#4b616d]">{k.keywords}</td>
                                                <td className="p-3 max-w-[340px] text-[#354858] leading-relaxed">{k.answer}</td>
                                                <td className="p-3 whitespace-nowrap space-x-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setEditor({
                                                                open: true,
                                                                logicalId: k.logicalId,
                                                                expectedVersion: k.version,
                                                                fromSlack: k.fromSlack,
                                                                category: k.category,
                                                                priority: k.priority,
                                                                title: k.title,
                                                                keywords: k.keywords,
                                                                answer: k.answer,
                                                                source: k.source,
                                                                active: k.active,
                                                            })
                                                        }
                                                        className="text-[#007f72] font-bold hover:underline cursor-pointer"
                                                    >
                                                        수정
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleArchive(k)}
                                                        className="text-[#b91c1c] font-bold hover:underline cursor-pointer"
                                                    >
                                                        삭제
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Tab 2: 익명 답변 피드백 & 가입 의향 통계 */}
            {tab === "feedback" && (
                <div className="space-y-4">
                    <div className="adm-panel p-5">
                        <h2 className="text-sm font-bold text-[#122f3f]">신청 직전 상담 의향 및 전환 통계</h2>
                        <p className="text-xs text-[#506473] mt-1">상담 요약 공유에 명시 동의하여 접수된 익명 통계만 집계합니다.</p>
                        <div className="flex flex-wrap gap-2 mt-4">
                            {(["explore", "compare", "call", "join"] as const).map((st) => {
                                const d = metrics?.signalCounts?.[st] || { total: 0, converted: 0 };
                                return (
                                    <span key={st} className="px-3.5 py-2 rounded-full bg-[#e7f5f0] text-[#03675e] text-xs font-bold">
                                        {MAEUM_STAGES[st]} {d.total}건 (상담전환 {d.converted}건)
                                    </span>
                                );
                            })}
                        </div>
                    </div>

                    <div className="adm-panel p-5">
                        <h2 className="text-sm font-bold text-[#122f3f]">익명 답변 만족도</h2>
                        <p className="text-xs text-[#506473] mt-1">질문 원문과 개인정보는 저장하지 않습니다.</p>
                        <div className="flex flex-wrap gap-2 mt-3 mb-4">
                            {Object.entries(metrics?.reasonCounts || {}).map(([k, v]) => (
                                <span key={k} className="px-3 py-1.5 rounded-lg bg-[#eff4f6] text-xs font-semibold text-[#354858]">
                                    {k} {v}건
                                </span>
                            ))}
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-[#f1f5f7] text-[#586f7a]">
                                        <th className="p-3">질문 유형</th>
                                        <th className="p-3">응답 방식</th>
                                        <th className="p-3">도움이 됐어요</th>
                                        <th className="p-3">아쉬워요</th>
                                        <th className="p-3">만족률</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {!metrics?.ratings?.length ? (
                                        <tr><td colSpan={5} className="p-6 text-center text-[#647783]">아직 평가 데이터가 없습니다.</td></tr>
                                    ) : (
                                        metrics.ratings.map((r, i) => (
                                            <tr key={i} className="border-b border-[#e8eef0]">
                                                <td className="p-3 font-semibold">{r.intent}</td>
                                                <td className="p-3">{r.mode}</td>
                                                <td className="p-3">{r.positive}</td>
                                                <td className="p-3">{r.negative}</td>
                                                <td className="p-3 font-bold text-[#007f72]">{r.percent}%</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Tab 3: 슬랙 상담 검수 */}
            {tab === "slack" && (
                <div className="space-y-4">
                    <div className="adm-panel p-5 space-y-3">
                        <h2 className="text-sm font-bold text-[#122f3f]">슬랙 상담 전사 가져오기</h2>
                        <p className="text-xs text-[#506473]">개인정보(전화번호, 이메일, 주민번호, 주소)를 자동 마스킹한 뒤 검수함에 넣습니다. 승인 전에는 응답에 사용되지 않습니다.</p>
                        <input
                            value={slackSource}
                            onChange={(e) => setSlackSource(e.target.value)}
                            placeholder="출처 메모 (예: #마음든든-상담QA)"
                            maxLength={70}
                            className="w-full max-w-md border border-[#cbd9da] rounded-lg px-3 py-2 text-xs"
                        />
                        <textarea
                            value={slackText}
                            onChange={(e) => setSlackText(e.target.value)}
                            rows={5}
                            placeholder={"질문: 부모님 두 분 모두 지정 가능한가요?\n답변: 한 구좌에는 한 분만 사전 지정할 수 있습니다."}
                            className="w-full border border-[#cbd9da] rounded-lg p-3 text-xs"
                        />
                        <div className="flex gap-2 justify-end">
                            <button
                                type="button"
                                onClick={() => setSlackText("질문: 부모님 두 분 모두 지정할 수 있나요?\n답변: 한 구좌에는 한 분만 미리 지정할 수 있어요.")}
                                className="adm-btn small"
                            >
                                예문 넣기
                            </button>
                            <button
                                type="button"
                                onClick={handleSlackIngest}
                                disabled={ingesting}
                                className="px-4 py-2 rounded-lg bg-[#007f72] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                                {ingesting ? "처리 중..." : "마스킹 후 검수 요청"}
                            </button>
                        </div>
                    </div>

                    <div className="adm-panel p-5">
                        <h2 className="text-sm font-bold text-[#122f3f] mb-3">전사 검수함</h2>
                        {reviews.length === 0 ? (
                            <div className="py-8 text-center text-xs text-[#647783] bg-[#f6f9fa] rounded-lg">검수할 상담이 없습니다.</div>
                        ) : (
                            <div className="divide-y divide-[#e8eef0]">
                                {reviews.map((r) => (
                                    <div key={r._id} className="py-4 flex flex-wrap items-start justify-between gap-3">
                                        <div className="flex-1 min-w-[240px]">
                                            <div className="text-[11px] font-bold text-[#506473]">
                                                <span className={r.state === "pending" ? "text-[#007f72]" : r.state === "approved" ? "text-[#08765a]" : "text-[#9ca3af]"}>
                                                    {r.state === "pending" ? "검수대기" : r.state === "approved" ? "승인완료" : "제외됨"}
                                                </span>{" "}
                                                · {r.sourceLabel}
                                            </div>
                                            <div className="font-bold text-sm text-[#122f3f] mt-1">{r.maskedQuestion}</div>
                                            <p className="text-xs text-[#354858] mt-1">{r.maskedAnswer}</p>
                                        </div>
                                        {r.state === "pending" && (
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setEditor({
                                                            open: true,
                                                            reviewId: r._id,
                                                            fromSlack: true,
                                                            category: r.category,
                                                            priority: r.priority,
                                                            title: r.maskedQuestion,
                                                            keywords: r.keywords,
                                                            answer: r.maskedAnswer,
                                                            source: r.sourceLabel,
                                                            active: true,
                                                        })
                                                    }
                                                    className="px-3 py-1.5 rounded-lg bg-[#007f72] text-white text-xs font-bold cursor-pointer"
                                                >
                                                    검수 · 승인
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleRejectReview(r._id)}
                                                    className="adm-btn small"
                                                >
                                                    제외
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Tab 4: AI 설정 · 사용량 */}
            {tab === "ai" && (
                <div className="space-y-4">
                    <div className="adm-panel p-5">
                        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                            <h2 className="text-sm font-bold text-[#122f3f]">OpenAI API 설정</h2>
                            <span className={`px-3 py-1 rounded-full text-[11px] font-bold ${settingsData?.keyConfigured ? "bg-[#e2f7ee] text-[#08765a]" : "bg-[#fff3cd] text-[#854d0e]"}`}>
                                {settingsData?.keyConfigured ? "서버 환경변수 연결됨 (OPENAI_API_KEY)" : "미설정 · 기본 안내 모드 동작중"}
                            </span>
                        </div>
                        <p className="text-xs text-[#506473] mb-4">
                            API 키는 서버 환경변수(Vercel / `.env.local`)에서만 관리되며 브라우저로 노출되지 않습니다.
                        </p>

                        <form onSubmit={handleSaveSettings} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <label className="text-xs font-bold text-[#354858]">
                                    응답 방식
                                    <select
                                        value={aiEnabled ? "ai" : "rule"}
                                        onChange={(e) => setAiEnabled(e.target.value === "ai")}
                                        className="w-full mt-1 border border-[#cbd9da] rounded-lg px-3 py-2 text-xs bg-white"
                                    >
                                        <option value="rule">기본 안내 전용 (외부 호출 중지)</option>
                                        <option value="ai">OpenAI 보조 상담 활성화</option>
                                    </select>
                                </label>
                                <label className="text-xs font-bold text-[#354858]">
                                    사용 모델
                                    <select
                                        value={aiModel}
                                        onChange={(e) => setAiModel(e.target.value)}
                                        className="w-full mt-1 border border-[#cbd9da] rounded-lg px-3 py-2 text-xs bg-white"
                                    >
                                        {(settingsData?.models || [{ id: "gpt-4o-mini", label: "gpt-4o-mini" }]).map((m) => (
                                            <option key={m.id} value={m.id}>{m.label}</option>
                                        ))}
                                    </select>
                                </label>
                                <label className="text-xs font-bold text-[#354858]">
                                    월간 토큰 예산
                                    <input
                                        type="number"
                                        min={1000}
                                        max={100000000}
                                        value={aiBudget}
                                        onChange={(e) => setAiBudget(Number(e.target.value))}
                                        className="w-full mt-1 border border-[#cbd9da] rounded-lg px-3 py-2 text-xs"
                                    />
                                </label>
                            </div>
                            <label className="flex items-center gap-2 text-xs font-semibold text-[#354858]">
                                <input type="checkbox" checked={aiHardLimit} onChange={(e) => setAiHardLimit(e.target.checked)} />
                                예산 초과 시 자동으로 OpenAI 호출 차단 및 기본 안내 유지
                            </label>
                            <div className="flex gap-2 justify-end">
                                <button type="button" onClick={handleConnectionTest} className="adm-btn small">연결 테스트</button>
                                <button type="submit" disabled={savingSettings} className="px-4 py-2 rounded-lg bg-[#122f3f] text-white text-xs font-bold cursor-pointer">
                                    {savingSettings ? "저장 중..." : "설정 저장"}
                                </button>
                            </div>
                        </form>
                        {connTestMsg && <p className="mt-3 text-xs font-bold text-[#007f72]">{connTestMsg}</p>}
                    </div>

                    <div className="adm-panel p-5">
                        <h2 className="text-sm font-bold text-[#122f3f]">이번 달 사용량 ({metrics?.usage.monthKST || "—"})</h2>
                        <p className="text-xs text-[#506473] mt-1 tabular-nums">
                            {(metrics?.usage.totalTokens || 0).toLocaleString()} / {aiBudget.toLocaleString()} 토큰 · {usagePercent}%
                        </p>
                        <div className="h-2.5 bg-[#edf3f5] rounded-full overflow-hidden mt-2">
                            <div className="h-full bg-[#007f72]" style={{ width: `${usagePercent}%` }} />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                            <div className="bg-[#f3f9f9] p-4 rounded-xl text-xs">
                                <div className="font-bold text-[#122f3f]">기능별 토큰</div>
                                <div className="text-[#506473] mt-1 tabular-nums">
                                    상품 질문 {(metrics?.usage.byFeature.chat || 0).toLocaleString()} · FAQ 정리 {(metrics?.usage.byFeature.organize || 0).toLocaleString()} · 테스트 {(metrics?.usage.byFeature.test || 0).toLocaleString()}
                                </div>
                            </div>
                            <div className="bg-[#f3f9f9] p-4 rounded-xl text-xs">
                                <div className="font-bold text-[#122f3f]">응답 상태 분포</div>
                                <div className="text-[#506473] mt-1 tabular-nums">
                                    성공 {metrics?.usage.byOutcome.success || 0} · 오류 {metrics?.usage.byOutcome.error || 0} · 대체 안내 {metrics?.usage.byOutcome.fallback || 0}
                                </div>
                            </div>
                        </div>

                        <h3 className="text-xs font-bold text-[#122f3f] mt-5 mb-3">최근 14일 일별 토큰</h3>
                        <div className="flex items-end gap-1.5 h-24">
                            {(metrics?.usage.last14 || []).map((d) => (
                                <div key={d.day} className="flex-1 flex flex-col items-center gap-1" title={`${d.day}: ${d.tokens} 토큰`}>
                                    <div
                                        className="w-full rounded-t bg-[#007f72]/80"
                                        style={{ height: `${Math.max(4, Math.round((d.tokens / maxDaily) * 80))}px` }}
                                    />
                                    <span className="text-[9px] text-[#647783]">{d.day.slice(8)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Editor Modal */}
            {editor.open && (
                <div className="fixed inset-0 z-[1100] bg-black/50 flex items-center justify-center p-4" onClick={() => setEditor(EMPTY_EDITOR)}>
                    <form onSubmit={handleSaveEditor} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
                        <div className="flex justify-between items-center border-b border-[#e8eef0] pb-3">
                            <h3 className="text-base font-bold text-[#122f3f]">
                                {editor.reviewId ? "전사 검수 후 승인" : editor.logicalId ? "지식 수정" : "지식 등록"}
                            </h3>
                            <button type="button" onClick={() => setEditor(EMPTY_EDITOR)} className="text-xl text-[#506473]">×</button>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <label className="text-xs font-bold">
                                카테고리
                                <select value={editor.category} onChange={(e) => setEditor({ ...editor, category: e.target.value })} className="w-full mt-1 border border-[#cbd9da] rounded-lg px-2.5 py-2 text-xs">
                                    {MAEUM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </label>
                            <label className="text-xs font-bold">
                                우선순위 (1~100)
                                <input type="number" min={1} max={100} required value={editor.priority} onChange={(e) => setEditor({ ...editor, priority: Number(e.target.value) })} className="w-full mt-1 border border-[#cbd9da] rounded-lg px-2.5 py-2 text-xs" />
                            </label>
                        </div>
                        <label className="block text-xs font-bold">
                            제목
                            <input required maxLength={100} value={editor.title} onChange={(e) => setEditor({ ...editor, title: e.target.value })} className="w-full mt-1 border border-[#cbd9da] rounded-lg px-3 py-2 text-xs" />
                        </label>
                        <label className="block text-xs font-bold">
                            키워드 (쉼표 구분)
                            <input required maxLength={250} value={editor.keywords} onChange={(e) => setEditor({ ...editor, keywords: e.target.value })} className="w-full mt-1 border border-[#cbd9da] rounded-lg px-3 py-2 text-xs" />
                        </label>
                        <label className="block text-xs font-bold">
                            답변 가이드
                            <textarea required rows={5} maxLength={1200} value={editor.answer} onChange={(e) => setEditor({ ...editor, answer: e.target.value })} className="w-full mt-1 border border-[#cbd9da] rounded-lg p-3 text-xs" />
                        </label>
                        <label className="block text-xs font-bold">
                            출처 및 버전
                            <input required maxLength={100} value={editor.source} onChange={(e) => setEditor({ ...editor, source: e.target.value })} className="w-full mt-1 border border-[#cbd9da] rounded-lg px-3 py-2 text-xs" />
                        </label>
                        <label className="flex items-center gap-2 text-xs font-bold">
                            <input type="checkbox" checked={editor.active} onChange={(e) => setEditor({ ...editor, active: e.target.checked })} />
                            검수 승인 후 즉시 활성화
                        </label>
                        <button type="submit" disabled={savingEditor} className="w-full py-3 rounded-lg bg-[#007f72] text-white text-sm font-bold cursor-pointer">
                            {savingEditor ? "저장 중..." : editor.reviewId ? "승인하고 지식에 반영" : "저장"}
                        </button>
                    </form>
                </div>
            )}

            {/* Bulk Import Modal */}
            {importOpen && (
                <div className="fixed inset-0 z-[1100] bg-black/50 flex items-center justify-center p-4" onClick={() => setImportOpen(false)}>
                    <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
                        <div className="flex justify-between items-center border-b border-[#e8eef0] pb-3">
                            <h3 className="text-base font-bold text-[#122f3f]">FAQ 일괄 등록 (검수 대기)</h3>
                            <button type="button" onClick={() => setImportOpen(false)} className="text-xl text-[#506473]">×</button>
                        </div>
                        <p className="text-xs text-[#506473]">기존 항목은 보존하고 신규 항목만 검수 대기(비활성) 상태로 추가합니다. 최대 150건.</p>
                        <button type="button" onClick={() => runPreflight({ useDefaultFaq100: true })} disabled={importing} className="adm-btn small">
                            기본 100문답으로 사전 검사하기
                        </button>
                        <textarea
                            value={importText}
                            onChange={(e) => { setImportText(e.target.value); setPreflight(null); }}
                            rows={5}
                            placeholder="JSON 배열 또는 질문 | 답변 형식 (직접 입력 시 위 기본 100문답 대신 검사)"
                            className="w-full border border-[#cbd9da] rounded-lg p-3 text-xs font-mono"
                        />
                        {importText.trim() && (
                            <button type="button" onClick={() => runPreflight({ rawText: importText })} disabled={importing} className="adm-btn small">
                                입력 내용 검사하기
                            </button>
                        )}
                        {preflight && (
                            <div className="bg-[#e6f8f4] text-[#185c5c] p-3.5 rounded-xl text-xs space-y-1">
                                <div className="font-bold">
                                    전체 {preflight.total}건 · 신규 {preflight.newCount}건 · 중복 {preflight.duplicates}건 · 충돌 {preflight.conflicts}건
                                </div>
                                {preflight.errors.length > 0 && <div className="text-[#b91c1c]">오류 행: {preflight.errors.slice(0, 10).join(", ")}</div>}
                                {preflight.firstTitle && <div>첫 신규 항목: {preflight.firstTitle}</div>}
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={commitImport}
                            disabled={importing || !preflight || preflight.errors.length > 0 || preflight.newCount === 0}
                            className="w-full py-3 rounded-lg bg-[#007f72] text-white text-sm font-bold disabled:opacity-40 cursor-pointer"
                        >
                            {importing ? "등록 중..." : "비활성(검수 대기)으로 등록"}
                        </button>
                    </div>
                </div>
            )}

            {/* Answer Test Modal */}
            {testOpen && (
                <div className="fixed inset-0 z-[1100] bg-black/50 flex items-center justify-center p-4" onClick={() => setTestOpen(false)}>
                    <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-3">
                        <div className="flex justify-between items-center border-b border-[#e8eef0] pb-3">
                            <h3 className="text-base font-bold text-[#122f3f]">연속 답변 테스트</h3>
                            <button type="button" onClick={() => setTestOpen(false)} className="text-xl text-[#506473]">×</button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {TRIAL_PROMPTS.map((p) => (
                                <button key={p} type="button" onClick={() => runAnswerTest(p)} className="px-3 py-1 rounded-full bg-[#e7f5f0] text-[#03675e] text-[11px] font-bold hover:bg-[#cee9e1] cursor-pointer">
                                    {p}
                                </button>
                            ))}
                        </div>
                        <div className="text-xs font-bold text-[#007f72]">{testStageText}</div>
                        <div className="bg-[#f3f9f9] rounded-xl p-3 max-h-[38vh] overflow-y-auto space-y-2.5 text-xs">
                            {testHistory.length === 0 ? (
                                <p className="text-[#647783]">위 예시 버튼을 누르거나 아래에 질문을 입력하세요.</p>
                            ) : (
                                testHistory.map((h, i) => (
                                    <div key={i} className="bg-white p-3 rounded-lg border border-[#dbe5e7]">
                                        <div className="font-bold text-[#122f3f]">Q. {h.q}</div>
                                        <div className="text-[#354858] whitespace-pre-line mt-1">A. {h.a}</div>
                                        <div className="text-[10px] text-[#647783] mt-1.5">{h.meta}</div>
                                    </div>
                                ))
                            )}
                        </div>
                        <form onSubmit={(e) => { e.preventDefault(); void runAnswerTest(testInput); }} className="flex gap-2">
                            <input
                                value={testInput}
                                onChange={(e) => setTestInput(e.target.value)}
                                placeholder="직접 질문해 보세요"
                                maxLength={250}
                                className="flex-1 border border-[#cbd9da] rounded-lg px-3 py-2 text-xs"
                            />
                            <button type="button" onClick={resetAnswerTest} className="adm-btn small">처음부터</button>
                            <button type="submit" disabled={testing} className="px-4 py-2 rounded-lg bg-[#007f72] text-white text-xs font-bold cursor-pointer">
                                {testing ? "확인중..." : "답변 확인"}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
