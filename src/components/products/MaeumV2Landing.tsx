"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { currentMaeumSource, maeumViewPath, observeMaeumVisit } from "@/lib/maeumInstagram";
import MaeumEcontractDrawer from "./MaeumEcontractDrawer";
import MaeumNaverBlogSection from "./MaeumNaverBlogSection";
import { DIALOGUE_ALIASES } from "@/lib/maeum-v2/dialogue";
import { MAEUM_CATEGORIES, MAEUM_PLAN } from "@/lib/maeum-v2/types";
import {
    MAEUM_HYBRID_CATEGORIES,
    MAEUM_MEMBERSHIP_PARTNERS,
    MAEUM_RESORT_RESERVE_STEPS,
    MAEUM_SONO_LOGO_URL,
    type MaeumHybridCategory,
    type MaeumHybridItem,
} from "@/lib/maeum-v2/benefits";

interface MaeumV2LandingProps {
    partnerMode?: boolean;
    partnerUrl?: string;
    partnerName?: string;
    partnerId?: string;
    partnerPhone?: string;
    showStagingBanner?: boolean;
    landingKey?: string;
    hideFooter?: boolean;
}

interface PublicFaqItem {
    id: string;
    category: string;
    title: string;
    answer: string;
    source: string;
    priority: number;
    version: number;
}

interface ChatMessage {
    key: string;
    role: "user" | "bot" | "welcome";
    text: string;
    source?: string;
    mode?: string;
    follow?: string;
    feedbackToken?: string | null;
    rated?: boolean;
    badOpen?: boolean;
    id?: string;
}

interface ChatStateSnapshot {
    person: string;
    stage: string;
    noCall: boolean;
    paid: number | null;
    time: string;
    offer: boolean;
}

const DEFAULT_CHAT_STATE: ChatStateSnapshot = {
    person: "미선택",
    stage: "explore",
    noCall: false,
    paid: null,
    time: "상시",
    offer: false,
};

const FAQ_PREVIEW_IDS = ["both", "period", "who", "exclude", "venue", "refund", "money"];

interface InitialQuickQuestion {
    key: string;
    label: string;
    question: string;
    fallbackId?: string;
    matchTerms: string[];
}

const INITIAL_QUICK_GROUPS: { category: string; items: InitialQuickQuestion[] }[] = [
    {
        category: "상품 이해",
        items: [
            {
                key: "basic",
                label: "마음든든은 어떤 상품인가요?",
                question: "마음든든은 어떤 상품인가요?",
                fallbackId: "basic",
                matchTerms: ["마음든든은어떤", "어떤상조상품"],
            },
        ],
    },
    {
        category: "지정인",
        items: [
            {
                key: "who",
                label: "잔금 면제 대상은 누구로 지정할 수 있나요?",
                question: "잔금 면제 대상은 누구로 지정할 수 있나요?",
                fallbackId: "who",
                matchTerms: ["잔금면제대상은누구", "누구로지정할수있"],
            },
            {
                key: "twoAccountAssign",
                label: "2구좌 가입해서 각각 한 명씩 지정해도 되나요?",
                question: "2구좌 가입해서 각각 한 명씩 지정해도 되나요?",
                matchTerms: ["각각한명씩지정", "2구좌가입해서"],
            },
        ],
    },
    {
        category: "잔금 면제",
        items: [
            {
                key: "qualify",
                label: "남은 회비가 면제되는 조건은 무엇인가요?",
                question: "남은 회비가 면제되는 조건은 무엇인가요?",
                fallbackId: "qualify",
                matchTerms: ["남은회비가면제되는조건", "면제되는조건은무엇"],
            },
        ],
    },
    {
        category: "멤버십",
        items: [
            {
                key: "hotel",
                label: "소노리조트 이용료는 얼마인가요?",
                question: "소노리조트 이용료는 얼마인가요?",
                fallbackId: "hotel",
                matchTerms: ["소노호텔앤리조트이용료", "소노리조트이용료"],
            },
        ],
    },
];

const normalizeQuickMatch = (s: string) =>
    s.normalize("NFKC").toLowerCase().replace(/[\s.,?!·…~。]/g, "");

const PETAL_VARS = [
    { x: "99%", m: "99%", d: "6s", delay: "-0.5s", scale: "0.6", gust: "1" },
    { x: "48%", m: "11%", d: "7.3s", delay: "-2.83s", scale: "0.84", gust: "-1" },
    { x: "93%", m: "101%", d: "8.6s", delay: "-5.16s", scale: "1.08", gust: "1" },
    { x: "53%", m: "19%", d: "9.9s", delay: "-7.49s", scale: "1.32", gust: "-1" },
    { x: "78%", m: "82%", d: "11.2s", delay: "-9.82s", scale: "0.6", gust: "1" },
    { x: "103%", m: "98%", d: "6s", delay: "-12.15s", scale: "0.84", gust: "-1" },
    { x: "64%", m: "60%", d: "7.3s", delay: "-14.48s", scale: "1.08", gust: "1" },
    { x: "46%", m: "27%", d: "8.6s", delay: "-16.81s", scale: "1.32", gust: "-1" },
    { x: "100%", m: "95%", d: "9.9s", delay: "-19.14s", scale: "0.6", gust: "1" },
];

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

function formatPhoneInput(raw: string): string {
    const v = raw.replace(/\D/g, "").slice(0, 11);
    if (v.length <= 3) return v;
    if (v.length <= 7) return `${v.slice(0, 3)}-${v.slice(3)}`;
    return `${v.slice(0, 3)}-${v.slice(3, 7)}-${v.slice(7)}`;
}

function calcBalance(n: number) {
    const safe = Math.max(1, Math.min(MAEUM_PLAN.months, n));
    const paid = safe * MAEUM_PLAN.monthly;
    const rest = MAEUM_PLAN.total - paid;
    const eligible = safe >= MAEUM_PLAN.start && safe <= MAEUM_PLAN.end;
    return {
        n: safe,
        paid,
        rest,
        eligible,
        title: !rest
            ? "96회 납입 완료"
            : eligible
            ? "약정 조건을 충족하면 남은 회비 면제"
            : "잔금 면제 기간 밖이에요",
        body: !rest
            ? "남은 납입금은 없어요. 만기 해약은 181회차부터예요."
            : eligible
            ? "미리 지정한 한 분의 장례에 이용하고 연체 없이 유지하는 등 조건을 모두 충족해야 해요."
            : "이 회차에 장례서비스를 이용하면 남은 회비를 발인 전까지 납부해야 해요.",
    };
}

function Icon({ name }: { name: "logo" | "heart" | "call" | "spark" | "bubble" | "menu" | "sun" | "send" | "doc" }) {
    const paths: Record<string, React.ReactNode> = {
        logo: (
            <>
                <path fill="#00877b" stroke="none" d="M12 21C6 17 1 13 1 7.6A5.7 5.7 0 0 1 11 4C7 5 6 9.5 9.3 13L12 16 17.6 10c1.7-2.1.1-4.6-2-3.7L12 9.7 9.8 7.6 13 4.2C18-1 26 5 22 12c-2 3.4-7 7-10 9Z" />
                <path stroke="#6ec8b0" strokeWidth="2.8" d="m9.4 7.7 3 3" />
            </>
        ),
        heart: <path d="M20.8 5.8a5.6 5.6 0 0 0-8-.2L12 6.5l-.9-.9a5.55 5.55 0 1 0-7.8 7.9l8.7 8 8.7-8a5.6 5.6 0 0 0 .1-7.7Z" />,
        call: <path d="M4.1 3h3.6l2.1 5-2.3 2.2c1.4 3.1 3.5 5.2 6.6 6.5l2.1-2.4 5 2.2v3.6c0 1-.9 1.8-2 1.7C9.6 20.9 3 14.4 2.4 5c-.1-1 .7-2 1.7-2Z" />,
        spark: (
            <>
                <path fill="currentColor" stroke="none" d="M10.3 3c1.6 6.6 2.8 8 9.3 9.5-6.6 1.6-7.7 2.9-9.3 9.5C8.8 15.4 7.5 14.1 1 12.5 7.5 11 8.8 9.6 10.3 3Z" />
                <path d="M19 1v6m-3-3h6m-3 14v4m-2-2h4" />
            </>
        ),
        bubble: (
            <>
                <path d="M6.8 19 3 21l.8-5.2A9 9 0 0 1 2 10.9c0-5 4.5-8.8 10-8.8S22 6 22 11s-4.3 9-10 9c-2 0-3.6-.3-5.2-1Z" />
                <path strokeWidth="2.6" d="M8 11h.1m3.9 0h.1m3.9 0h.1" />
            </>
        ),
        menu: <path d="M3 6h18M3 12h18M3 18h18" />,
        sun: <path d="M2 17h20M5 21h14M6 16a6 6 0 0 1 12 0M12 3v3m-9 4 2 1m16-1-2 1M5 5l2 2m12-2-2 2" />,
        send: <path d="m3 3 19 9-19 9 3-9Zm3 9h15" />,
        doc: <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M9 13h6M9 17h4" />,
    };
    return (
        <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round" width="1.2em" height="1.2em" aria-hidden="true">
            {paths[name]}
        </svg>
    );
}

