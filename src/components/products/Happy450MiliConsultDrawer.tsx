"use client";

import React, { useEffect, useState } from "react";
import "./maeum-econtract.css";
import type { MaeumGiftItem } from "./MaeumGiftEventSection";
import { getCurrentLandingContext } from "@/lib/landingInfo";

export type Happy450MiliUnit = "1" | "2" | "3" | "consult";

interface Happy450MiliConsultDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    initialUnit?: Happy450MiliUnit;
    productType?: string;
    partnerId?: string;
    partnerUrl?: string;
    partnerName?: string;
    partnerPhone?: string;
    gifts?: MaeumGiftItem[];
    selectedGiftId?: string;
    onSelectGiftId?: (id: string) => void;
}

const UNIT_OPTIONS: {
    key: Happy450MiliUnit;
    label: string;
    priceText: string;
    subText: string;
}[] = [
    {
        key: "1",
        label: "1구좌 (실속)",
        priceText: "월 18,000원 (카드 시 6,000원)",
        subText: "소노 연10박 + GC기본",
    },
    {
        key: "2",
        label: "2구좌 ★ 인기",
        priceText: "월 36,000원 (카드 시 24,000원)",
        subText: "GC플러스(차량·가사) + 전환",
    },
    {
        key: "3",
        label: "3구좌 풀케어",
        priceText: "월 54,000원 (카드 시 42,000원)",
        subText: "GC프리미엄(신라스테이 1박)",
    },
    {
        key: "consult",
        label: "상담 후 결정",
        priceText: "맞춤 구좌·카드 추천",
        subText: "전문 상담원 무료 설계",
    },
];

const TARGET_OPTIONS = ["할머니·할아버지", "부모님", "본인·가족 전체"] as const;

const TIME_OPTIONS = [
    "평일 일과 후 (18~21시)",
    "주말·공휴일",
    "문자·카톡 먼저 안내",
    "언제든 통화 가능",
];

function formatPhoneInput(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 3) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