export default function MaeumV2Landing({
    partnerMode = false,
    partnerUrl = "",
    partnerName = "",
    partnerId = "",
    partnerPhone = "",
    showStagingBanner = false,
    landingKey = "maeum",
    hideFooter = false,
}: MaeumV2LandingProps) {
    // Nav & Dock
    const [navOpen, setNavOpen] = useState(false);
    const [dockVisible, setDockVisible] = useState(false);
    const heroActionsRef = useRef<HTMLDivElement>(null);
    const lastActionsRef = useRef<HTMLDivElement>(null);

    // Animated Hero Scene
    const heroRef = useRef<HTMLElement>(null);
    const heroImgRef = useRef<HTMLImageElement>(null);
    const motherRef = useRef<HTMLImageElement>(null);
    const daughterRef = useRef<HTMLImageElement>(null);
    const [scenePaused, setScenePaused] = useState(false);
    const [sceneIdle, setSceneIdle] = useState(false);

    // Balance Calculator
    const [round, setRound] = useState(36);
    const bal = useMemo(() => calcBalance(round), [round]);

    // Approved FAQ from Convex
    const [publicFaqs, setPublicFaqs] = useState<PublicFaqItem[]>([]);
    const [chatView, setChatView] = useState<"chat" | "faq">("chat");
    const [faqCategory, setFaqCategory] = useState<string>("전체");
    const [faqSearch, setFaqSearch] = useState("");
    const faqCatsRef = useRef<HTMLDivElement>(null);
    const faqDragRef = useRef({ active: false, moved: false, startX: 0, startScrollLeft: 0 });
    const [faqCatsDragging, setFaqCatsDragging] = useState(false);
    const [faqCatsCanLeft, setFaqCatsCanLeft] = useState(false);
    const [faqCatsCanRight, setFaqCatsCanRight] = useState(false);

    useEffect(() => {
        fetch("/api/maeum/faq")
            .then((r) => r.json())
            .then((d) => {
                if (d?.success && Array.isArray(d.items)) setPublicFaqs(d.items);
            })
            .catch(() => {});
    }, []);

    const featuredFaqs = useMemo(() => {
        if (!publicFaqs.length) return [];
        const picked = FAQ_PREVIEW_IDS.map((id) => publicFaqs.find((x) => x.id === id)).filter(
            Boolean
        ) as PublicFaqItem[];
        return picked.length ? picked : publicFaqs.slice(0, 7);
    }, [publicFaqs]);

    const faqCategoryGroups = useMemo(() => {
        const counts = new Map<string, number>();
        for (const item of publicFaqs) {
            counts.set(item.category, (counts.get(item.category) || 0) + 1);
        }
        const ordered = MAEUM_CATEGORIES.filter((c) => counts.has(c)).map((c) => ({
            name: c,
            count: counts.get(c) || 0,
        }));
        const extras = [...counts.entries()]
            .filter(([name]) => !(MAEUM_CATEGORIES as readonly string[]).includes(name))
            .map(([name, count]) => ({ name, count }));
        return [...ordered, ...extras];
    }, [publicFaqs]);

    const filteredModalFaqs = useMemo(() => {
        const q = faqSearch.trim().toLowerCase();
        return publicFaqs.filter(
            (item) =>
                (faqCategory === "전체" || item.category === faqCategory) &&
                (!q || `${item.title} ${item.category} ${item.answer}`.toLowerCase().includes(q))
        );
    }, [publicFaqs, faqCategory, faqSearch]);

    const resolveQuickQuestionId = (item: InitialQuickQuestion): string | undefined => {
        const qNorm = normalizeQuickMatch(item.question);
        const exact = publicFaqs.find((f) => normalizeQuickMatch(f.title) === qNorm);
        if (exact) return exact.id;
        const termHit = publicFaqs.find((f) => {
            const tNorm = normalizeQuickMatch(f.title);
            return item.matchTerms.some((term) => tNorm.includes(term));
        });
        if (termHit) return termHit.id;
        if (item.fallbackId && publicFaqs.some((f) => f.id === item.fallbackId)) {
            return item.fallbackId;
        }
        return item.fallbackId;
    };

    const updateFaqCatArrows = () => {
        const el = faqCatsRef.current;
        if (!el) {
            setFaqCatsCanLeft(false);
            setFaqCatsCanRight(false);
            return;
        }
        setFaqCatsCanLeft(el.scrollLeft > 2);
        setFaqCatsCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    };

    const scrollFaqCats = (dir: -1 | 1) => {
        faqCatsRef.current?.scrollBy({ left: dir * 180, behavior: "smooth" });
    };

    const handleFaqCatsMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        const el = faqCatsRef.current;
        if (!el) return;
        faqDragRef.current = {
            active: true,
            moved: false,
            startX: e.clientX,
            startScrollLeft: el.scrollLeft,
        };
    };

    const handleFaqCatsClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
        if (faqDragRef.current.moved) {
            e.preventDefault();
            e.stopPropagation();
            faqDragRef.current.moved = false;
        }
    };

    useEffect(() => {
        const onMove = (e: MouseEvent) => {
            const drag = faqDragRef.current;
            const el = faqCatsRef.current;
            if (!drag.active || !el) return;
            const dx = e.clientX - drag.startX;
            if (!drag.moved && Math.abs(dx) > 4) {
                drag.moved = true;
                setFaqCatsDragging(true);
            }
            if (drag.moved) {
                e.preventDefault();
                el.scrollLeft = drag.startScrollLeft - dx;
            }
        };
        const onUp = () => {
            if (!faqDragRef.current.active) return;
            faqDragRef.current.active = false;
            setFaqCatsDragging(false);
            // Reset moved flag after click event phase completes
            window.setTimeout(() => {
                faqDragRef.current.moved = false;
            }, 0);
        };
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
        return () => {
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
        };
    }, []);

    // Analytics view beacon
    const journey = useRef<ReturnType<typeof observeMaeumVisit> | null>(null);
    useEffect(() => {
        if (typeof window === "undefined") return;
        const ad = currentMaeumSource();
        const path = ad
            ? maeumViewPath(ad, navigator.userAgent, document.referrer, window.location.search)
            : window.location.pathname;
        if (!path) return;
        let visitorId = "";
        try {
            visitorId = localStorage.getItem("sono_visitor_id") || "";
            if (!visitorId) {
                visitorId = `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
                localStorage.setItem("sono_visitor_id", visitorId);
            }
        } catch {
            visitorId = `v_${Date.now()}`;
        }
        const record = (referrer: string, closing = false) => {
            const body = JSON.stringify({ partnerId: partnerUrl || partnerId || "ADMIN", path, visitorId, referrer });
            const endpoint = "/api/analytics/record";
            if (closing) {
                try {
                    if (navigator.sendBeacon?.(endpoint, new Blob([body], { type: "application/json" }))) return;
                } catch { /* Fall back when the browser rejects the beacon. */ }
            }
            void fetch(endpoint, {
                method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: closing,
            }).catch(() => {});
        };
        if (!ad || path === ad.path) {
            record(ad ? "utm://instagram" : document.referrer || "");
            return;
        }
        // A single visit record keeps event tracking from inflating page views.
        const session = observeMaeumVisit(ref => record(ref, true));
        journey.current = session;
        return () => {
            journey.current = null;
            queueMicrotask(() => session.stop(journey.current === null));
        };
    }, [partnerId, partnerUrl]);

    // Eyelid alignment & animation lifecycle
    useEffect(() => {
        const hero = heroRef.current;
        const photo = heroImgRef.current;
        if (!hero || !photo) return;

        const mobile = window.matchMedia("(max-width: 760px)");
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
        setScenePaused(reduced.matches);

        const place = () => {
            const b = photo.getBoundingClientRect();
            const p = hero.getBoundingClientRect();
            const s = window.getComputedStyle(photo);
            if (!photo.naturalWidth || !b.width || !b.height) return;
            const ar = photo.naturalWidth / photo.naturalHeight;
            const w = s.objectFit === "cover" ? Math.max(b.width, b.height * ar) : b.width;
            const h = s.objectFit === "cover" ? w / ar : b.height;
            const pos = s.objectPosition.split(" ").map((n) => parseFloat(n) / 100 || 0);
            const left = `${b.left - p.left + (b.width - w) * (pos[0] ?? 0.5)}px`;
            const top = `${b.top - p.top + (b.height - h) * (pos[1] ?? 0.5)}px`;
            const src = mobile.matches ? "/maeum-v2/assets/smile-mobile.webp" : "/maeum-v2/assets/smile.webp";
            [motherRef.current, daughterRef.current].forEach((el) => {
                if (!el) return;
                el.style.width = `${w}px`;
                el.style.height = `${h}px`;
                el.style.left = left;
                el.style.top = top;
                if (el.getAttribute("src") !== src) el.src = src;
            });
        };

        const onVis = () => setSceneIdle(document.hidden);
        const onReduced = () => setScenePaused(reduced.matches);

        let io: IntersectionObserver | null = null;
        if ("IntersectionObserver" in window) {
            io = new IntersectionObserver((entries) => {
                setSceneIdle(!entries[0]?.isIntersecting || document.hidden);
            });
            io.observe(hero);
        }

        let ro: ResizeObserver | null = null;
        if ("ResizeObserver" in window) {
            ro = new ResizeObserver(place);
            ro.observe(hero);
            ro.observe(photo);
        }

        photo.addEventListener("load", place);
        window.addEventListener("resize", place);
        document.addEventListener("visibilitychange", onVis);
        mobile.addEventListener?.("change", place);
        reduced.addEventListener?.("change", onReduced);
        place();

        return () => {
            photo.removeEventListener("load", place);
            window.removeEventListener("resize", place);
            document.removeEventListener("visibilitychange", onVis);
            mobile.removeEventListener?.("change", place);
            reduced.removeEventListener?.("change", onReduced);
            io?.disconnect();
            ro?.disconnect();
        };
    }, []);

    // Mobile dock visibility on scroll
    useEffect(() => {
        const updateDock = () => {
            const topRef = heroActionsRef.current?.getBoundingClientRect();
            const botRef = lastActionsRef.current?.getBoundingClientRect();
            if (!topRef || !botRef) return;
            setDockVisible(topRef.bottom < 70 && botRef.top > window.innerHeight - 20);
        };
        window.addEventListener("scroll", updateDock, { passive: true });
        window.addEventListener("resize", updateDock);
        updateDock();
        return () => {
            window.removeEventListener("scroll", updateDock);
            window.removeEventListener("resize", updateDock);
        };
    }, []);

    // AI Chat Modal State
    const [chatOpen, setChatOpen] = useState(false);
    const [chatInput, setChatInput] = useState("");
    const [chatLoading, setChatLoading] = useState(false);
    const [sessionToken, setSessionToken] = useState<string | null>(null);
    const [chatState, setChatState] = useState<ChatStateSnapshot>(DEFAULT_CHAT_STATE);
    const [choices, setChoices] = useState<string[]>(["parents", "self", "grand", "cost", "compare"]);
    const [leadSummary, setLeadSummary] = useState("");
    const [morePrompts, setMorePrompts] = useState(false);
    const [lastAnswerId, setLastAnswerId] = useState("");
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            key: "welcome-0",
            role: "welcome",
            text: "부모님을 위해 준비 중이신가요?",
        },
    ]);
    const chatLogRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (chatLogRef.current) {
            chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
        }
    }, [messages, chatLoading]);

    useEffect(() => {
        if (!chatOpen || chatView !== "faq") return;
        const el = faqCatsRef.current;
        if (!el) return;
        const raf = window.requestAnimationFrame(updateFaqCatArrows);
        const onWheel = (e: WheelEvent) => {
            if (el.scrollWidth <= el.clientWidth) return;
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                el.scrollLeft += e.deltaY;
            }
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        let ro: ResizeObserver | null = null;
        if ("ResizeObserver" in window) {
            ro = new ResizeObserver(updateFaqCatArrows);
            ro.observe(el);
        }
        window.addEventListener("resize", updateFaqCatArrows);
        return () => {
            window.cancelAnimationFrame(raf);
            el.removeEventListener("wheel", onWheel);
            ro?.disconnect();
            window.removeEventListener("resize", updateFaqCatArrows);
        };
    }, [chatOpen, chatView, faqCategoryGroups.length]);

    const resetChat = () => {
        setSessionToken(null);
        setChatState(DEFAULT_CHAT_STATE);
        setChoices(["parents", "self", "grand", "cost", "compare"]);
        setLeadSummary("");
        setLastAnswerId("");
        setMorePrompts(false);
        setChatInput("");
        setMessages([{ key: `welcome-${Date.now()}`, role: "welcome", text: "부모님을 위해 준비 중이신가요?" }]);
    };

    const sendMessage = async (text: string, manualId?: string) => {
        const trimmed = text.trim();
        if (!trimmed || chatLoading) return;
        setChatInput("");
        setMorePrompts(false);

        const userMsgKey = `u-${Date.now()}`;
        setMessages((prev) => [...prev, { key: userMsgKey, role: "user", text: trimmed }]);
        setChatLoading(true);

        try {
            const res = await fetch("/api/maeum/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    question: trimmed,
                    manualId,
                    selectedRound: round,
                    sessionToken,
                    transmissionAllowed: true,
                }),
            });
            const data = await res.json();
            if (data.mode === "blocked") {
                setMessages((prev) => prev.filter((m) => m.key !== userMsgKey));
            }
            if (data.sessionToken) setSessionToken(data.sessionToken);
            if (data.state) setChatState(data.state);
            if (Array.isArray(data.choices)) setChoices(data.choices);
            if (typeof data.leadSummary === "string") setLeadSummary(data.leadSummary);
            setLastAnswerId(data.id || "");

            setMessages((prev) => [
                ...prev,
                {
                    key: `b-${Date.now()}`,
                    role: "bot",
                    id: data.id,
                    text: data.answer || "답변을 불러오지 못했어요.",
                    source: data.source,
                    mode: data.mode,
                    follow: data.follow,
                    feedbackToken: data.feedbackToken,
                },
            ]);
        } catch {
            setMessages((prev) => [
                ...prev,
                {
                    key: `err-${Date.now()}`,
                    role: "bot",
                    text: "일시적으로 답변을 불러오지 못했어요. 잠시 후 다시 시도하거나 전화 상담 신청을 이용해 주세요.",
                },
            ]);
        } finally {
            setChatLoading(false);
        }
    };

    const openChat = (autoText?: string, manualId?: string) => {
        journey.current?.mark("chat");
        setChatOpen(true);
        if (autoText) {
            void sendMessage(autoText, manualId);
        }
    };

    const voteAnswer = async (msgKey: string, feedbackToken: string, rating: 1 | -1, reasonTag?: string) => {
        setMessages((prev) =>
            prev.map((m) => (m.key === msgKey ? { ...m, rated: true, badOpen: false } : m))
        );
        try {
            await fetch("/api/maeum/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ feedbackToken, rating, reasonTag }),
            });
        } catch {
            // Anonymous feedback failure is non-blocking
        }
    };

    // Lead Form Modal State
    const [leadOpen, setLeadOpen] = useState(false);
    const [leadFromChat, setLeadFromChat] = useState(false);
    const [shareSummary, setShareSummary] = useState(false); // 초기 미선택 필수
    const [leadWho, setLeadWho] = useState("부모님");
    const [leadWhen, setLeadWhen] = useState("상시");
    const [leadName, setLeadName] = useState("");
    const [leadPhone, setLeadPhone] = useState("");
    const [leadNote, setLeadNote] = useState("");
    const [leadAgreed, setLeadAgreed] = useState(false);
    const [leadSubmitting, setLeadSubmitting] = useState(false);
    const [leadError, setLeadError] = useState("");
    const [leadSuccessNo, setLeadSuccessNo] = useState<string | null>(null);
    const [leadIdempotencyKey, setLeadIdempotencyKey] = useState("");

    // E-Contract Drawer
    const [isEcontractOpen, setIsEcontractOpen] = useState(false);

    // Hybrid Conversion Service Modal
    const [selectedHybrid, setSelectedHybrid] = useState<MaeumHybridCategory | null>(null);
    const [hybridItems, setHybridItems] = useState<MaeumHybridItem[]>([]);
    const [hybridLoading, setHybridLoading] = useState(false);
    const [hybridError, setHybridError] = useState("");
    const [hybridFilter, setHybridFilter] = useState<"전체" | "접수중" | "접수마감">("전체");

    useEffect(() => {
        if (!selectedHybrid) {
            setHybridItems([]);
            setHybridError("");
            setHybridFilter("전체");
            return;
        }

        const controller = new AbortController();
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        setHybridLoading(true);
        setHybridError("");
        setHybridFilter("전체");

        fetch(`/api/hybrid?category=${encodeURIComponent(selectedHybrid.key)}`, {
            signal: controller.signal,
        })
            .then((r) => r.json())
            .then((d) => {
                if (d?.success && Array.isArray(d.items)) {
                    setHybridItems(d.items);
                } else {
                    setHybridItems([]);
                    setHybridError("실시간 상품 목록을 불러오지 못했어요. 공식 페이지에서 확인해 주세요.");
                }
            })
            .catch((err) => {
                if (err?.name === "AbortError") return;
                setHybridItems([]);
                setHybridError("일시적인 오류로 상품 목록을 불러오지 못했어요.");
            })
            .finally(() => {
                if (!controller.signal.aborted) setHybridLoading(false);
            });

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setSelectedHybrid(null);
        };
        window.addEventListener("keydown", onKeyDown);

        return () => {
            controller.abort();
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [selectedHybrid]);

    const filteredHybridItems = useMemo(() => {
        if (hybridFilter === "전체") return hybridItems;
        return hybridItems.filter((item) => item.status === hybridFilter);
    }, [hybridItems, hybridFilter]);

    const openLead = (fromChat: boolean) => {
        journey.current?.mark(leadAgreed ? "agree" : (leadName || leadPhone || leadNote) ? "input" : "form");
        setLeadFromChat(fromChat);
        setShareSummary(false); // 초기 미선택
        setLeadError("");
        setLeadSuccessNo(null);
        setLeadIdempotencyKey(`mv2-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
        if (fromChat) {
            const p = chatState.person;
            setLeadWho(
                /어머니|아버지|부모님/.test(p)
                    ? "부모님"
                    : p === "본인" || p === "조부모님"
                    ? p
                    : p === "미선택"
                    ? "부모님"
                    : "기타"
            );
            setLeadWhen(chatState.time || "상시");
        }
        setChatOpen(false);
        setLeadOpen(true);
    };

    const toggleSummaryConsent = (checked: boolean) => {
        setShareSummary(checked);
        if (!leadSummary) return;
        setLeadNote((prev) => {
            if (checked) {
                return [leadSummary, prev.replace(leadSummary, "").trim()].filter(Boolean).join("\n");
            }
            return prev.replace(leadSummary, "").trim();
        });
    };

    const handleLeadSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (leadSubmitting) return;
        setLeadError("");

        journey.current?.mark("invalid");
        const trimmedName = leadName.trim();
        const digits = leadPhone.replace(/\D/g, "");
        if (!trimmedName) return setLeadError("성함을 입력해 주세요.");
        if (!/^010\d{8}$/.test(digits)) return setLeadError("010으로 시작하는 휴대전화 번호 11자리를 입력해 주세요.");
        if (!leadAgreed) return setLeadError("개인정보 수집·이용에 동의해 주세요.");

        journey.current?.mark("pending");
        setLeadSubmitting(true);
        try {
            const effectivePartnerId =
                partnerId && !partnerId.startsWith("P-TEMP-")
                    ? partnerId
                    : partnerUrl || "ADMIN";

            const res = await fetch("/api/applications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    partnerId: effectivePartnerId,
                    partnerName: partnerName || "본사 직접 신청",
                    productType: "마음든든5",
                    planType: `${leadWho} · 월 54,000원 × 96회`,
                    name: trimmedName,
                    phone: leadPhone.trim(),
                    preferredTime: leadWhen,
                    inquiry: leadNote.trim() || `마음든든 5 상담 신청 (${leadWho})`,
                    accessPath: "H",
                    landingKey,
                    landingUrl: currentMaeumSource()?.path || window.location.pathname,
                    idempotencyKey: leadIdempotencyKey,
                }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success) {
                throw new Error(data?.message || "상담 신청 처리 중 오류가 발생했습니다.");
            }
            const appNo = data.data?.applicationNo || "접수완료";
            setLeadSuccessNo(appNo);
            journey.current?.mark("success");

            // 고객이 요약 공유에 명시 동의한 경우에만 익명 의향/전환 신호 기록
            if (leadFromChat && shareSummary && sessionToken) {
                fetch("/api/maeum/signal", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        sessionToken,
                        eventKey: leadIdempotencyKey,
                        convertedToLead: true,
                        applicationNo: appNo,
                    }),
                }).catch(() => {});
            }
        } catch (err) {
            journey.current?.mark("failed");
            setLeadError(err instanceof Error ? err.message : "접수에 실패했습니다. 잠시 후 다시 시도해 주세요.");
        } finally {
            setLeadSubmitting(false);
        }
    };

    const contextTags = [
        chatState.person !== "미선택" ? chatState.person : "",
        chatState.paid ? `${chatState.paid}회 예시` : "",
        chatState.noCall
            ? "채팅으로만 안내"
            : chatState.stage === "join"
            ? "가입 절차 확인"
            : chatState.stage === "call"
            ? "전화 상담 희망"
            : chatState.stage === "compare"
            ? "조건 비교 중"
            : "",
    ].filter(Boolean);

    const visiblePromptIds = morePrompts
        ? [...new Set([...choices, "cost", "age", "qualify", "refund", "venue", "hotel", "money", "helper", "apply", "compare", "decline"])]
        : choices;

    return (
        <div className={`mv2-root${hideFooter ? " mv2-no-footer" : ""}`} id="top">
            {showStagingBanner && (
                <div className="mv2-staging-banner">
                    <span>검수용 프리뷰 페이지 (마음든든 5 개편 시안 · AI 상담 연동)</span>
                    <Link href="/products/maeum-v2/mobile">모바일 시안 보기</Link>
                    <Link href="/products/maeum-v2/faq">100문답 열람</Link>
                    <Link href="/partner-center/dashboard">총괄 어드민 이동</Link>
                </div>
            )}

            <header className="mv2-header">
                <div className="mv2-wrap mv2-head">
                    <a href="#top" className="mv2-brand" aria-label="소노아임레디 마음든든 홈">
                        <img
                            src={MAEUM_SONO_LOGO_URL}
                            alt="소노아임레디"
                            className="mv2-brand-logo"
                        />
                        <b>마음든든</b>
                    </a>
                    <nav className={`mv2-nav ${navOpen ? "show" : ""}`} id="mv2-nav">
                        <a href="#structure" onClick={() => setNavOpen(false)}>상품 안내</a>
                        <a href="#balance" onClick={() => setNavOpen(false)}>잔금 계산기</a>
                        <a href="#service" onClick={() => setNavOpen(false)}>의전서비스</a>
                        <a href="#refund" onClick={() => setNavOpen(false)}>해약환급금</a>
                        <a href="#hybrid" onClick={() => setNavOpen(false)}>전환서비스</a>
                        <a href="#membership" onClick={() => setNavOpen(false)}>멤버십</a>
                        <a href="#faq" onClick={() => setNavOpen(false)}>자주 묻는 질문</a>
                    </nav>
                    <div className="mv2-head-actions">
                        <button className="mv2-btn mv2-dark mv2-small" onClick={() => openLead(false)}>
                            <Icon name="call" />상담 신청
                        </button>
                        <button className="mv2-btn mv2-primary mv2-small" onClick={() => { journey.current?.mark("contract"); setIsEcontractOpen(true); }}>
                            <Icon name="doc" /><span>전자계약<span className="mv2-hide-mobile"> 바로 진행</span></span>
                        </button>
                    </div>
                    <button
                        className="mv2-menu"
                        aria-label={navOpen ? "메뉴 닫기" : "메뉴 열기"}
                        aria-expanded={navOpen}
                        onClick={() => setNavOpen((v) => !v)}
                    >
                        <Icon name="menu" />
                    </button>
                </div>
            </header>

            <main id="main">
                {/* 1. Animated Editorial Hero */}
                <section className="mv2-hero" ref={heroRef}>
                    <picture>
                        <source media="(max-width: 760px)" srcSet="/maeum-v2/assets/family-mobile.webp" />
                        <img
                            ref={heroImgRef}
                            src="/maeum-v2/assets/family.webp"
                            width="1942"
                            height="809"
                            fetchPriority="high"
                            alt="들꽃 사이에서 서로를 안고 웃는 어머니와 딸의 일러스트"
                        />
                    </picture>

                    <div className={`mv2-scene ${scenePaused ? "still" : ""} ${sceneIdle ? "idle" : ""}`} aria-hidden="true">
                        <img ref={motherRef} className="mv2-eyelid mv2-mother" alt="" decoding="async" draggable={false} />
                        <img ref={daughterRef} className="mv2-eyelid mv2-daughter" alt="" decoding="async" draggable={false} />
                        {PETAL_VARS.map((p, idx) => (
                            <span
                                key={idx}
                                className="mv2-petal"
                                style={
                                    {
                                        "--x": p.x,
                                        "--m": p.m,
                                        "--d": p.d,
                                        "--delay": p.delay,
                                        "--scale": p.scale,
                                        "--gust": p.gust,
                                    } as React.CSSProperties
                                }
                            >
                                <i />
                            </span>
                        ))}
                    </div>

                    <button
                        type="button"
                        className="mv2-motionSwitch"
                        onClick={() => setScenePaused((p) => !p)}
                        aria-label={scenePaused ? "애니메이션 재생" : "애니메이션 멈추기"}
                        title={scenePaused ? "애니메이션 재생" : "애니메이션 멈추기"}
                    >
                        <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true">
                            <path d={scenePaused ? "M7 4l13 8-13 8Z" : "M6 5h4v14H6zM14 5h4v14h-4z"} />
                        </svg>
                    </button>

                    <div className="mv2-wrap mv2-heroText">
                        <div className="mv2-tag">
                            <Icon name="heart" /> 잔금 보장형 상조<span /> 마음든든 5
                        </div>
                        <h1>
                            부모님을 위한 상조,<br />
                            <em>남은 회비</em>까지 든든하게
                        </h1>
                        <p>
                            <b>25~84회차</b>에 미리 지정한 한 분의 장례에 이용하면<br />
                            약정 조건에 따라 남은 상조회비를 면제해 드려요.
                        </p>
                        <div className="mv2-actions" ref={heroActionsRef}>
                            <button className="mv2-btn mv2-primary" onClick={() => openChat()}>
                                <Icon name="spark" /> AI에게 물어보기
                            </button>
                            <button className="mv2-btn mv2-light" onClick={() => openLead(false)}>
                                <Icon name="call" />상담 신청하기
                            </button>
                        </div>
                        <small>연체 없이 유지 시 1구좌당 1회 · 장례식장 대여료와 음식값 별도</small>
                    </div>
                </section>

                {/* 2. Key Facts Summary */}
                <section className="mv2-summary" aria-label="마음든든 5 핵심 조건">
                    <div className="mv2-wrap mv2-facts">
                        <div>
                            <i className="mv2-object" />
                            <div>월 납입금<strong>54,000<span>원</span></strong></div>
                        </div>
                        <div>
                            <i className="mv2-object mv2-cal" />
                            <div>납입 기간<strong>96<span>회</span> <span>(8년)</span></strong></div>
                        </div>
                        <div>
                            <i className="mv2-object mv2-person" />
                            <div>사전 지정<strong>1<span>인</span> <span>(만 80세 이하)</span></strong></div>
                        </div>
                        <div>
                            <i className="mv2-object mv2-shield" />
                            <div>잔금 면제 적용 기간<strong>25~84<span>회차</span></strong></div>
                        </div>
                    </div>
                    <p className="muted">
                        마음든든 5 · 1구좌 총 납입액 <b>5,184,000원</b> <span>｜</span> 지정인 연령은 가입일 기준
                    </p>
                </section>

                {/* 3. 2·5·1 Structure */}
                <section id="structure" className="mv2-block mv2-tint mv2-center">
                    <div className="mv2-wrap mv2-narrow">
                        <div className="mv2-eyebrow">마음든든 5 상품 안내</div>
                        <h2>
                            8년의 납입 기간을<br className="mv2-mobile-br" /> <em>2 · 5 · 1</em>로 기억하세요
                        </h2>
                        <p className="mv2-desc">매월 같은 회비를 내지만, 장례서비스를 이용하는 시점에 따라 남은 회비 부담이 달라져요.</p>
                        <div className="mv2-linechart" aria-label="첫 2년은 일반 납입, 다음 5년은 면제 적용 기간, 마지막 1년은 일반 납입">
                            <div><b>2년</b> <span>일반 납입</span></div>
                            <div><b>5년</b> <span>조건 충족 시 잔금 면제</span></div>
                            <div><b>1년</b></div>
                        </div>
                        <div className="mv2-periods">
                            <div>
                                <b>1~24회차</b>
                                <h3>첫 2년은 준비 기간</h3>
                                <p>이때 장례서비스를 이용하면 남은 회비를 발인 전에 납부해야 해요.</p>
                            </div>
                            <div>
                                <b>25~84회차</b>
                                <h3>5년간 잔금 면제 적용</h3>
                                <p>매달 납입은 계속해요. 지정인의 장례에 이용하고 약정 조건을 충족하면 남은 회비가 면제돼요.</p>
                            </div>
                            <div>
                                <b>85~96회차</b>
                                <h3>마지막 1년은 납입 마무리</h3>
                                <p>면제 기간이 끝나요. 장례서비스 이용 시 남은 회비가 있다면 납부해야 해요.</p>
                            </div>
                        </div>
                        <details className="mv2-conditions">
                            <summary>누구를 지정할 수 있나요? 면제 제외 사유도 확인하세요</summary>
                            <p>가입할 때 만 80세 이하인 본인, 배우자, 본인의 직계존속 또는 직계비속 중 한 분을 미리 지정합니다. 부모님 두 분이 한 구좌로 함께 적용되지는 않습니다.</p>
                            <p>가입 후 이용 회차까지 연체 없이 유지하고, 25~84회차에 지정인의 장례가 발생해 해당 상조서비스를 이용해야 합니다. 1구좌당 1회에 한합니다.</p>
                            <p>연체금·미납금이 있거나, 계약 철회·해지 후 또는 다른 상품으로 이용한 경우에는 제외됩니다. 전쟁·혁명·내란·사변·테러·폭동·노동쟁의·자살, 약관에 정한 핵연료 물질 관련 사유 등도 제외됩니다. 상세 범위는 계약 약관 제3조를 확인해 주세요.</p>
                        </details>
                    </div>
                </section>

                {/* 4. Interactive Balance Calculator */}
                <section id="balance" className="mv2-block">
                    <div className="mv2-wrap mv2-split">
                        <div>
                            <div className="mv2-eyebrow">잔금 계산기</div>
                            <h2>
                                <em>{bal.n}회</em>를 냈다면<br />남은 회비는 얼마일까요?
                            </h2>
                            <p className="mv2-desc">
                                납입한 회차를 바꿔 보세요. 그 회차에 장례서비스를 이용한다고 가정해 남은 금액과 면제 적용 여부를 보여드려요.
                            </p>
                            <div className="mv2-math">
                                <b>54,000원</b> × 96회 <span>=</span> 총 <b>5,184,000원</b>
                            </div>
                            <button
                                className="mv2-under"
                                onClick={() => openChat(`${bal.n}회 납입 후 장례에 이용하면 어떻게 되나요?`)}
                            >
                                <Icon name="spark" />이 회차의 조건을 AI에게 물어보기
                            </button>
                        </div>

                        <div className="mv2-calculator">
                            <div className="mv2-between">
                                <label htmlFor="mv2-round">납입 완료 회차</label>
                                <div className="mv2-stepper">
                                    <button type="button" aria-label="한 회 줄이기" disabled={bal.n === 1} onClick={() => setRound((r) => Math.max(1, r - 1))}>−</button>
                                    <output htmlFor="mv2-round">{bal.n}회</output>
                                    <button type="button" aria-label="한 회 늘리기" disabled={bal.n === 96} onClick={() => setRound((r) => Math.min(96, r + 1))}>+</button>
                                </div>
                            </div>
                            <input
                                id="mv2-round"
                                type="range"
                                min={1}
                                max={96}
                                value={bal.n}
                                className="mv2-range"
                                style={{ "--p": `${((bal.n - 1) * 100) / 95}%` } as React.CSSProperties}
                                onChange={(e) => setRound(Number(e.target.value))}
                            />
                            <div className="mv2-ticks">
                                <button type="button" onClick={() => setRound(1)}>1회</button>
                                <button type="button" onClick={() => setRound(25)}>25회</button>
                                <button type="button" onClick={() => setRound(84)}>84회</button>
                                <button type="button" onClick={() => setRound(96)}>96회</button>
                            </div>
                            <div className="mv2-balance-box" aria-live="polite">
                                <div className="mv2-between"><span>이미 낸 회비</span><b>{won(bal.paid)}</b></div>
                                <div className="mv2-between"><span>남은 회비</span><strong>{won(bal.rest)}</strong></div>
                                <div className={`mv2-result ${bal.eligible ? "" : "out"}`}>
                                    <b>{bal.title}</b>
                                    {bal.body}
                                </div>
                            </div>
                            <p className="muted">
                                선택한 회차를 정상 납입한 직후의 예시입니다. 현금 지급이나 해약환급금과는 다릅니다. 장례식장 대여료·음식료와 추가 서비스 비용은 별도입니다.
                            </p>
                        </div>
                    </div>
                </section>

                {/* 5. Funeral Service Details */}
                <section id="service" className="mv2-block mv2-tint">
                    <div className="mv2-wrap mv2-split">
                        <figure>
                            <img loading="lazy" src="/maeum-v2/assets/flowers.webp" width="1254" height="1254" alt="흰 국화와 장미를 담은 꽃바구니" />
                            <figcaption>이해를 돕기 위한 연출 이미지입니다.</figcaption>
                        </figure>
                        <div>
                            <div className="mv2-eyebrow">마음든든 5 의전서비스</div>
                            <h2>어디까지 포함되나요?</h2>
                            <p className="mv2-desc">장례 진행부터 이동, 의전용품까지 준비해 드려요.</p>
                            <div className="mv2-rows">
                                <details open>
                                    <summary>장례지도사 1명 · 입관 지원 1명 · 도우미 6명</summary>
                                    <p>도우미는 1인당 10시간 기준입니다. 남녀 의전복은 각 5벌이며, 추가 인력이나 시간에는 비용이 발생합니다.</p>
                                </details>
                                <details>
                                    <summary>고인 전용 리무진과 유족 버스 각 왕복 300km</summary>
                                    <p>리무진은 1차 장지까지 제공됩니다. 약정 거리 초과 시 1km당 2,000원이 추가되며 관내 운구 이송은 별도 기준이 적용됩니다.</p>
                                </details>
                                <details>
                                    <summary>생화 제단장식 35만 원 상당 · 식기 300인분</summary>
                                    <p>헌화용 국화 30송이와 꽃바구니 2개, 일회용 식기를 제공합니다. 음식은 포함되지 않습니다.</p>
                                </details>
                                <details>
                                    <summary>관과 수의 · 기본 장례용품</summary>
                                    <p>장례 방식에 맞춘 오동나무 관과 대마 기계직 수의를 제공합니다. 수의를 준비하셨다면 꽃관보 또는 장례의전 도우미 1명을 선택할 수 있습니다.</p>
                                </details>
                            </div>
                            <p className="mv2-note"><b>별도 부담</b> 장례식장 대여료, 접객 음식값, 약정 외 추가 이용료</p>
                        </div>
                    </div>
                </section>

                {/* 6. Refund Rate Chart */}
                <section id="refund" className="mv2-block">
                    <div className="mv2-wrap mv2-split">
                        <div>
                            <div className="mv2-eyebrow">해약환급금</div>
                            <h2>회비를 다 낸 <em>96회차</em>가<br />만기는 아니에요</h2>
                            <p className="mv2-desc">96회를 다 내면 월 납입이 끝나요. 이후 180회차까지 추가 납입 없이 계약을 유지하는 기간이 있어요.</p>
                            <button className="mv2-under" onClick={() => openChat("완납과 만기의 차이가 궁금해요", "refund")}>
                                <Icon name="spark" />완납과 만기의 차이 물어보기
                            </button>
                        </div>
                        <div className="mv2-refundBox">
                            <h3>해약 시점에 따른 환급률</h3>
                            <div className="mv2-rrow"><div>1~96회차 <small>납입 중</small></div><b>0~85%</b></div>
                            <div className="mv2-bar"><div style={{ width: "85%" }} className="mv2-stripe" /></div>
                            <div className="mv2-rrow"><div>97~180회차 <small>유지 중</small></div><b>85%</b></div>
                            <div className="mv2-bar"><div style={{ width: "85%" }} /></div>
                            <div className="mv2-rrow"><div>181회차부터 <small>만기 해약</small></div><b>100%</b></div>
                            <div className="mv2-bar"><div style={{ width: "100%" }} /></div>
                            <p className="muted">장례·전환 등 서비스를 이용하지 않은 경우의 해약 기준입니다. 납입 중 환급금은 약관 산식에 따라 납입액보다 적거나 없을 수 있습니다. 만기에도 해약 신청이 필요합니다.</p>
                        </div>
                    </div>
                </section>

                {/* 7. Hybrid Conversion Service */}
                <section id="hybrid" className="mv2-block mv2-tint mv2-hybrid">
                    <div className="mv2-wrap">
                        <div className="mv2-section-head">
                            <div>
                                <div className="mv2-eyebrow">전환(하이브리드) 서비스</div>
                                <h2>장례 대신, 삶의 순간에도<br />필요한 서비스로 전환하세요</h2>
                                <p className="mv2-desc">
                                    약관상 <b>84회차 이후</b>에는 회사가 제공하는 하이브리드 서비스로 변경해 이용할 수 있어요.
                                    가입 상품 금액 이상 이용 시 잔여 부금 및 차액 납부 후 이용 가능합니다.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="mv2-btn mv2-light mv2-small"
                                onClick={() => openChat("장례 대신 다른 서비스로 전환할 수 있나요?", "convert")}
                            >
                                <Icon name="spark" /> 전환 조건 물어보기
                            </button>
                        </div>

                        <div className="mv2-hybrid-grid">
                            {MAEUM_HYBRID_CATEGORIES.map((cat) => (
                                <button
                                    key={cat.key}
                                    type="button"
                                    className="mv2-hybrid-card"
                                    onClick={() => setSelectedHybrid(cat)}
                                >
                                    <div className="mv2-hybrid-media">
                                        <img loading="lazy" src={cat.img} alt={cat.title} />
                                        <span className="mv2-hybrid-badge">{cat.label}</span>
                                    </div>
                                    <div className="mv2-hybrid-body">
                                        <h3>{cat.title}</h3>
                                        <p className="mv2-hybrid-sub">{cat.subtitle}</p>
                                        <ul className="mv2-hybrid-list">
                                            {cat.features.map((feat) => (
                                                <li key={feat}>{feat}</li>
                                            ))}
                                        </ul>
                                        <span className="mv2-hybrid-more">실시간 상품 보기 →</span>
                                    </div>
                                </button>
                            ))}
                        </div>

                        <p className="mv2-section-footnote">
                            ※ 전환(하이브리드) 서비스의 이용 가능 시점(약관 제9조 · 84회차 이후), 이용 가능한 종류, 추가 비용, 전환 후 계약 처리 기준은 신청 시 확인해야 합니다.<br />
                            ※ 제휴 상황에 따라 일부 서비스는 변경·축소·확대될 수 있으며, 자세한 접수 안내는 컨택센터(1588-8511) 및 소노아임레디 공식 홈페이지에서 확인 가능합니다.
                        </p>
                    </div>
                </section>

                {/* 8. Sono Hotel & Resort Discount & Membership Benefits */}
                <section id="membership" className="mv2-block mv2-membership">
                    <div className="mv2-wrap">
                        <div className="mv2-section-head">
                            <div>
                                <div className="mv2-eyebrow">소노아임레디 멤버십</div>
                                <h2>소노호텔앤리조트 할인부터<br />일상의 제휴 우대까지</h2>
                                <p className="mv2-desc">
                                    정상 유지 중인 가입자 본인에게 제공되는 멤버십 혜택이에요.
                                    장례·전환서비스 이용 시에는 가입일로부터 5년간 제공돼요.
                                </p>
                            </div>
                            <span className="mv2-member-pill">정상 유지 기간 제공 · 연체/해지 시 중단</span>
                        </div>

                        {/* Featured Resort Discount Card */}
                        <div className="mv2-resort-card">
                            <figure className="mv2-resort-media">
                                <img
                                    loading="lazy"
                                    src="https://res.cloudinary.com/lyjyvy54/image/upload/v1793256041/benefit_list_bg01_r80zvj.jpg"
                                    alt="소노호텔앤리조트 전경"
                                />
                                <span className="mv2-resort-tag">전국 16개 지점 · 대표 멤버십 혜택</span>
                                <figcaption>소노호텔앤리조트 제휴 객실 우대 (구 대명리조트)</figcaption>
                            </figure>

                            <div className="mv2-resort-info">
                                <div className="mv2-resort-brand">SONO HOTELS &amp; RESORTS</div>
                                <h3>소노호텔앤리조트 객실 우대</h3>
                                <p className="mv2-resort-desc">
                                    비수기 주중 기준으로 전국 제휴 호텔·리조트 객실을 회원 적용 요금으로 이용할 수 있어요.
                                </p>

                                <div className="mv2-resort-prices">
                                    <div>
                                        <span>일요일 ~ 목요일</span>
                                        <strong>무기명 회원가 <em>+ 1만 원</em></strong>
                                    </div>
                                    <div>
                                        <span>금요일</span>
                                        <strong>무기명 회원가 <em>+ 2만 원</em></strong>
                                    </div>
                                </div>
                                <p className="mv2-resort-price-note">
                                    ※ 무기명 회원가 기준 추가금입니다. 1만 원·2만 원이 전체 숙박요금이 아니며, 무료 숙박 혜택이 아닙니다.
                                </p>

                                <div className="mv2-resort-meta">
                                    <div><strong>연 10박</strong><span>가입자 본인 한도</span></div>
                                    <div><strong>90일 전</strong><span>투숙 예정일 기준 예약</span></div>
                                    <div><strong>패밀리·스위트</strong><span>호텔 슈페리어 포함</span></div>
                                </div>

                                <details className="mv2-resort-terms">
                                    <summary>이용 조건·제외 일정·제공기간 자세히 보기</summary>
                                    <ul>
                                        <li><b>제공 객실</b>: 호텔(패밀리 / 슈페리어), 리조트(패밀리 / 스위트)</li>
                                        <li><b>제공 기간</b>: 정상 유지 기간 내 제공 (장례·전환서비스 이용 시 가입일로부터 5년간 제공)</li>
                                        <li><b>제외 일정</b>: 토요일, 연휴, 휴일 전날, 여름 성수기(7월 중순~8월 말), 겨울 성수기(12월 중순~1월 말)</li>
                                        <li><b>이용 안내</b>: 회원 본인 모바일 멤버십 카드·신분증 지참 필수(양도 불가). 정회원 우선 예약 제도에 따라 객실이 조기 마감될 수 있습니다.</li>
                                        <li><b>예약 문의</b>: 컨택센터 1588-8511 또는 소노아임레디 홈페이지 [리조트 예약]</li>
                                    </ul>
                                </details>

                                <div className="mv2-resort-actions">
                                    <button
                                        type="button"
                                        className="mv2-btn mv2-dark mv2-small"
                                        onClick={() => openChat("소노호텔앤리조트 이용료는 얼마인가요?", "hotel")}
                                    >
                                        <Icon name="spark" /> AI에게 이용 요금 묻기
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Resort Reservation 4-Step Guide */}
                        <details className="mv2-resort-steps-wrap">
                            <summary>리조트 예약 방법 4단계 보기</summary>
                            <p className="mv2-resort-steps-desc">
                                소노호텔앤리조트 회원가입 및 개인정보 제공 동의 후 객실요금 결제 시 예약이 완료돼요. 제휴사 사정에 따라 예약 가능 리조트는 변경될 수 있어요.
                            </p>
                            <div className="mv2-resort-steps">
                                {MAEUM_RESORT_RESERVE_STEPS.map((item) => (
                                    <article key={item.step} className="mv2-step-card">
                                        <div className="mv2-step-img">
                                            <img loading="lazy" src={item.img} alt={item.step} />
                                        </div>
                                        <span className="mv2-step-no">{item.step}</span>
                                        <p>{item.title}</p>
                                        {item.sub && <small>{item.sub}</small>}
                                    </article>
                                ))}
                            </div>
                        </details>

                        {/* Additional Membership Partners Grid */}
                        <div className="mv2-member-subhead">
                            <h3>함께 누리는 멤버십 제휴 혜택</h3>
                            <p>워터파크·스키·골프·사우나부터 건강관리·나들이까지 제휴사별 조건에 따라 우대 혜택을 제공해요.</p>
                        </div>
                        <div className="mv2-partner-grid">
                            {MAEUM_MEMBERSHIP_PARTNERS.map((item) => (
                                <article key={item.title} className="mv2-partner-card">
                                    <div className="mv2-partner-media">
                                        <img loading="lazy" src={item.img} alt={item.partner} />
                                        <span>{item.badge}</span>
                                    </div>
                                    <div className="mv2-partner-body">
                                        <div className="mv2-partner-label">{item.partner}</div>
                                        <h4>{item.title}</h4>
                                        <strong>{item.highlight}</strong>
                                        <p>{item.summary}</p>
                                        <div className="mv2-partner-meta">{item.meta}</div>
                                        <small>{item.note}</small>
                                    </div>
                                </article>
                            ))}
                        </div>

                        <p className="mv2-section-footnote">
                            ※ 멤버십 카드는 1회차 납입 후 홈페이지에서 조회 가능하며, 당사 및 제휴사 사정에 따라 축소·확대·변경될 수 있습니다. 이용 전 최신 회원 혜택을 확인해 주세요.
                        </p>
                    </div>
                </section>

                {/* 8. Live Approved FAQ */}
                <section id="faq" className="mv2-block mv2-faq">
                    <div className="mv2-wrap mv2-narrow mv2-center">
                        <div className="mv2-eyebrow">자주 묻는 질문</div>
                        <h2>가입 전, 이런 점이 궁금해요</h2>
                        <div className="mv2-rows">
                            {featuredFaqs.length > 0 ? (
                                featuredFaqs.map((item) => (
                                    <details key={item.id}>
                                        <summary>{item.title}</summary>
                                        <p>{item.answer}</p>
                                    </details>
                                ))
                            ) : (
                                <p className="muted" style={{ padding: "28px 0" }}>
                                    검수·승인된 FAQ가 아직 활성화되지 않았습니다. 총괄 어드민 &gt; 운영관리 &gt; 챗봇 지식관리에서 검수 후 활성화해 주세요.
                                </p>
                            )}
                        </div>
                        <button className="mv2-under" onClick={() => openChat("다른 궁금한 점이 있어요")}>
                            <Icon name="spark" />AI에게 직접 질문하기
                        </button>
                    </div>
                </section>

                {/* 9. Existing Naver Blog Integration */}
                <MaeumNaverBlogSection />

                {/* 10. Final CTA */}
                <section className="mv2-last mv2-center">
                    <div className="mv2-wrap">
                        <h2>가족 상황에 맞춰 알아보세요</h2>
                        <p>먼저 궁금한 점을 묻거나 전문 상담원과 통화할 시간을 정해 보세요.</p>
                        <div className="mv2-actions" ref={lastActionsRef}>
                            <button className="mv2-btn mv2-primary" onClick={() => openChat()}>
                                <Icon name="spark" /> AI에게 물어보기
                            </button>
                            <button className="mv2-btn mv2-light" onClick={() => openLead(false)}>
                                <Icon name="call" />상담 신청하기
                            </button>
                            <button className="mv2-btn mv2-dark" onClick={() => { journey.current?.mark("contract"); setIsEcontractOpen(true); }}>
                                <Icon name="doc" />전자계약 바로 진행
                            </button>
                        </div>
                    </div>
                </section>
            </main>

            {!hideFooter && (
            <footer className="mv2-footer">
                <div className="mv2-wrap">
                    <div className="mv2-footer-top">
                        <div className="mv2-footer-brand">
                            <div className="mv2-footer-logo">
                                <b>(주)라이프앤조이</b>
                                <span className="mv2-footer-sep" aria-hidden="true">|</span>
                                <img
                                    src="https://res.cloudinary.com/dfkntvpmv/image/upload/v1781097378/%EA%B3%B5%EC%8B%9D%EC%B4%9D%ED%8C%90_BI_%EA%B0%80%EB%A1%9CA_dohxox.png"
                                    alt="소노아임레디 공식총판"
                                />
                            </div>
                            <div className="mv2-footer-info">
                                <p>
                                    <span>경기도 하남시 미사대로 510, 624호(아이에스비즈타워)</span>
                                    <span className="mv2-footer-sep">|</span>
                                    <span>사업자등록번호 : 388-86-02921</span>
                                </p>
                                <p>
                                    <span>E-mail : lifenjoy0296@gmail.com</span>
                                    <span className="mv2-footer-sep">|</span>
                                    <span>개인정보보호책임자 : 이지건(lifenjoy0108@gmail.co.kr)</span>
                                </p>
                            </div>
                        </div>

                        <div className="mv2-footer-col">
                            <h4>서비스</h4>
                            <ul>
                                <li><Link href="/products/happy450">상품 안내</Link></li>
                                <li><Link href="/partner/apply">제휴 프로세스</Link></li>
                            </ul>
                        </div>

                        <div className="mv2-footer-col">
                            <h4>비즈니스</h4>
                            <ul>
                                <li><Link href="/partner/apply">파트너 신청</Link></li>
                                <li><Link href="/partner-center">파트너 센터</Link></li>
                                <li>
                                    <Link href="/disclosure" className="mv2-footer-ext">
                                        <span>중요 고시 &amp; 환급금표</span>
                                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                        </svg>
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        {!partnerMode && (
                            <div className="mv2-footer-cs">
                                <span className="mv2-footer-cs-label">파트너 제휴 문의</span>
                                <a href="tel:15880883" className="mv2-footer-cs-tel">1588-0883</a>
                                <span className="mv2-footer-cs-time">평일 09:00 - 18:00 (주말/공휴일 휴무)</span>
                            </div>
                        )}
                    </div>

                    <div className="mv2-footer-notice">
                        <strong>[필수 안내사항]</strong>
                        <p>① 본 상품은 상조 상품이며, 계약체결 시 계약서 및 가입 녹취 내용 미인지에 따른 손실은 계약자 등에게 귀속됩니다.</p>
                        <p>② 가입 상품에 따라 혜택 및 서비스 보장 종류 등 차등이 있을 수 있습니다.</p>
                        <p>③ 본 광고는 비즈이노의 심의기준을 준수하였으며, 유효기간은 심의일로부터 1년입니다. (내용 변경 없을 시, 자동 연장)</p>
                        <p className="mv2-footer-review">※ 광고 심의번호: 202603-라이프앤조이-001</p>
                    </div>

                    <div className="mv2-footer-bottom">
                        <p>COPYRIGHT © SINCE 2025 LIFE&amp;JOY CO., LTD. ALL RIGHTS RESERVED.</p>
                        <div className="mv2-footer-legal">
                            <Link href="/privacy">개인정보처리방침</Link>
                            <span className="mv2-footer-sep" aria-hidden="true">|</span>
                            <Link href="/terms">이용약관</Link>
                        </div>
                    </div>
                </div>
            </footer>
            )}

            {/* Floating Dock with Animated Hero Character Avatar */}
            <div className={`mv2-dock ${dockVisible ? "visible" : ""}`}>
                <button type="button" onClick={() => openChat()}>
                    <span className="mv2-ai-avatar" aria-hidden="true">
                        <span className="mv2-ai-ring" />
                        <span className="mv2-ai-avatar-crop">
                            <span className="mv2-avatar-stage">
                                <img src="/maeum-v2/assets/family.webp" alt="" decoding="async" draggable={false} />
                                <img src="/maeum-v2/assets/smile.webp" alt="" className="mv2-eyelid mv2-mother" decoding="async" draggable={false} />
                                <img src="/maeum-v2/assets/smile.webp" alt="" className="mv2-eyelid mv2-daughter" decoding="async" draggable={false} />
                            </span>
                        </span>
                    </span>
                    AI 상담
                </button>
                <button type="button" onClick={() => openLead(false)}><Icon name="call" />상담 신청</button>
            </div>

            {/* AI Consultation Chat Modal */}
            {chatOpen && (
                <div className="mv2-overlay" role="dialog" aria-modal="true" aria-label="마음든든 AI 상담" onClick={() => setChatOpen(false)}>
                    <div className="mv2-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="mv2-chatShell">
                            <div className="mv2-modal-banner">
                                <div className="mv2-banner-char" aria-hidden="true">
                                    <div className="mv2-banner-stage">
                                        <img src="/maeum-v2/assets/family.webp" alt="" decoding="async" draggable={false} />
                                        <img src="/maeum-v2/assets/smile.webp" alt="" className="mv2-eyelid mv2-mother" decoding="async" draggable={false} />
                                        <img src="/maeum-v2/assets/smile.webp" alt="" className="mv2-eyelid mv2-daughter" decoding="async" draggable={false} />
                                    </div>
                                </div>
                                <div className="mv2-modal-banner-veil" aria-hidden="true" />
                                <div className="mv2-modal-banner-shimmer" aria-hidden="true" />
                                <div className="mv2-banner-petals" aria-hidden="true"><i /><i /><i /><i /></div>
                                <div className="mv2-banner-top">
                                    <button type="button" className="mv2-banner-reset" onClick={resetChat}>처음부터</button>
                                    <button type="button" className="mv2-banner-close" onClick={() => setChatOpen(false)} aria-label="상담창 닫기">×</button>
                                </div>
                                <div className="mv2-banner-copy">
                                    <span className="mv2-banner-badge"><span className="mv2-live-dot" /> 실시간 AI 상담</span>
                                    <h3>마음든든 5 AI 상담</h3>
                                    <p>승인된 상품 정보로<br />맞춤 안내해 드려요</p>
                                </div>
                            </div>
                            <div className="mv2-safety">이름·연락처 등 개인정보는 채팅에 적지 마세요.</div>

                            <div className="mv2-chatTabs" role="tablist" aria-label="상담 보기 전환">
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={chatView === "chat"}
                                    className={chatView === "chat" ? "active" : ""}
                                    onClick={() => setChatView("chat")}
                                >
                                    대화 상담
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={chatView === "faq"}
                                    className={chatView === "faq" ? "active" : ""}
                                    onClick={() => setChatView("faq")}
                                >
                                    카테고리별 질문{publicFaqs.length > 0 ? ` (${publicFaqs.length})` : ""}
                                </button>
                            </div>

                            {chatView === "faq" ? (
                                <div className="mv2-faqBrowser" role="tabpanel" aria-label="카테고리별 질문 목록">
                                    <div className="mv2-faqSearchWrap">
                                        <input
                                            type="search"
                                            value={faqSearch}
                                            onChange={(e) => setFaqSearch(e.target.value)}
                                            placeholder="궁금한 질문 키워드 검색"
                                            aria-label="질문 키워드 검색"
                                        />
                                        {faqSearch && (
                                            <button type="button" onClick={() => setFaqSearch("")} aria-label="검색어 지우기">×</button>
                                        )}
                                    </div>

                                    {faqCategoryGroups.length > 0 && (
                                        <div className="mv2-faqCatsWrap">
                                            <button
                                                type="button"
                                                className={`mv2-faqCatArrow prev ${faqCatsCanLeft ? "visible" : ""}`}
                                                onClick={() => scrollFaqCats(-1)}
                                                disabled={!faqCatsCanLeft}
                                                aria-label="이전 카테고리 보기"
                                            >
                                                ‹
                                            </button>
                                            <div
                                                ref={faqCatsRef}
                                                className={`mv2-faqCats ${faqCatsDragging ? "dragging" : ""}`}
                                                onScroll={updateFaqCatArrows}
                                                onMouseDown={handleFaqCatsMouseDown}
                                                onClickCapture={handleFaqCatsClickCapture}
                                            >
                                                <button
                                                    type="button"
                                                    className={faqCategory === "전체" ? "active" : ""}
                                                    onClick={(e) => {
                                                        setFaqCategory("전체");
                                                        e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
                                                    }}
                                                >
                                                    전체 <span>{publicFaqs.length}</span>
                                                </button>
                                                {faqCategoryGroups.map((cat) => (
                                                    <button
                                                        key={cat.name}
                                                        type="button"
                                                        className={faqCategory === cat.name ? "active" : ""}
                                                        onClick={(e) => {
                                                            setFaqCategory(cat.name);
                                                            e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
                                                        }}
                                                    >
                                                        {cat.name} <span>{cat.count}</span>
                                                    </button>
                                                ))}
                                            </div>
                                            <button
                                                type="button"
                                                className={`mv2-faqCatArrow next ${faqCatsCanRight ? "visible" : ""}`}
                                                onClick={() => scrollFaqCats(1)}
                                                disabled={!faqCatsCanRight}
                                                aria-label="다음 카테고리 보기"
                                            >
                                                ›
                                            </button>
                                        </div>
                                    )}

                                    <div className="mv2-faqList">
                                        {publicFaqs.length === 0 ? (
                                            <div className="mv2-faqEmpty">
                                                현재 검수·활성화된 질문이 없습니다.<br />
                                                관리자 챗봇 지식관리에서 질문을 활성화하면 이곳에 카테고리별로 표시됩니다.
                                            </div>
                                        ) : filteredModalFaqs.length === 0 ? (
                                            <div className="mv2-faqEmpty">
                                                검색어와 일치하는 질문이 없습니다.
                                            </div>
                                        ) : (
                                            filteredModalFaqs.map((item) => (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    className="mv2-faqItem"
                                                    onClick={() => {
                                                        setChatView("chat");
                                                        void sendMessage(item.title, item.id);
                                                    }}
                                                >
                                                    <span className="mv2-faqItemCat">{item.category}</span>
                                                    <span className="mv2-faqItemTitle">{item.title}</span>
                                                    <span className="mv2-faqItemArrow" aria-hidden="true">›</span>
                                                </button>
                                            ))
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <>
                            {contextTags.length > 0 && (
                                <div className="mv2-contextBar">
                                    {contextTags.map((t) => (
                                        <span key={t}>{t}</span>
                                    ))}
                                </div>
                            )}

                            <div className="mv2-log" ref={chatLogRef} role="log" aria-label="대화">
                                {messages.map((m) =>
                                    m.role === "welcome" ? (
                                        <div key={m.key} className="mv2-welcome">
                                            <strong>마음든든 5 안내</strong>
                                            <p>{m.text}</p>
                                            <p>누구를 위한 준비인지 알려주시거나, 궁금한 점부터 편하게 물어보세요.</p>
                                        </div>
                                    ) : m.role === "user" ? (
                                        <div key={m.key} className="mv2-msg user">{m.text}</div>
                                    ) : (
                                        <React.Fragment key={m.key}>
                                            <div className="mv2-msg">
                                                {m.text}
                                                <small>{m.source ? `참고 · ${m.source}` : "상담 시 확인 가능"}</small>
                                                {m.feedbackToken && m.id !== "urgent" && (
                                                    <div className="mv2-vote">
                                                        {m.rated ? (
                                                            <small>의견 감사합니다.</small>
                                                        ) : m.badOpen ? (
                                                            ["설명이 어려워요", "질문과 달라요", "내용이 부족해요"].map((r) => (
                                                                <button key={r} type="button" onClick={() => voteAnswer(m.key, m.feedbackToken!, -1, r)}>
                                                                    {r}
                                                                </button>
                                                            ))
                                                        ) : (
                                                            <>
                                                                <button type="button" onClick={() => voteAnswer(m.key, m.feedbackToken!, 1)}>도움이 됐어요</button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setMessages((prev) =>
                                                                            prev.map((x) => (x.key === m.key ? { ...x, badOpen: true } : x))
                                                                        )
                                                                    }
                                                                >
                                                                    아쉬워요
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                            {m.follow && <p className="mv2-follow">{m.follow}</p>}
                                        </React.Fragment>
                                    )
                                )}
                                {messages.length === 1 && messages[0].role === "welcome" && !chatLoading && chatState.stage !== "urgent" && (
                                    <div className="mv2-initExamples" aria-label="카테고리별 예시 질문">
                                        <div className="mv2-initExamplesHead">
                                            <strong>자주 묻는 예시 질문</strong>
                                            {publicFaqs.length > 0 && (
                                                <button type="button" onClick={() => setChatView("faq")}>
                                                    카테고리별 전체 질문 ›
                                                </button>
                                            )}
                                        </div>
                                        <div className="mv2-initGroups">
                                            {INITIAL_QUICK_GROUPS.map((group) => (
                                                <div key={group.category} className="mv2-initGroup">
                                                    <span className="mv2-initCat">{group.category}</span>
                                                    <div className="mv2-initItems">
                                                        {group.items.map((item) => (
                                                            <button
                                                                key={item.key}
                                                                type="button"
                                                                className="mv2-initBtn"
                                                                onClick={() => {
                                                                    const manualId = resolveQuickQuestionId(item);
                                                                    void sendMessage(item.question, manualId);
                                                                }}
                                                            >
                                                                <span>{item.label}</span>
                                                                <span className="mv2-initArrow" aria-hidden="true">›</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {chatLoading && <div className="mv2-msg">답변을 확인하고 있어요...</div>}
                            </div>

                            {/* Next step CTA bar */}
                            {chatState.stage === "urgent" ? (
                                <div className="mv2-nextStep">
                                    <a href="tel:15882227" className="mv2-btn mv2-dark mv2-small">긴급의전센터 1588-2227</a>
                                </div>
                            ) : chatState.offer && !chatState.noCall ? (
                                <div className="mv2-nextStep">
                                    <button type="button" className="mv2-btn mv2-primary mv2-small" onClick={() => openLead(true)}>
                                        상담 내용 확인하고 신청하기
                                    </button>
                                    <button type="button" className="mv2-later" onClick={() => sendMessage("설명만 듣고 싶어요", "decline")}>
                                        지금은 설명만
                                    </button>
                                </div>
                            ) : lastAnswerId === "electronic" && !chatState.noCall ? (
                                <div className="mv2-nextStep">
                                    <button type="button" className="mv2-btn mv2-primary mv2-small" onClick={() => { setChatOpen(false); journey.current?.mark("contract"); setIsEcontractOpen(true); }}>
                                        전자계약 진행하기
                                    </button>
                                </div>
                            ) : null}

                            {!(messages.length === 1 && messages[0].role === "welcome" && !chatLoading && chatState.stage !== "urgent") && (
                                <div className="mv2-prompts">
                                    {chatState.stage === "urgent" ? (
                                        <button type="button" onClick={resetChat}>일반 상품 안내로 돌아가기</button>
                                    ) : chatState.offer && chatState.time === "상시" && !chatState.noCall && !morePrompts ? (
                                        ["오전", "오후", "저녁"].map((t) => (
                                            <button key={t} type="button" onClick={() => sendMessage(`${t}에 통화할게요`)}>
                                                {t} 통화
                                            </button>
                                        ))
                                    ) : (
                                        visiblePromptIds.map((id) => {
                                            if (chatState.noCall && ["apply", "signup", "timing", "decline"].includes(id)) return null;
                                            const label = DIALOGUE_ALIASES[id] || id;
                                            return (
                                                <button key={id} type="button" onClick={() => sendMessage(label, id)}>
                                                    {label}
                                                </button>
                                            );
                                        })
                                    )}
                                    <button
                                        type="button"
                                        className="toggle"
                                        onClick={() => {
                                            if (publicFaqs.length > 0) setChatView("faq");
                                            else setMorePrompts((v) => !v);
                                        }}
                                    >
                                        {publicFaqs.length > 0 ? "카테고리별 전체 질문 ›" : morePrompts ? "접기" : "다른 질문"}
                                    </button>
                                </div>
                            )}
                                </>
                            )}

                            <form
                                className="mv2-askForm"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    void sendMessage(chatInput);
                                }}
                            >
                                <input
                                    value={chatInput}
                                    onChange={(e) => setChatInput(e.target.value)}
                                    aria-label="상품 질문"
                                    placeholder="궁금한 점을 입력하세요"
                                    maxLength={250}
                                    autoComplete="off"
                                    required
                                />
                                <button type="submit" aria-label="질문 보내기" disabled={chatLoading}>
                                    <Icon name="send" />
                                </button>
                            </form>

                            {!chatState.noCall && chatState.stage !== "urgent" && !chatState.offer && (
                                <button type="button" className="mv2-human" onClick={() => openLead(true)}>
                                    <Icon name="call" /> 전문 상담원에게 전화 상담 신청
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Consultation Request Modal */}
            {leadOpen && (
                <div className="mv2-overlay center" role="dialog" aria-modal="true" aria-label="전화 상담 신청" onClick={() => setLeadOpen(false)}>
                    <div className="mv2-modal lead" onClick={(e) => e.stopPropagation()}>
                        <div className="mv2-modal-banner lead-banner">
                            <div className="mv2-banner-char" aria-hidden="true">
                                <div className="mv2-banner-stage">
                                    <img src="/maeum-v2/assets/family.webp" alt="" decoding="async" draggable={false} />
                                    <img src="/maeum-v2/assets/smile.webp" alt="" className="mv2-eyelid mv2-mother" decoding="async" draggable={false} />
                                    <img src="/maeum-v2/assets/smile.webp" alt="" className="mv2-eyelid mv2-daughter" decoding="async" draggable={false} />
                                </div>
                            </div>
                            <div className="mv2-modal-banner-veil" aria-hidden="true" />
                            <div className="mv2-modal-banner-shimmer" aria-hidden="true" />
                            <div className="mv2-banner-petals" aria-hidden="true"><i /><i /><i /><i /></div>
                            <div className="mv2-banner-top">
                                <button type="button" className="mv2-banner-close" onClick={() => setLeadOpen(false)} aria-label="닫기">×</button>
                            </div>
                            <div className="mv2-banner-copy">
                                <span className="mv2-banner-badge"><span className="mv2-live-dot" /> 1:1 전문 플래너 무료 상담</span>
                                <h3>전화 상담 신청</h3>
                                <p>원하시는 시간대에 전문 상담원이<br />친절히 안내해 드려요</p>
                            </div>
                        </div>

                        {leadSuccessNo ? (
                            <div className="mv2-request" style={{ textAlign: "center", paddingBlock: 32 }}>
                                <div className="mv2-demo-note" style={{ fontSize: "1rem", fontWeight: 700 }}>
                                    상담 신청이 접수됐습니다.<br />선택하신 시간대에 상담원이 연락드립니다.
                                </div>
                                <p className="muted">접수번호: <b>{leadSuccessNo}</b></p>
                                <button type="button" className="mv2-btn mv2-primary mv2-wide" onClick={() => setLeadOpen(false)}>확인</button>
                            </div>
                        ) : (
                            <form className="mv2-request" onSubmit={handleLeadSubmit}
                                onInvalidCapture={() => journey.current?.mark("invalid")}
                                onChangeCapture={event => {
                                    const target = event.target;
                                    if (target instanceof HTMLInputElement && target.type === "checkbox") return;
                                    journey.current?.mark(leadAgreed ? "agree" : "input");
                                }}>
                                <div className="mv2-selectedPlan">
                                    마음든든 5 <b>월 54,000원 × 96회</b>
                                </div>

                                {leadFromChat && leadSummary && (
                                    <div className="mv2-bridge">
                                        <b>상담원에게 전할 내용</b>
                                        <div>{leadSummary}</div>
                                        <label className="mv2-check" style={{ marginTop: 10 }}>
                                            <input
                                                type="checkbox"
                                                checked={shareSummary}
                                                onChange={(e) => toggleSummaryConsent(e.target.checked)}
                                            />
                                            상담 요약을 문의사항에 넣기 (선택)
                                        </label>
                                        <button
                                            type="button"
                                            className="mv2-backChat"
                                            style={{ marginTop: 6 }}
                                            onClick={() => {
                                                setLeadOpen(false);
                                                setChatOpen(true);
                                            }}
                                        >
                                            대화로 돌아가기
                                        </button>
                                    </div>
                                )}

                                <fieldset>
                                    <legend>누구를 위한 준비인가요?</legend>
                                    <div className="mv2-segments">
                                        {["부모님", "본인", "조부모님", "기타"].map((w) => (
                                            <label key={w}>
                                                <input type="radio" name="mv2-who" value={w} checked={leadWho === w} onChange={() => setLeadWho(w)} />
                                                <span>{w}</span>
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>

                                <label>
                                    성함
                                    <input value={leadName} onChange={(e) => setLeadName(e.target.value)} required maxLength={25} placeholder="성함 입력" />
                                </label>
                                <label>
                                    연락처
                                    <input
                                        value={leadPhone}
                                        onChange={(e) => setLeadPhone(formatPhoneInput(e.target.value))}
                                        type="tel"
                                        inputMode="numeric"
                                        autoComplete="tel"
                                        maxLength={13}
                                        placeholder="010-0000-0000"
                                        required
                                    />
                                </label>

                                <fieldset>
                                    <legend>희망 통화 시간</legend>
                                    <div className="mv2-segments">
                                        {["상시", "오전", "오후", "저녁"].map((t) => (
                                            <label key={t}>
                                                <input type="radio" name="mv2-when" value={t} checked={leadWhen === t} onChange={() => setLeadWhen(t)} />
                                                <span>{t}</span>
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>

                                <label>
                                    문의사항 (선택)
                                    <textarea value={leadNote} onChange={(e) => setLeadNote(e.target.value)} rows={2} maxLength={400} placeholder="궁금한 내용을 적어 주세요" />
                                </label>

                                <details>
                                    <summary style={{ fontSize: ".875rem", padding: "4px 0" }}>개인정보 수집·이용 안내 보기</summary>
                                    <p style={{ fontSize: ".84rem", marginTop: 6 }}>
                                        상담과 가입 안내를 위해 성함, 연락처, 상담 신청 내용을 수집합니다. 동의를 거부하실 수 있으며, 이 경우 전화 상담 접수가 어렵습니다.
                                    </p>
                                </details>

                                <label className="mv2-check">
                                    <input type="checkbox" checked={leadAgreed} onChange={(e) => { setLeadAgreed(e.target.checked); journey.current?.mark(e.target.checked ? "agree" : "input"); }} required />
                                    개인정보 수집·이용 동의 (필수)
                                </label>

                                {leadError && <div className="mv2-error">{leadError}</div>}

                                <button type="submit" className="mv2-btn mv2-primary mv2-wide" disabled={leadSubmitting}>
                                    {leadSubmitting ? "접수 처리 중..." : "상담 신청하기"}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            )}

            {/* Hybrid Conversion Service Detail Modal */}
            {selectedHybrid && (
                <div
                    className="mv2-overlay center"
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${selectedHybrid.title} 전환서비스 상세`}
                    onClick={() => setSelectedHybrid(null)}
                >
                    <div className="mv2-modal mv2-hybrid-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="mv2-hybrid-modal-head">
                            <img src={selectedHybrid.img} alt={selectedHybrid.title} />
                            <div className="mv2-hybrid-modal-veil" />
                            <button
                                type="button"
                                className="mv2-banner-close mv2-hybrid-close"
                                onClick={() => setSelectedHybrid(null)}
                                aria-label="전환서비스 상세 닫기"
                            >
                                ×
                            </button>
                            <div className="mv2-hybrid-modal-title">
                                <span className="mv2-banner-badge">전환(하이브리드) 서비스 · {selectedHybrid.label}</span>
                                <h3>{selectedHybrid.title}</h3>
                                <p>{selectedHybrid.subtitle}</p>
                            </div>
                        </div>

                        <div className="mv2-hybrid-modal-body">
                            <p className="mv2-hybrid-modal-desc">{selectedHybrid.desc}</p>

                            <div className="mv2-hybrid-guide">
                                <div><span>이용 대상</span><b>{selectedHybrid.guide.available}</b></div>
                                <div><span>신청 기준</span><b>{selectedHybrid.guide.conditions}</b></div>
                                <div><span>별도 비용</span><b>{selectedHybrid.guide.fees}</b></div>
                                <div><span>접수 방법</span><b>{selectedHybrid.guide.method}</b></div>
                            </div>

                            <div className="mv2-hybrid-items-head">
                                <h4>실시간 전환 가능 상품</h4>
                                <div className="mv2-hybrid-filters" role="group" aria-label="상품 상태 필터">
                                    {(["전체", "접수중", "접수마감"] as const).map((status) => (
                                        <button
                                            key={status}
                                            type="button"
                                            className={hybridFilter === status ? "active" : ""}
                                            onClick={() => setHybridFilter(status)}
                                        >
                                            {status}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {hybridLoading ? (
                                <div className="mv2-hybrid-state">소노아임레디 실시간 상품 목록을 불러오는 중이에요...</div>
                            ) : hybridError ? (
                                <div className="mv2-hybrid-state error">
                                    <p>{hybridError}</p>
                                    <a
                                        href={`https://www.sonoimready.com/front/sc/chgServList/${selectedHybrid.officialSlug}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mv2-btn mv2-light mv2-small"
                                    >
                                        소노아임레디 공식 페이지 보기 ↗
                                    </a>
                                </div>
                            ) : filteredHybridItems.length === 0 ? (
                                <div className="mv2-hybrid-state">
                                    조건에 맞는 상품이 없습니다.
                                </div>
                            ) : (
                                <div className="mv2-hybrid-items">
                                    {filteredHybridItems.map((item, idx) => (
                                        <article key={`${item.name}-${idx}`} className="mv2-hybrid-item">
                                            {item.img && (
                                                <div className="mv2-hybrid-item-img">
                                                    <img loading="lazy" src={item.img} alt={item.name} />
                                                </div>
                                            )}
                                            <div className="mv2-hybrid-item-info">
                                                <div className="mv2-hybrid-item-tags">
                                                    {item.status && (
                                                        <span className={`mv2-status-badge ${item.status === "접수중" ? "open" : "closed"}`}>
                                                            {item.status}
                                                        </span>
                                                    )}
                                                    {item.tags.map((t) => (
                                                        <span key={t} className="mv2-tag-chip">{t}</span>
                                                    ))}
                                                </div>
                                                <h5>{item.name}</h5>
                                                {item.desc && <p>{item.desc}</p>}
                                                <div className="mv2-hybrid-item-bottom">
                                                    <div>
                                                        <strong>{item.price}</strong>
                                                        <small>{item.period}</small>
                                                    </div>
                                                    {item.link && (
                                                        <a href={item.link} target="_blank" rel="noopener noreferrer">
                                                            상세 보기 ↗
                                                        </a>
                                                    )}
                                                </div>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}

                            {selectedHybrid.notes && (
                                <div className="mv2-hybrid-modal-note">
                                    <strong>확인 사항</strong>
                                    <p>{selectedHybrid.notes}</p>
                                </div>
                            )}
                        </div>

                        <div className="mv2-hybrid-modal-foot">
                            <a
                                href={`https://www.sonoimready.com/front/sc/chgServList/${selectedHybrid.officialSlug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mv2-btn mv2-light mv2-small"
                            >
                                공식 목록 전체 보기 ↗
                            </a>
                            <button
                                type="button"
                                className="mv2-btn mv2-primary mv2-small"
                                onClick={() => {
                                    setSelectedHybrid(null);
                                    openLead(false);
                                }}
                            >
                                상담 신청하기
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Existing E-Contract Drawer */}
            <MaeumEcontractDrawer
                isOpen={isEcontractOpen}
                onClose={() => setIsEcontractOpen(false)}
                partnerName={partnerName}
                partnerId={partnerId}
                partnerPhone={partnerPhone}
                initialPlan="5"
                theme="maeum-v2"
            />
        </div>
    );
}