export default function Happy450MiliConsultDrawer({
    isOpen,
    onClose,
    initialUnit = "2",
    productType = "더 해피 450 ONE(밀리)",
    partnerId = "",
    partnerUrl = "",
    partnerName = "",
    partnerPhone = "",
    gifts = [],
    selectedGiftId = "",
    onSelectGiftId,
}: Happy450MiliConsultDrawerProps) {
    const [unit, setUnit] = useState<Happy450MiliUnit>(initialUnit);
    const [target, setTarget] = useState<(typeof TARGET_OPTIONS)[number]>("할머니·할아버지");
    const [internalGiftId, setInternalGiftId] = useState<string>(selectedGiftId);
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [preferredTime, setPreferredTime] = useState(TIME_OPTIONS[0]);
    const [inquiry, setInquiry] = useState("");
    const [privacyAgreed, setPrivacyAgreed] = useState(true);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [submittedNo, setSubmittedNo] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            setUnit(initialUnit);
            setErrorMsg("");
            if (gifts.length > 0) {
                const matched = gifts.find((g) => g._id === selectedGiftId);
                const nextId = matched ? matched._id : gifts[0]._id;
                setInternalGiftId(nextId);
                onSelectGiftId?.(nextId);
            } else {
                setInternalGiftId("");
            }
        }
    }, [isOpen, initialUnit, gifts, selectedGiftId, onSelectGiftId]);

    useEffect(() => {
        if (!isOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const selectedUnitInfo = UNIT_OPTIONS.find((u) => u.key === unit) || UNIT_OPTIONS[1];
    const activeGift =
        gifts.length > 0
            ? gifts.find((g) => g._id === internalGiftId) || gifts[0]
            : null;

    const handleClose = () => {
        if (submittedNo) {
            setSubmittedNo(null);
            setName("");
            setPhone("");
            setInquiry("");
        }
        setErrorMsg("");
        onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg("");

        const trimmedName = name.trim();
        const phoneDigits = phone.replace(/\D/g, "");

        if (!trimmedName) {
            setErrorMsg("성함을 입력해 주세요.");
            return;
        }
        if (phoneDigits.length < 10) {
            setErrorMsg("올바른 연락처를 입력해 주세요.");
            return;
        }
        if (!privacyAgreed) {
            setErrorMsg("개인정보 수집 및 이용에 동의해 주세요.");
            return;
        }

        setIsSubmitting(true);
        try {
            const effectivePartnerId =
                partnerId && !partnerId.startsWith("P-TEMP-")
                    ? partnerId
                    : partnerUrl || "ADMIN";

            const unitPlanLabel =
                unit === "consult"
                    ? `상담 후 결정 (${target})`
                    : `${unit}구좌 · ${target}`;

            const response = await fetch("/api/applications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    partnerId: effectivePartnerId,
                    partnerName: partnerName || "본사 직접 신청",
                    productType,
                    planType: unitPlanLabel,
                    name: trimmedName,
                    phone,
                    preferredTime,
                    inquiry:
                        inquiry.trim() ||
                        `${productType} 군장병 전용 상담 신청 (${selectedUnitInfo.label} / ${target})`,
                    accessPath: "H",
                    ...getCurrentLandingContext(),
                    selectedGift: activeGift?.name || "",
                    selectedGiftId: activeGift?._id || "",
                }),
            });

            const result = await response.json().catch(() => null);
            if (!response.ok || !result?.success) {
                throw new Error(result?.message || "상담 신청 처리 중 오류가 발생했습니다.");
            }

            setSubmittedNo(result.data?.applicationNo || "접수완료");
        } catch (err) {
            setErrorMsg(
                err instanceof Error
                    ? err.message
                    : "상담 신청 중 오류가 발생했습니다. 다시 시도해 주세요."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div
            className="ec-drawer-overlay theme-beige"
            role="dialog"
            aria-modal="true"
            aria-label="더 해피 450 ONE(밀리) 군장병 전용 상담 신청"
            onClick={handleClose}
        >
            <aside className="ec-drawer theme-beige" onClick={(e) => e.stopPropagation()}>
                {/* Topbar */}
                <div className="ec-topbar">
                    <div className="ec-brand">
                        <span
                            className="ec-brand-mark"
                            style={{ background: "linear-gradient(135deg,#121c2d 0%,#1f3354 100%)", color: "#f3c474" }}
                        >
                            H
                        </span>
                        <span>더 해피 450 ONE (밀리) 상담 신청</span>
                    </div>
                    <button type="button" className="ec-close-btn" onClick={handleClose}>
                        닫기 ✕
                    </button>
                </div>

                {/* Scrollable Body */}
                <div className="ec-scroll">
                    <div className="mc-body">
                        <div
                            className="mc-hero-card"
                            style={{
                                background: "linear-gradient(135deg,#121c2d 0%,#1b2c47 100%)",
                                color: "#f8fafc",
                                borderColor: "rgba(231,177,92,0.35)",
                            }}
                        >
                            <div
                                className="mc-hero-badge"
                                style={{ background: "rgba(52,211,153,0.18)", color: "#6ee7b7" }}
                            >
                                군장병 전용 · 30초 간편 접수
                            </div>
                            <h2 style={{ color: "#ffffff" }}>
                                월 6,000원부터 시작하는
                                <br />
                                GC헬스케어 · 소노 연 10박 · 100% 환급
                            </h2>
                            <p style={{ color: "#cbd5e1" }}>
                                희망 구좌와 편하신 연락 시간만 남겨주시면, 제휴카드 할인 방법과
                                직계가족 헬스케어 등록까지 친절하게 안내해 드립니다.
                            </p>
                        </div>

                        {partnerName && (
                            <div className="mc-partner-strip">
                                <span>
                                    담당 파트너: <strong>{partnerName}</strong>
                                </span>
                                {partnerPhone && (
                                    <a href={`tel:${partnerPhone.replace(/\D/g, "")}`}>
                                        📞 {partnerPhone}
                                    </a>
                                )}
                            </div>
                        )}

                        {submittedNo ? (
                            <div className="mc-done" role="status">
                                <div
                                    className="mc-done-icon"
                                    style={{ background: "#0f8f63", color: "#fff" }}
                                >
                                    ✓
                                </div>
                                <h3>군장병 전용 상담 신청이 접수되었습니다.</h3>
                                <p>
                                    남겨주신 희망 시간({preferredTime})에 맞춰 전문 상담원이 안내해
                                    드리겠습니다.
                                </p>
                                <div className="mc-done-summary">
                                    <div>
                                        <strong>접수번호:</strong> {submittedNo}
                                    </div>
                                    <div>
                                        <strong>신청상품:</strong> 더 해피 450 ONE(밀리) ·{" "}
                                        {selectedUnitInfo.label}
                                    </div>
                                    <div>
                                        <strong>준비대상:</strong> {target}
                                    </div>
                                    {activeGift && (
                                        <div>
                                            <strong>선택 사은품:</strong> 🎁 {activeGift.name}
                                        </div>
                                    )}
                                    <div>
                                        <strong>연락처:</strong> {phone}
                                    </div>
                                    <div>
                                        <strong>희망시간:</strong> {preferredTime}
                                    </div>
                                </div>
                                <div className="mc-done-actions">
                                    <button
                                        type="button"
                                        className="mc-submit-btn"
                                        style={{ background: "#121c2d" }}
                                        onClick={handleClose}
                                    >
                                        확인
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <form
                                id="happy450-mili-consult-form"
                                className="mc-card"
                                onSubmit={handleSubmit}
                            >
                                <div className="mc-field">
                                    <span className="mc-label">누구를 위한 준비인가요?</span>
                                    <div className="mc-seg-grid">
                                        {TARGET_OPTIONS.map((item) => (
                                            <button
                                                key={item}
                                                type="button"
                                                className={`mc-seg-btn ${target === item ? "active" : ""}`}
                                                onClick={() => setTarget(item)}
                                            >
                                                {item}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="mc-field">
                                    <span className="mc-label">희망 구좌 선택</span>
                                    <div
                                        style={{
                                            display: "grid",
                                            gridTemplateColumns: "1fr 1fr",
                                            gap: "8px",
                                        }}
                                    >
                                        {UNIT_OPTIONS.map((opt) => {
                                            const isSel = unit === opt.key;
                                            return (
                                                <button
                                                    key={opt.key}
                                                    type="button"
                                                    onClick={() => setUnit(opt.key)}
                                                    style={{
                                                        padding: "12px 10px",
                                                        borderRadius: "12px",
                                                        border: isSel
                                                            ? "2px solid #121c2d"
                                                            : "1px solid #e2d5c4",
                                                        background: isSel ? "#121c2d" : "#fff",
                                                        color: isSel ? "#fff" : "#1b2230",
                                                        textAlign: "left",
                                                        cursor: "pointer",
                                                    }}
                                                >
                                                    <div
                                                        style={{
                                                            fontSize: "13.5px",
                                                            fontWeight: 900,
                                                            color: isSel ? "#f3c474" : "#121c2d",
                                                        }}
                                                    >
                                                        {opt.label}
                                                    </div>
                                                    <div
                                                        style={{
                                                            fontSize: "11px",
                                                            fontWeight: 700,
                                                            marginTop: "3px",
                                                            color: isSel ? "#e2e8f0" : "#5e6776",
                                                        }}
                                                    >
                                                        {opt.priceText}
                                                    </div>
                                                    <div
                                                        style={{
                                                            fontSize: "10.5px",
                                                            fontWeight: 600,
                                                            marginTop: "2px",
                                                            color: isSel ? "#6ee7b7" : "#0f8f63",
                                                        }}
                                                    >
                                                        {opt.subText}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {gifts.length > 0 && (
                                    <div className="mc-field">
                                        <span className="mc-label">
                                            🎁 사은품 선택{" "}
                                            <span
                                                style={{
                                                    fontWeight: 500,
                                                    color: "#8a5d3b",
                                                    fontSize: "12px",
                                                }}
                                            >
                                                (
                                                {gifts.length === 1
                                                    ? "자동 선택됨"
                                                    : "원하시는 사은품을 선택하세요"}
                                                )
                                            </span>
                                        </span>
                                        <div
                                            style={{
                                                display: "grid",
                                                gridTemplateColumns:
                                                    gifts.length === 1
                                                        ? "1fr"
                                                        : "repeat(2, minmax(0, 1fr))",
                                                gap: "8px",
                                            }}
                                        >
                                            {gifts.map((g) => {
                                                const isSel = activeGift?._id === g._id;
                                                const thumb =
                                                    g.resolvedThumbnailUrl || g.thumbnailUrl;
                                                return (
                                                    <button
                                                        key={g._id}
                                                        type="button"
                                                        onClick={() => {
                                                            setInternalGiftId(g._id);
                                                            onSelectGiftId?.(g._id);
                                                        }}
                                                        style={{
                                                            display: "flex",
                                                            alignItems: "center",
                                                            gap: "10px",
                                                            padding: "8px 10px",
                                                            borderRadius: "12px",
                                                            border: isSel
                                                                ? "2px solid #c99242"
                                                                : "1px solid #e2d5c4",
                                                            background: isSel ? "#fdf7ef" : "#fff",
                                                            textAlign: "left",
                                                            cursor: "pointer",
                                                        }}
                                                    >
                                                        <img
                                                            src={thumb}
                                                            alt={g.name}
                                                            style={{
                                                                width: "44px",
                                                                height: "44px",
                                                                borderRadius: "8px",
                                                                objectFit: "cover",
                                                                flexShrink: 0,
                                                                background: "#f3eadc",
                                                            }}
                                                        />
                                                        <div style={{ minWidth: 0, flex: 1 }}>
                                                            <div
                                                                style={{
                                                                    fontSize: "12.5px",
                                                                    fontWeight: 800,
                                                                    color: "#1b2230",
                                                                    lineHeight: 1.3,
                                                                    overflow: "hidden",
                                                                    textOverflow: "ellipsis",
                                                                    display: "-webkit-box",
                                                                    WebkitLineClamp: 2,
                                                                    WebkitBoxOrient: "vertical",
                                                                }}
                                                            >
                                                                {g.name}
                                                            </div>
                                                            {isSel && (
                                                                <span
                                                                    style={{
                                                                        display: "inline-block",
                                                                        marginTop: "2px",
                                                                        fontSize: "10.5px",
                                                                        fontWeight: 800,
                                                                        color: "#94621d",
                                                                    }}
                                                                >
                                                                    ✓ 선택됨
                                                                </span>
                                                            )}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {activeGift?.notice && (
                                            <div
                                                style={{
                                                    marginTop: "6px",
                                                    padding: "8px 10px",
                                                    borderRadius: "8px",
                                                    background: "#f7efe4",
                                                    border: "1px solid #e5d7c4",
                                                    fontSize: "11.5px",
                                                    color: "#6b503d",
                                                    whiteSpace: "pre-line",
                                                    lineHeight: 1.45,
                                                }}
                                            >
                                                ※ {activeGift.notice}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="mc-field">
                                    <label className="mc-label" htmlFor="hm-name">
                                        성함 <span className="mc-req">*</span>
                                    </label>
                                    <input
                                        id="hm-name"
                                        type="text"
                                        className="mc-input"
                                        placeholder="성함을 입력해 주세요"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        required
                                    />
                                </div>

                                <div className="mc-field">
                                    <label className="mc-label" htmlFor="hm-phone">
                                        연락처 <span className="mc-req">*</span>
                                    </label>
                                    <input
                                        id="hm-phone"
                                        type="tel"
                                        inputMode="numeric"
                                        className="mc-input"
                                        placeholder="010-0000-0000"
                                        value={phone}
                                        onChange={(e) =>
                                            setPhone(formatPhoneInput(e.target.value))
                                        }
                                        required
                                    />
                                </div>

                                <div className="mc-field">
                                    <span className="mc-label">
                                        희망 연락 시간 (부대 일과 배려)
                                    </span>
                                    <div className="mc-chip-grid">
                                        {TIME_OPTIONS.map((timeOpt) => (
                                            <button
                                                key={timeOpt}
                                                type="button"
                                                className={`mc-chip ${preferredTime === timeOpt ? "active" : ""}`}
                                                onClick={() => setPreferredTime(timeOpt)}
                                            >
                                                {timeOpt}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="mc-field">
                                    <label className="mc-label" htmlFor="hm-inquiry">
                                        문의사항 (선택)
                                    </label>
                                    <textarea
                                        id="hm-inquiry"
                                        className="mc-textarea"
                                        placeholder="예: 할머니 GC헬스케어 등록 방법, 제휴카드 할인 조건이 궁금해요."
                                        value={inquiry}
                                        onChange={(e) => setInquiry(e.target.value)}
                                    />
                                </div>

                                <div className="mc-agree-box">
                                    <label className="mc-agree-label">
                                        <input
                                            type="checkbox"
                                            checked={privacyAgreed}
                                            onChange={(e) => setPrivacyAgreed(e.target.checked)}
                                        />
                                        <span>개인정보 수집 및 이용 동의 (필수)</span>
                                    </label>
                                    <p className="mc-agree-desc">
                                        수집항목: 성함, 연락처, 상담신청 내용 / 이용목적: 더 해피
                                        450 ONE(밀리) 상품 상담 및 가입 안내 / 보유기간: 상담 완료
                                        후 관련 법령에 따라 보관 및 파기
                                    </p>
                                </div>

                                {errorMsg && (
                                    <div className="mc-error" role="alert">
                                        {errorMsg}
                                    </div>
                                )}
                            </form>
                        )}
                    </div>
                </div>

                {/* Sticky Bottom Submit Bar */}
                {!submittedNo && (
                    <div className="mc-footbar">
                        <button
                            type="submit"
                            form="happy450-mili-consult-form"
                            className="mc-submit-btn"
                            style={{
                                background: "linear-gradient(135deg,#121c2d 0%,#1f3354 100%)",
                                color: "#f3c474",
                            }}
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? "접수 중..." : "군장병 무료 상담 신청 완료하기 →"}
                        </button>
                    </div>
                )}
            </aside>
        </div>
    );
}
