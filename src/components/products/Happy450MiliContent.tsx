"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Footer } from "@/components/layout";
import { getCurrentLandingContext } from "@/lib/landingInfo";
import { useEscapeKey } from "@/lib/useEscapeKey";
import ImportantNotice from "@/components/common/ImportantNotice";
import { hybridDetails } from "./Happy450Content";
import Happy450MiliConsultDrawer, {
    type Happy450MiliUnit,
} from "./Happy450MiliConsultDrawer";
import {
    LandingGiftBottom,
    LandingGiftOverlays,
    LandingGiftTop,
    useLandingGiftEvent,
} from "./LandingGiftWidgets";

interface Happy450MiliContentProps {
    landingKey?: string;
    floatingCtaText?: string;
    partnerMode?: boolean;
    partnerUrl?: string;
    partnerName?: string;
    partnerId?: string;
    partnerPhone?: string;
}

const HYBRID_CARDS = [
    {
        key: "크루즈",
        title: "프리미엄 럭셔리 크루즈",
        subtitle: "부모님·조부모님 효도여행 1순위",
        desc: "지중해·한중일·동남아 5성급 대형 크루즈! 선상 뷔페·공연·한국인 가이드 전담 동행까지 한 번에 전환.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product09.jpg",
        features: ["5성급 대형 크루즈 객실", "한국인 가이드 동행", "선상 식사·공연 풀패키지"],
    },
    {
        key: "웨딩",
        title: "로맨틱 웨딩 컨설팅",
        subtitle: "전역 후 내 결혼 준비도 이걸로!",
        desc: "인기 스튜디오·명품 드레스·메이크업(스드메)부터 예복·청담 주얼리·소노 웨딩홀 대관료 우대까지.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product06.jpg",
        features: ["스드메 & 명품 드레스 제휴", "웨딩 플래너 1:1 케어", "예복·예물·신혼가전 연계"],
    },
    {
        key: "여행",
        title: "세계 여행 & 제주 렌터카",
        subtitle: "하나투어 해외패키지 · 국내숙박",
        desc: "해외·국내 패키지부터 일본·호주 맞춤 투어, 회원 전용 국내 숙박 및 제주 렌터카까지 실시간 전환.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product01.jpg",
        features: ["하나투어 패키지 연계", "회원 전용 숙박 우대", "납입금 한도 내 실시간 전환"],
    },
    {
        key: "리빙",
        title: "스마트 홈 리빙 · 이사",
        subtitle: "현대리바트 가구 · 통인익스프레스",
        desc: "전역 후 독립·신혼집을 위한 현대리바트 가구 패키지부터 통인익스프레스 프리미엄 이사까지 지원.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product07.jpg",
        features: ["현대리바트 가구 패키지", "통인익스프레스 이사 지원", "레디캐시 연계 홈 스타일링"],
    },
    {
        key: "골프",
        title: "VIP 골프 라운딩 투어",
        subtitle: "국내외 명문 골프장 특별 라운딩",
        desc: "명문 골프 클럽 라운딩과 최고급 리조트 숙박이 연계된 프리미엄 골프 투어 서비스 전환.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product02.jpg",
        features: ["명문 CC 그린피 우대", "해외 골프 맞춤형 투어", "동반자 우대 예약 지원"],
    },
    {
        key: "교육/어학연수",
        title: "어학연수 & 교육 패키지",
        subtitle: "글로벌 영어캠프 · 대교 눈높이",
        desc: "해외 프리미엄 영어캠프부터 대교 눈높이 초·중등 학습 패키지까지 주계약금 및 레디캐시 전환.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product04.jpg",
        features: ["해외 명문 어학원·캠프", "24시간 현지 안전 케어", "대교 눈높이 패키지 지원"],
    },
    {
        key: "쇼핑",
        title: "명품 라이프 & 쇼핑 케어",
        subtitle: "명품 매입·수선 · 스마트 가전",
        desc: "정품 명품 매입·수선 케어부터 최신 스마트 홈 가전, 라이프스타일 아이템까지 내 혜택 그대로 구매.",
        img: "https://github.com/jihoon3813-commits/img_sono/blob/main/photo_best02_product10.jpg?raw=true",
        features: ["명품 시계·가방 매입/수선", "최신 가전·리빙 라인업", "소노아임레디몰 레디캐시"],
    },
    {
        key: "쉼케어",
        title: "장지 시설 서비스 (쉼케어)",
        subtitle: "전국 우수 봉안당·수목장·봉안묘",
        desc: "합법적 허가 및 체계적 관리가 검증된 전국 명품 추모공원 안치 우대 및 현장 동행 답사 지원.",
        img: "https://github.com/jihoon3813-commits/img_sono/blob/main/photo_best02_product08.jpg?raw=true",
        features: ["전국 우수 봉안당·수목장", "합법적 허가 검증 시설", "전문 컨설팅 & 동행 답사"],
    },
];

function formatPhoneInput(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 3) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

export default function Happy450MiliContent({
    landingKey = "happy450-mili",
    floatingCtaText,
    partnerMode = false,
    partnerUrl = "",
    partnerName = "",
    partnerId = "",
    partnerPhone = "",
}: Happy450MiliContentProps = {}) {
    const giftState = useLandingGiftEvent(landingKey);

    // Drawer & Modal States
    const [isConsultDrawerOpen, setIsConsultDrawerOpen] = useState(false);
    const [drawerUnit, setDrawerUnit] = useState<Happy450MiliUnit>("2");
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    useEscapeKey(isShareModalOpen, () => setIsShareModalOpen(false));
    const [shareCopied, setShareCopied] = useState(false);

    // Plan & Wealth-Tech Simulator State (1, 2, 3구좌 × 제휴카드 할인)
    const [planUnit, setPlanUnit] = useState<1 | 2 | 3>(1);
    const [cardDisc, setCardDisc] = useState<0 | 12000 | 19000>(12000);

    // Hybrid Service Modal State
    const [selectedHybrid, setSelectedHybrid] = useState<string | null>(null);
    useEscapeKey(Boolean(selectedHybrid), () => setSelectedHybrid(null));
    const [hybridItems, setHybridItems] = useState<any[]>([]);
    const [isLoadingItems, setIsLoadingItems] = useState(false);
    const [hybridStatusFilter, setHybridStatusFilter] = useState<"전체" | "접수중" | "접수마감">("전체");

    // Inline Consultation Form State (hoon/sono-happy450-antigravity style)
    const [inlineTopic, setInlineTopic] = useState<string>("가족 건강지원");
    const [inlineUnit, setInlineUnit] = useState<Happy450MiliUnit>("2");
    const [inlineName, setInlineName] = useState("");
    const [inlinePhone, setInlinePhone] = useState("");
    const [inlineCallTime, setInlineCallTime] = useState("평일 일과 후 (18~21시)");
    const [inlineConsent, setInlineConsent] = useState(true);
    const [inlineSubmitting, setInlineSubmitting] = useState(false);
    const [inlineError, setInlineError] = useState("");
    const [inlineDoneNo, setInlineDoneNo] = useState<string | null>(null);

    const openDrawer = useCallback((unit: Happy450MiliUnit = "2") => {
        setDrawerUnit(unit);
        setIsConsultDrawerOpen(true);
    }, []);

    const jumpToConsult = useCallback((topic?: string) => {
        if (topic) setInlineTopic(topic);
        const el = document.getElementById("consult");
        if (el) el.scrollIntoView({ behavior: "smooth" });
    }, []);

    useEffect(() => {
        if (!selectedHybrid) {
            setHybridItems([]);
            setHybridStatusFilter("전체");
            document.body.style.overflow = "";
            return;
        }
        setHybridStatusFilter("전체");
        document.body.style.overflow = "hidden";
        const detail = hybridDetails[selectedHybrid];
        setHybridItems(detail?.items || []);
        setIsLoadingItems(true);
        fetch(`/api/hybrid?category=${encodeURIComponent(selectedHybrid)}`)
            .then((res) => res.json())
            .then((data) => {
                if (data.success && Array.isArray(data.items) && data.items.length > 0) {
                    setHybridItems(data.items);
                }
            })
            .catch((err) => console.error("Failed to load hybrid products:", err))
            .finally(() => setIsLoadingItems(false));

        return () => {
            document.body.style.overflow = "";
        };
    }, [selectedHybrid]);

    const handleInlineSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setInlineError("");
        const trimmedName = inlineName.trim();
        const digits = inlinePhone.replace(/\D/g, "");
        if (!trimmedName) {
            setInlineError("이름을 입력해 주세요.");
            return;
        }
        if (digits.length < 10) {
            setInlineError("올바른 휴대폰 번호를 입력해 주세요.");
            return;
        }
        if (!inlineConsent) {
            setInlineError("개인정보 수집·이용에 동의해 주세요.");
            return;
        }

        setInlineSubmitting(true);
        try {
            const effectivePartnerId =
                partnerId && !partnerId.startsWith("P-TEMP-")
                    ? partnerId
                    : partnerUrl || "ADMIN";

            const activeGift = giftState.gifts.find((g) => g._id === giftState.selectedGiftId) || giftState.gifts[0];
            const res = await fetch("/api/applications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    partnerId: effectivePartnerId,
                    partnerName: partnerName || "본사 직접 신청",
                    productType: "더 해피 450 ONE(밀리)",
                    planType: inlineUnit === "consult" ? `상담 후 결정 (${inlineTopic})` : `${inlineUnit}구좌 · ${inlineTopic}`,
                    name: trimmedName,
                    phone: inlinePhone,
                    preferredTime: inlineCallTime,
                    inquiry: `더 해피 450 ONE(밀리) 군장병 상담 신청 (${inlineTopic} / ${inlineUnit === "consult" ? "상담 후 결정" : `${inlineUnit}구좌`})`,
                    accessPath: "H",
                    ...getCurrentLandingContext("happy450-mili"),
                    selectedGift: activeGift?.name || "",
                    selectedGiftId: activeGift?._id || "",
                }),
            });
            const result = await res.json().catch(() => null);
            if (!res.ok || !result?.success) {
                throw new Error(result?.message || "상담 신청 처리 중 오류가 발생했습니다.");
            }
            setInlineDoneNo(result.data?.applicationNo || "접수완료");
        } catch (err) {
            setInlineError(err instanceof Error ? err.message : "접수 중 오류가 발생했습니다.");
        } finally {
            setInlineSubmitting(false);
        }
    };

    const handleCopyShare = () => {
        const shareUrl = typeof window !== "undefined" ? window.location.href : "https://sono-partners.com/products/happy450-mili";
        const text = `우리 가족이 함께 살펴볼 소노아임레디 더 해피 450 ONE(밀리)이에요.\nGC케어 무료 건강상담·병원예약·간병·신라스테이 숙박 지원과 소노호텔앤리조트 연 10박 우대 혜택이 있고, 1구좌 월 18,000원(제휴카드 30만 원 시 월 6,000원) × 250회, 안 쓰면 만기 시 정상가 450만 원 100% 환급돼요!\n${shareUrl}`;
        navigator.clipboard.writeText(text).then(() => {
            setShareCopied(true);
            setTimeout(() => setShareCopied(false), 2500);
        });
    };

    const baseMonthly = planUnit * 18000;
    const netMonthly = Math.max(0, baseMonthly - cardDisc);
    const refundTotal = planUnit * 4500000;
    const paidTotal = netMonthly * 250;
    const netGain = Math.max(0, refundTotal - paidTotal);

    const gcRows =
        planUnit === 1
            ? [
                  { name: "평상시 건강관리 8종", val: "전액 무료", na: false },
                  { name: "간호사 병원 동행", val: "2회", na: false },
                  { name: "전문 간병인 지원", val: "3일", na: false },
                  { name: "전용 차량 에스코트", val: "2구좌부터 지원", na: true },
                  { name: "가사도우미 · 정리수납", val: "2구좌부터 지원", na: true },
                  { name: "케어스테이 (신라스테이 1박)", val: "3구좌 지원", na: true },
              ]
            : planUnit === 2
            ? [
                  { name: "평상시 건강관리 8종", val: "전액 무료", na: false },
                  { name: "간호사 병원 동행", val: "4회", na: false },
                  { name: "전문 간병인 지원", val: "6일", na: false },
                  { name: "전용 차량 에스코트", val: "2회", na: false },
                  { name: "가사도우미 · 정리수납", val: "각 1회", na: false },
                  { name: "케어스테이 (신라스테이 1박)", val: "3구좌 지원", na: true },
              ]
            : [
                  { name: "평상시 건강관리 8종", val: "전액 무료", na: false },
                  { name: "간호사 병원 동행", val: "6회", na: false },
                  { name: "전문 간병인 지원", val: "9일", na: false },
                  { name: "전용 차량 에스코트", val: "4회", na: false },
                  { name: "가사도우미 · 정리수납", val: "각 2회", na: false },
                  { name: "케어스테이 (신라스테이 1박)", val: "1박 무료 지원", na: false },
              ];

    return (
        <div className="min-h-screen bg-white text-[#172d35] antialiased selection:bg-[#e3ed9e] selection:text-[#113c40]">
            {/* ================= HEADER (hoon style) ================= */}
            <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e9efed]">
                <div className="max-w-[1360px] mx-auto min-h-[72px] px-5 sm:px-8 lg:px-12 flex items-center justify-between gap-6">
                    <a href="#top" className="inline-flex items-center gap-2 whitespace-nowrap">
                        <b className="font-serif text-[28px] sm:text-[32px] font-bold tracking-[-0.08em] leading-none text-[#172d35]">SONO</b>
                        <span className="font-bold tracking-[-0.06em] text-[15px] sm:text-[17px] text-[#172d35]">아임레디</span>
                        {partnerMode && partnerName && (
                            <span className="ml-1.5 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#e9f1ec] text-[#006866]">
                                {partnerName}
                            </span>
                        )}
                    </a>

                    <nav className="hidden md:flex items-center gap-7 text-[15px] font-bold text-[#172d35]">
                        <a href="#care" className="hover:text-[#006866] transition-colors">가족 건강지원</a>
                        <a href="#stay" className="hover:text-[#006866] transition-colors">휴가 숙박</a>
                        <a href="#plans" className="hover:text-[#006866] transition-colors">구좌별·환급</a>
                        <a href="#life-services" className="hover:text-[#006866] transition-colors">라이프서비스</a>
                        <a href="#fees" className="hover:text-[#006866] transition-colors">가입 전 확인</a>
                    </nav>

                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setIsShareModalOpen(true)}
                            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-[#006866] hover:bg-[#e9f1ec] px-3 py-2 rounded-full transition-colors cursor-pointer"
                        >
                            가족 공유
                        </button>
                        <button
                            type="button"
                            onClick={() => openDrawer("2")}
                            className="bg-[#113c40] hover:bg-[#20575a] text-white rounded-full px-5 py-2.5 text-sm font-bold transition-colors cursor-pointer"
                        >
                            상담 신청
                        </button>
                    </div>
                </div>
            </header>

            <main id="top">
                <LandingGiftTop
                    state={giftState}
                    onApplyWithGift={(gift) => {
                        giftState.setSelectedGiftId(gift._id);
                        openDrawer("2");
                    }}
                />

                {/* ================= 01. HERO (hoon rounded editorial card) ================= */}
                <section className="sm:px-5 pt-0 sm:pt-4">
                    <div className="max-w-[1512px] mx-auto relative isolate overflow-hidden sm:rounded-[22px] bg-[#31484c] text-white">
                        <img
                            src="/images/happy450-mili/hero.webp"
                            alt="저녁 바닷가에서 가족과 통화하는 장병"
                            className="absolute inset-0 w-full h-full object-cover object-[68%_40%] -z-20"
                        />
                        <div
                            className="absolute inset-0 -z-10"
                            style={{
                                background:
                                    "linear-gradient(90deg, rgba(9,32,35,.92) 0%, rgba(13,38,43,.80) 32%, rgba(10,30,31,.45) 58%, rgba(4,22,23,.08) 85%)",
                            }}
                        />

                        <div className="max-w-[1268px] mx-auto px-6 sm:px-12 py-14 sm:py-20 min-h-[460px] sm:min-h-[540px] flex items-center">
                            <div className="max-w-2xl">
                                <p className="flex items-center gap-3 text-[#f5f8e6] text-xs sm:text-sm font-bold tracking-wide mb-4">
                                    <span className="w-6 h-[2px] bg-[#e3ed9e] inline-block" />
                                    군 장병과 가족을 위한 더 해피 450 ONE (밀리)
                                </p>

                                <h1 className="text-[38px] sm:text-[56px] lg:text-[72px] font-bold leading-[1.13] tracking-[-0.04em] break-keep">
                                    할머니, 병원은
                                    <br />
                                    알아보셨어요?
                                </h1>

                                <p className="text-[#e3ed9e] font-bold text-xl sm:text-3xl tracking-[-0.03em] mt-3 leading-snug">
                                    휴가 땐 저랑 바다 보러 가요.
                                </p>

                                <p className="text-[#f1f4f1] text-sm sm:text-[17px] leading-relaxed mt-4 break-keep">
                                    제휴카드 시 <strong className="text-[#e3ed9e]">월 6,000원</strong>(카드 없어도 월 18,000원)으로
                                    <br className="hidden sm:inline" />
                                    업계 유일 <strong>GC헬스케어 무료 케어</strong>부터 <strong>소노리조트 연 10박</strong>,
                                    만기 시 <strong>정상가 450만 원 100% 환급</strong>까지.
                                </p>

                                <div className="flex flex-wrap gap-2.5 mt-7">
                                    <a
                                        href="#care"
                                        className="border border-white/60 rounded-[11px] inline-flex items-center gap-2 px-4 py-3 text-sm sm:text-[15px] font-bold text-white bg-[#132c2c]/45 backdrop-blur-md hover:bg-white hover:text-[#113c40] transition-all"
                                    >
                                        <span>♥</span> 가족 건강지원 보기
                                    </a>
                                    <a
                                        href="#stay"
                                        className="border border-white/60 rounded-[11px] inline-flex items-center gap-2 px-4 py-3 text-sm sm:text-[15px] font-bold text-white bg-[#132c2c]/45 backdrop-blur-md hover:bg-white hover:text-[#113c40] transition-all"
                                    >
                                        <span>☀</span> 휴가 숙박 혜택 보기
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => openDrawer("2")}
                                        className="rounded-[11px] inline-flex items-center gap-2 px-5 py-3 text-sm sm:text-[15px] font-bold bg-[#e3ed9e] text-[#113c40] hover:bg-[#edf5b8] transition-all cursor-pointer"
                                    >
                                        30초 무료 상담 →
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ================= 02. PRICE LINE BAR ================= */}
                <div className="border-b border-[#d9e1df] bg-white">
                    <div className="max-w-[1140px] mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-3 sm:gap-4">
                            <small className="text-xs sm:text-sm text-[#53666a]">소노아임레디 상조상품</small>
                            <strong className="text-xl sm:text-2xl font-bold tracking-tight text-[#172d35]">더 해피 450 ONE (밀리)</strong>
                        </div>
                        <div className="flex items-baseline gap-3 sm:gap-4 flex-wrap">
                            <strong className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#113c40]">
                                <small className="text-sm font-bold mr-0.5">월</small>18,000<span className="text-base font-bold">원</span>
                            </strong>
                            <span className="text-xs sm:text-sm font-bold text-[#006866] bg-[#e9f1ec] px-2.5 py-1 rounded-full">
                                제휴카드 30만 원 시 월 6,000원
                            </span>
                            <span className="text-xs sm:text-sm text-[#53666a]">1구좌 × 250회 · 만기 450만 원 100% 환급</span>
                        </div>
                    </div>
                </div>

                {/* ================= 03. BENEFIT CARDS (GC케어 + 소노호텔앤리조트) ================= */}
                <section className="py-14 sm:py-24 bg-[#f7f8f4]">
                    <div className="max-w-[1140px] mx-auto px-5 sm:px-8">
                        <header className="mb-8 sm:mb-10">
                            <p className="text-sm font-bold text-[#006866] mb-2">멤버십 핵심 혜택</p>
                            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#172d35] leading-[1.22]">
                                복무 중에도, 휴가 때도
                                <br className="sm:hidden" /> 가족과 함께
                            </h2>
                        </header>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                            {/* CARD 1: GC케어 */}
                            <article id="care" className="scroll-mt-24 bg-white border border-[#e1e6e1] rounded-[19px] overflow-hidden shadow-xs">
                                <div className="aspect-[2.15/1] bg-[#dce5dc] overflow-hidden">
                                    <img
                                        src="/images/happy450-mili/care.webp"
                                        alt="건강상담 전화를 받는 전문간호사"
                                        className="w-full h-full object-cover object-[50%_42%]"
                                    />
                                </div>
                                <div className="p-6 sm:p-8">
                                    <p className="flex items-center gap-2 font-bold text-[#006866] text-sm mb-3">
                                        <span>♥</span> GC케어 · 업계 유일 무료 헬스케어
                                    </p>
                                    <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172d35] mb-3 leading-snug">
                                        큰 병원, 어느 과로
                                        <br />
                                        예약하면 될까요?
                                    </h3>
                                    <p className="text-[#394e55] text-sm sm:text-base leading-relaxed">
                                        전문간호사·전문의 1:1 건강상담부터 대형병원 진료예약 대행, 명의 추천, 건강검진 우대 할인, 분기별 안부콜까지 1구좌만 가입해도 무료로 이용할 수 있습니다.
                                    </p>

                                    <ul className="mt-5 space-y-2 text-sm text-[#172d35] font-medium">
                                        {[
                                            "평상시 8종 무료: 건강상담 · 큰병원 예약 · 명의추천 · 검진할인 · 안부콜 · 9대 백신 · 건기식 임직원가 · 해외 중입자치료 컨시어지",
                                            "큰 병원 풀케어(구좌별): 전용 차량 에스코트 · 신라스테이 케어스테이 숙박 · 간호사 병원 동행 · 전문 간병인 · 퇴원 후 가사/정리수납",
                                        ].map((txt, i) => (
                                            <li key={i} className="flex items-start gap-2.5">
                                                <span className="text-[#006866] font-black mt-0.5">✓</span>
                                                <span className="break-keep">{txt}</span>
                                            </li>
                                        ))}
                                    </ul>

                                    <p className="text-[#53666a] text-xs mt-4">※ 실제 진료비·검진비·백신비 등 의료 실비는 본인 부담입니다.</p>

                                    <details className="mt-5 border-t border-[#d9e1df] pt-4 group">
                                        <summary className="flex items-center justify-between font-bold text-sm sm:text-[15px] text-[#172d35] cursor-pointer list-none">
                                            <span>누가, 언제부터 이용할 수 있나요?</span>
                                            <span className="text-[#006866] group-open:rotate-180 transition-transform">▾</span>
                                        </summary>
                                        <div className="pt-3 text-sm text-[#394e55] leading-relaxed space-y-2">
                                            <p>본인과 지정 직계가족 1명(부모님·할머니·할아버지)이 대상입니다. 처음 이용할 때 지정하며 이후 변경할 수 없습니다. 6회 정상 납부 후 다음 달 25일 이내 개시되며, 정상 납입 유지 시 개시일부터 24개월간 제공됩니다.</p>
                                            <p className="text-xs text-[#53666a]">전용 헬스콜센터는 2027년 2월 중 개설 예정입니다.</p>
                                            <button
                                                type="button"
                                                onClick={() => jumpToConsult("가족 건강지원")}
                                                className="font-bold text-[#006866] underline underline-offset-4 cursor-pointer"
                                            >
                                                부모님·조부모님 지정 조건 상담 →
                                            </button>
                                        </div>
                                    </details>
                                </div>
                            </article>

                            {/* CARD 2: 소노호텔앤리조트 */}
                            <article id="stay" className="scroll-mt-24 bg-white border border-[#e1e6e1] rounded-[19px] overflow-hidden shadow-xs">
                                <div className="aspect-[2.15/1] bg-[#dce5dc] overflow-hidden">
                                    <img
                                        src="/images/happy450-mili/leave.webp"
                                        alt="휴가 중인 손자와 조부모가 바닷가를 걷는 모습"
                                        className="w-full h-full object-cover object-[50%_47%]"
                                    />
                                </div>
                                <div className="p-6 sm:p-8">
                                    <p className="flex items-center gap-2 font-bold text-[#225d79] text-sm mb-3">
                                        <span>☀</span> 소노호텔앤리조트 · 1구좌부터 연 10박
                                    </p>
                                    <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172d35] mb-3 leading-snug">
                                        이번 휴가, 바닷가에서
                                        <br />
                                        하루 묵고 올까요?
                                    </h3>
                                    <p className="text-[#394e55] text-sm sm:text-base leading-relaxed">
                                        평일 휴가에 가족과 함께 묵을 객실을 알아보세요. 상조 <strong>1구좌만 가입해도</strong> 전국 16개 소노호텔앤리조트 비수기 객실을 <strong>연 10박까지 무기명 회원가 수준</strong>(정가 대비 최대 70%↓)으로 이용할 수 있어요.
                                    </p>

                                    <div className="border-t border-[#d9e1df] pt-3 mt-5 space-y-1.5 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-[#53666a]">일–목요일 (비수기 주중)</span>
                                            <b className="text-[#172d35]">무기명 회원가 + 1만 원</b>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#53666a]">금요일 (비수기)</span>
                                            <b className="text-[#172d35]">무기명 회원가 + 2만 원</b>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#53666a]">오션월드 · 비발디 스키 · 골프 · 사우나</span>
                                            <b className="text-[#006866]">10~50% 동반 우대 할인</b>
                                        </div>
                                    </div>

                                    <details className="mt-5 border-t border-[#d9e1df] pt-4 group">
                                        <summary className="flex items-center justify-between font-bold text-sm sm:text-[15px] text-[#172d35] cursor-pointer list-none">
                                            <span>예약 가능한 날짜와 이용 조건</span>
                                            <span className="text-[#006866] group-open:rotate-180 transition-transform">▾</span>
                                        </summary>
                                        <div className="pt-3 text-sm text-[#394e55] leading-relaxed space-y-2">
                                            <p>비수기 잔여 객실 기준(투숙 90일 전부터 예약)이며 여름·겨울 성수기, 토요일, 연휴, 공휴일 전날은 제외됩니다. 회원 본인이 모바일 회원카드와 신분증을 지참해 투숙해야 하며 양도는 불가합니다.</p>
                                            <p>오션월드(최대 30~35%), 비발디파크 스키(최대 30%), 소노펠리체CC 그린피(10%), 사우나(10~35%), 삼양라운드힐(동반 3인 2,000원↓), 쥬비스(10% 추가관리)까지 함께 제공됩니다.</p>
                                            <button
                                                type="button"
                                                onClick={() => jumpToConsult("휴가 숙박")}
                                                className="font-bold text-[#006866] underline underline-offset-4 cursor-pointer"
                                            >
                                                휴가 숙박 조건 상담 →
                                            </button>
                                        </div>
                                    </details>
                                </div>
                            </article>
                        </div>
                    </div>
                </section>

                {/* ================= 04. DEEP TEAL PLAN & WEALTH-TECH SIMULATOR ================= */}
                <section id="plans" className="scroll-mt-16 py-16 sm:py-24 bg-[#113c40] text-white">
                    <div className="max-w-[1140px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-[0.88fr_1.12fr] gap-10 lg:gap-20 items-start">
                        <header className="lg:pt-3">
                            <p className="text-sm font-bold text-[#e3ed9e] mb-2">구좌별 중대질환 지원 &amp; 환급 계산</p>
                            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.22] break-keep">
                                입원할 때부터
                                <br />
                                집으로 돌아온 뒤까지
                            </h2>
                            <p className="text-[#e0eeee] text-sm sm:text-base leading-relaxed mt-4 break-keep">
                                구좌 수와 제휴카드 할인 여부를 선택해 매월 실부담금, GC헬스케어 중대질환 지원 범위, 그리고 <strong>만기 시 정상가 기준 100% 환급금</strong>을 직접 확인하세요.
                            </p>

                            <div className="mt-6 bg-white/10 border border-white/15 rounded-[14px] p-4 sm:p-5 space-y-2 text-xs sm:text-sm text-[#e0eeee]">
                                <p className="font-bold text-[#e3ed9e]">💡 왜 할인받아도 손해가 없을까요?</p>
                                <p className="leading-relaxed break-keep">
                                    제휴카드(전월 30만 원 실적)로 <strong>월 12,000원 할인받아 6,000원만 내더라도</strong>, 만기 미이용 환급 시에는 정상가(18,000원 × 250회 = <strong>450만 원</strong>) 기준으로 100% 전액 돌려받습니다. 중간에 헬스케어나 소노리조트를 이용해도 환급금은 깎이지 않습니다!
                                </p>
                            </div>
                        </header>

                        {/* White Rounded Plan Panel */}
                        <div className="bg-white text-[#172d35] rounded-[19px] p-6 sm:p-8 shadow-2xl">
                            {/* 구좌 선택 탭 */}
                            <div className="flex rounded-[11px] bg-[#edf1ed] p-1 gap-1" role="group" aria-label="구좌 수 선택">
                                {([1, 2, 3] as const).map((u) => (
                                    <button
                                        key={u}
                                        type="button"
                                        onClick={() => setPlanUnit(u)}
                                        className={`flex-1 rounded-[8px] font-bold min-h-[42px] text-sm sm:text-[15px] transition-all cursor-pointer ${
                                            planUnit === u ? "bg-[#113c40] text-white shadow-xs" : "text-[#394e55] hover:text-[#172d35]"
                                        }`}
                                    >
                                        {u}구좌 {u === 2 ? "★" : ""}
                                    </button>
                                ))}
                            </div>

                            {/* 제휴카드 할인 토글 */}
                            <div className="grid grid-cols-3 gap-1.5 mt-3">
                                {[
                                    { val: 0 as const, label: "카드 미이용", sub: "정상가 납입" },
                                    { val: 12000 as const, label: "30만 원 실적", sub: "월 12,000원↓" },
                                    { val: 19000 as const, label: "최대 할인", sub: "월 19,000원↓" },
                                ].map((c) => (
                                    <button
                                        key={c.val}
                                        type="button"
                                        onClick={() => setCardDisc(c.val)}
                                        className={`rounded-[9px] px-2 py-2 border text-center transition-all cursor-pointer ${
                                            cardDisc === c.val
                                                ? "bg-[#e9f1ec] border-[#006866] text-[#113c40] font-bold"
                                                : "bg-white border-[#d9e1df] text-[#53666a] hover:border-[#006866]/50"
                                        }`}
                                    >
                                        <div className="text-xs font-bold">{c.label}</div>
                                        <div className="text-[10px] opacity-85">{c.sub}</div>
                                    </button>
                                ))}
                            </div>

                            <div className="pt-5 pb-3">
                                <div className="flex items-baseline justify-between gap-2">
                                    <span className="font-bold text-sm sm:text-base">{planUnit}구좌 월 실부담금</span>
                                    <strong className="text-3xl sm:text-4xl font-bold tracking-tight text-[#113c40]">
                                        {netMonthly.toLocaleString()}
                                        <small className="text-base font-bold ml-0.5">원</small>
                                    </strong>
                                </div>
                                <p className="text-right text-xs text-[#53666a] mt-1">
                                    250회 누적 실부담 {paidTotal.toLocaleString()}원 · <strong className="text-[#006866]">만기 100% 환급 {refundTotal.toLocaleString()}원</strong>
                                </p>

                                {netGain > 0 && (
                                    <div className="mt-3 rounded-[10px] bg-[#e9f1ec] border border-[#006866]/25 px-3.5 py-2.5 text-center text-xs sm:text-sm font-bold text-[#113c40]">
                                        제휴카드 할인으로 낸 돈보다 <strong className="text-[#006866]">+{netGain.toLocaleString()}원 더 돌려받는</strong> 구조!
                                    </div>
                                )}

                                <dl className="mt-4 divide-y divide-[#e7edeb] border-t border-[#e7edeb]">
                                    {gcRows.map((r, i) => (
                                        <div key={i} className="flex justify-between items-baseline gap-4 py-2.5 text-sm sm:text-[15px]">
                                            <dt className="text-[#172d35]">{r.name}</dt>
                                            <dd className={r.na ? "text-[#647578] text-xs font-normal" : "font-bold text-[#006866] whitespace-nowrap"}>
                                                {r.val}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>

                            <details className="border-t border-[#d9e1df] pt-3 pb-1 group">
                                <summary className="flex items-center justify-between font-bold text-sm cursor-pointer list-none py-2">
                                    <span>서비스별 이용 요건 (간병·차량·신라스테이)</span>
                                    <span className="text-[#006866] group-open:rotate-180 transition-transform">▾</span>
                                </summary>
                                <div className="pb-3 text-xs sm:text-sm text-[#394e55] leading-relaxed space-y-1.5">
                                    <p>전문 간병은 해당 중대질환 수술 입원 시 연속 3일 이상 신청합니다. 차량은 서울 소재 종합병원 수술 입·퇴원 시, 가사·정리수납은 해당 수술 후 3개월 이내 신청 시 지원합니다.</p>
                                    <p>3구좌 케어스테이는 비수도권 거주자가 서울 소재 상급종합병원에서 수술받는 경우 등 세부 요건에 따라 신라스테이·이비스 제휴 지점 1박을 지원합니다.</p>
                                </div>
                            </details>

                            <button
                                type="button"
                                onClick={() => openDrawer(String(planUnit) as Happy450MiliUnit)}
                                className="mt-4 w-full bg-[#113c40] hover:bg-[#20575a] text-white font-bold py-3.5 rounded-[10px] text-sm sm:text-base transition-colors cursor-pointer"
                            >
                                {planUnit}구좌 조건으로 맞춤 상담 신청하기 →
                            </button>
                        </div>
                    </div>
                </section>

                {/* ================= 05. LIFE SERVICES: 8 HYBRID + FUNERAL SPEC ================= */}
                <section id="life-services" className="scroll-mt-16 py-16 sm:py-24 bg-[#f7f8f4] border-b border-[#d9e1df]">
                    <div className="max-w-[1140px] mx-auto px-5 sm:px-8">
                        <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
                            <div>
                                <p className="text-sm font-bold text-[#006866] mb-2">다양한 라이프서비스 전환 &amp; 상조 의전</p>
                                <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#172d35] leading-[1.22] break-keep">
                                    장례부터 크루즈·웨딩·리빙까지
                                    <br />
                                    구좌별로 알차게 전환하세요
                                </h2>
                            </div>
                            <p className="text-xs sm:text-sm text-[#53666a] font-medium max-w-sm break-keep">
                                여러 구좌를 가입해 두면 1구좌는 가족 상조로, 나머지 구좌는 크루즈·웨딩·여행·가구로 자유롭게 전환할 수 있습니다.
                            </p>
                        </header>

                        {/* 8대 하이브리드 전환 서비스 */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
                            {HYBRID_CARDS.map((item) => (
                                <div
                                    key={item.key}
                                    onClick={() => setSelectedHybrid(item.key)}
                                    className="bg-white border border-[#e1e6e1] rounded-[16px] overflow-hidden hover:border-[#006866] hover:shadow-md transition-all cursor-pointer flex flex-col group"
                                >
                                    <div className="aspect-[16/10] bg-[#dce5dc] relative overflow-hidden">
                                        <img src={item.img} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                        <span className="absolute bottom-2.5 right-2.5 bg-[#113c40]/90 text-[#e3ed9e] text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                                            {item.key}
                                        </span>
                                    </div>
                                    <div className="p-4 sm:p-5 flex flex-col flex-grow justify-between">
                                        <div>
                                            <h3 className="font-bold text-base sm:text-lg text-[#172d35] mb-1 group-hover:text-[#006866]">{item.title}</h3>
                                            <p className="text-[11px] font-bold text-[#006866] mb-1.5">{item.subtitle}</p>
                                            <p className="text-xs text-[#394e55] leading-relaxed mb-3 break-keep">{item.desc}</p>
                                        </div>
                                        <span className="text-xs font-bold text-[#113c40] border-t border-[#e9efed] pt-2.5 flex items-center justify-between">
                                            <span>제공 상품 보기</span>
                                            <span>→</span>
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* 소노아임레디몰 & 레디캐시 + 24시간 장례 의전 상세 */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* 상조 의전 핵심 & 6대 구성 */}
                            <div className="bg-white border border-[#e1e6e1] rounded-[19px] p-6 sm:p-8">
                                <p className="text-sm font-bold text-[#006866] mb-1">24시간 긴급의전 (1588-2227)</p>
                                <h3 className="text-2xl font-bold text-[#172d35] mb-2">물가상승 0원 · 정직한 상조 의전</h3>
                                <p className="text-sm text-[#394e55] leading-relaxed mb-5 break-keep">
                                    20년이 지나도 추가 비용 없이 약관 의전서비스 일체를 제공하며, 접수 시 국가공인 장례지도사가 2시간 이내 출동합니다. (도서·산간 제외)
                                </p>
                                <div className="space-y-2.5 text-xs sm:text-sm border-t border-[#d9e1df] pt-4">
                                    {[
                                        ["인력 지원", "국가공인 장례지도사 1명 + 전문 의전도우미 5명"],
                                        ["차량 지원", "관내 이송차량 무료 + 유족버스/리무진 왕복 300km (택1)"],
                                        ["고인·입관용품", "오동나무 관(45mm/18mm·유골함), 대마 100% 수의, 도포·원삼 일체"],
                                        ["의전·빈소용품", "현대식 상복 각 5벌, 국화 30송이·꽃바구니 2개, 향·양초·부의록"],
                                    ].map(([k, v], idx) => (
                                        <div key={idx} className="flex justify-between items-start gap-3 border-b border-[#f0f4f2] last:border-none pb-2 last:pb-0">
                                            <span className="font-bold text-[#113c40] shrink-0">{k}</span>
                                            <span className="text-right text-[#394e55] break-keep">{v}</span>
                                        </div>
                                    ))}
                                </div>
                                <p className="text-[11px] text-[#53666a] mt-3">※ 제단 꽃장식, 장례식장 임대료·접객 음식료, 도로 통행료·주차비는 별도입니다.</p>
                            </div>

                            {/* 소노아임레디몰 & 레디캐시 + 제휴카드 요약 */}
                            <div className="flex flex-col gap-6">
                                <div className="bg-white border border-[#e1e6e1] rounded-[19px] p-6 sm:p-8 flex-grow">
                                    <p className="text-sm font-bold text-[#006866] mb-1">전용 쇼핑몰 &amp; 레디캐시</p>
                                    <h3 className="text-2xl font-bold text-[#172d35] mb-2">해약환급금의 80%를 현금처럼</h3>
                                    <p className="text-sm text-[#394e55] leading-relaxed mb-4 break-keep">
                                        소노아임레디몰에서 해약환급금 한도 내 <strong>1원 = 1캐시</strong>로 특가 쇼핑, 리조트 숙박, 제주 렌터카, 여행 결제에 바로 사용할 수 있습니다.
                                    </p>
                                    <a
                                        href="https://www.imreadymall.com/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#006866] underline underline-offset-4"
                                    >
                                        소노아임레디몰 둘러보기 →
                                    </a>
                                </div>

                                <div className="bg-[#e9f1ec] border border-[#006866]/20 rounded-[19px] p-6 sm:p-8">
                                    <p className="text-sm font-bold text-[#113c40] mb-1">제휴카드 안내 (선택)</p>
                                    <h3 className="text-xl font-bold text-[#172d35] mb-2">전월 30만 원 사용 시 월 12,000원 할인</h3>
                                    <p className="text-xs sm:text-sm text-[#394e55] leading-relaxed mb-3 break-keep">
                                        <strong>소노아임레디 플러스 하나카드</strong>(월 12,000~19,000원↓) 또는 <strong>KB국민카드</strong>(월 12,000~17,000원↓) 자동납부 시 1구좌 월 6,000원으로 이용 가능합니다.
                                    </p>
                                    <div className="flex flex-wrap gap-3 text-xs font-bold">
                                        <a href="https://m.hanacard.co.kr/MPACMM101M.web?CD_PD_SEQ=13910" target="_blank" rel="noopener noreferrer" className="text-[#006866] underline underline-offset-4">
                                            하나카드 조건 보기 →
                                        </a>
                                        <a href="https://card.kbcard.com/CRD/DVIEW/HCAMCXPRICAC0076?cooperationcode=04342&mainCC=a&solicitorcode=7030201000" target="_blank" rel="noopener noreferrer" className="text-[#006866] underline underline-offset-4">
                                            KB국민카드 조건 보기 →
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ================= 06. DECISIONS / FAQ (hoon 2-column layout) ================= */}
                <section id="fees" className="scroll-mt-16 py-16 sm:py-24 bg-white">
                    <div className="max-w-[1140px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-[0.88fr_1.12fr] gap-10 lg:gap-20 items-start">
                        <header>
                            <p className="text-sm font-bold text-[#006866] mb-2">가입 전에 확인하세요</p>
                            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#172d35] leading-[1.22]">
                                가족과 함께 볼
                                <br className="sm:hidden" /> 납입·이용 조건
                            </h2>
                        </header>

                        <div className="border-t-2 border-[#172d35]">
                            {[
                                {
                                    q: "매달 얼마를, 얼마나 오래 내나요?",
                                    a: "1구좌 월 18,000원씩 250회(총 450만 원)입니다. 제휴카드는 선택 사항이며, 플러스 하나카드·KB국민카드 자동납부 및 전월 실적 30만 원 이상이면 12,000원 청구할인으로 해당 월 부담은 6,000원입니다.",
                                },
                                {
                                    q: "가족에게 큰일(장례)이 생기면 어떻게 하나요?",
                                    a: "24시간 긴급 장례 접수(1588-2227) 후 국가공인 장례지도사가 2시간 이내 출동하여 절차를 안내합니다. 계약에 따른 인력·의전용품·차량을 제공하며 추가 품목이나 차량 거리 초과 등에는 별도 비용이 발생할 수 있습니다.",
                                },
                                {
                                    q: "구좌를 크루즈나 웨딩에 쓸 수 있나요?",
                                    a: "네! 여러 구좌에 가입하면 한 구좌는 장례를 위해 유지하고 다른 구좌는 크루즈·웨딩·여행·가구 등으로 전환할 수 있습니다. 전환 시점의 대상 서비스와 가격에 따라 잔여 부금과 상품 차액을 납부할 수 있습니다.",
                                },
                                {
                                    q: "숙박 우대나 헬스케어를 이용해도 100% 환급받나요?",
                                    a: "건강지원이나 객실 우대를 이용해도 해당 구좌로 장례·전환 서비스를 이용하지 않고 250회 완납 후 다음 달 해약하면, 1구좌 약정 납입금 450만 원을 100% 환급합니다. 제휴카드 청구할인 전 정상 납입금이 기준입니다.",
                                },
                                {
                                    q: "부대 일과 시간엔 전화를 못 받는데 상담은 어떻게 하나요?",
                                    a: "아래 상담 신청에서 '평일 일과 후 (18~21시)', '주말·공휴일', 또는 '가족 공유' 기능을 이용해 편하신 시간에 맞춰 안내받으실 수 있습니다.",
                                },
                            ].map((item, idx) => (
                                <details key={idx} className="border-b border-[#d9e1df] group">
                                    <summary className="flex items-center justify-between gap-4 py-5 font-bold text-base sm:text-[17px] text-[#172d35] cursor-pointer list-none">
                                        <span>{item.q}</span>
                                        <span className="text-[#006866] text-xl font-normal group-open:rotate-45 transition-transform">+</span>
                                    </summary>
                                    <div className="pb-5 text-sm sm:text-[15px] text-[#394e55] leading-relaxed break-keep">
                                        {item.a}
                                    </div>
                                </details>
                            ))}
                        </div>
                    </div>
                </section>

                {/* 중요정보 고지사항 */}
                <ImportantNotice />

                {/* ================= 07. SOFT MINT CONSULTATION SECTION (hoon style + real API) ================= */}
                <section id="consult" className="scroll-mt-16 py-16 sm:py-24 bg-[#e9f1ec]">
                    <div className="max-w-[1140px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-[0.88fr_1.12fr] gap-10 lg:gap-20 items-start">
                        <header>
                            <p className="text-sm font-bold text-[#006866] mb-2">더 해피 450 ONE (밀리) 상담</p>
                            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#172d35] leading-[1.22]">
                                통화 가능한 시간에
                                <br />
                                이야기 나눠요.
                            </h2>
                            <p className="text-[#394e55] text-sm sm:text-base leading-relaxed mt-4 mb-5 break-keep">
                                가족 건강지원(GC케어)부터 휴가 숙박, 제휴카드 할인까지
                                <br className="hidden sm:inline" />
                                궁금한 내용과 희망 통화 시간을 선택하세요.
                            </p>
                            <button
                                type="button"
                                onClick={() => setIsShareModalOpen(true)}
                                className="inline-flex items-center gap-2 font-bold text-[#113c40] text-sm sm:text-[15px] hover:text-[#006866] py-2 cursor-pointer"
                            >
                                <span>🔗 가족에게 상품 안내 보내기</span>
                            </button>
                        </header>

                        <div className="bg-white rounded-[19px] p-6 sm:p-8 shadow-sm">
                            {inlineDoneNo ? (
                                <div className="text-center py-6 space-y-4">
                                    <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#e3ed9e] text-[#113c40] text-2xl font-black">
                                        ✓
                                    </div>
                                    <h3 className="text-2xl font-bold text-[#172d35]">상담 신청이 접수되었습니다</h3>
                                    <p className="text-sm text-[#394e55]">
                                        선택하신 시간({inlineCallTime})에 맞춰 전문 상담원이 안내드리겠습니다.
                                    </p>
                                    <div className="bg-[#f0f5f3] rounded-[10px] p-4 text-sm space-y-1.5 text-left">
                                        <div className="flex justify-between"><span className="text-[#53666a]">접수번호</span><b>{inlineDoneNo}</b></div>
                                        <div className="flex justify-between"><span className="text-[#53666a]">관심 항목</span><b>{inlineTopic}</b></div>
                                        <div className="flex justify-between"><span className="text-[#53666a]">희망 구좌</span><b>{inlineUnit === "consult" ? "상담 후 결정" : `${inlineUnit}구좌`}</b></div>
                                        <div className="flex justify-between"><span className="text-[#53666a]">희망 시간</span><b>{inlineCallTime}</b></div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setInlineDoneNo(null);
                                            setInlineName("");
                                            setInlinePhone("");
                                        }}
                                        className="w-full bg-[#113c40] text-white font-bold py-3.5 rounded-[10px] cursor-pointer"
                                    >
                                        다시 살펴보기
                                    </button>
                                </div>
                            ) : (
                                <form onSubmit={handleInlineSubmit} className="space-y-4">
                                    <div>
                                        <span className="block font-bold text-sm sm:text-[15px] mb-2">궁금한 내용 <small className="text-[#53666a] font-normal">선택</small></span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {["가족 건강지원", "휴가 숙박", "월 납입·환급", "크루즈·웨딩 전환"].map((topic) => (
                                                <button
                                                    key={topic}
                                                    type="button"
                                                    onClick={() => setInlineTopic(topic)}
                                                    className={`px-3.5 py-1.5 rounded-full border text-xs sm:text-sm transition-all cursor-pointer ${
                                                        inlineTopic === topic
                                                            ? "bg-[#e8f2ec] border-[#4a7b69] text-[#244e42] font-bold"
                                                            : "bg-white border-[#d9e1df] text-[#394e55]"
                                                    }`}
                                                >
                                                    {topic}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <span className="block font-bold text-sm sm:text-[15px] mb-2">희망 구좌</span>
                                        <div className="grid grid-cols-4 gap-1.5">
                                            {(["1", "2", "3", "consult"] as const).map((u) => (
                                                <button
                                                    key={u}
                                                    type="button"
                                                    onClick={() => setInlineUnit(u)}
                                                    className={`py-2 px-1 rounded-[9px] border text-xs font-bold transition-all cursor-pointer ${
                                                        inlineUnit === u
                                                            ? "bg-[#113c40] border-[#113c40] text-white"
                                                            : "bg-white border-[#d9e1df] text-[#394e55]"
                                                    }`}
                                                >
                                                    {u === "consult" ? "상담결정" : `${u}구좌`}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <label className="block text-sm font-bold">
                                            이름
                                            <input
                                                type="text"
                                                required
                                                value={inlineName}
                                                onChange={(e) => setInlineName(e.target.value)}
                                                placeholder="예) 김소노"
                                                className="mt-1.5 w-full border border-[#c7d3cf] rounded-[8px] px-3 py-2.5 text-base font-normal bg-white"
                                            />
                                        </label>
                                        <label className="block text-sm font-bold">
                                            휴대폰 번호
                                            <input
                                                type="tel"
                                                inputMode="tel"
                                                required
                                                value={inlinePhone}
                                                onChange={(e) => setInlinePhone(formatPhoneInput(e.target.value))}
                                                placeholder="010-0000-0000"
                                                className="mt-1.5 w-full border border-[#c7d3cf] rounded-[8px] px-3 py-2.5 text-base font-normal bg-white"
                                            />
                                        </label>
                                    </div>

                                    <label className="block text-sm font-bold">
                                        희망 통화 시간 <small className="text-[#53666a] font-normal">부대 일과 배려</small>
                                        <select
                                            value={inlineCallTime}
                                            onChange={(e) => setInlineCallTime(e.target.value)}
                                            className="mt-1.5 w-full border border-[#c7d3cf] rounded-[8px] px-3 py-2.5 text-base font-normal bg-white"
                                        >
                                            <option value="평일 일과 후 (18~21시)">평일 일과 후 (18~21시)</option>
                                            <option value="주말·공휴일">주말·공휴일</option>
                                            <option value="문자·카톡 먼저 안내">문자·카톡 먼저 안내</option>
                                            <option value="언제든 통화 가능">언제든 통화 가능</option>
                                        </select>
                                    </label>
                                    <p className="text-xs text-[#53666a]">저녁에만 통화가 가능하다면 가족과 먼저 안내를 공유해 보세요.</p>

                                    <div className="border-t border-[#d9e1df] pt-3">
                                        <label className="flex items-center gap-2 text-xs sm:text-sm cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={inlineConsent}
                                                onChange={(e) => setInlineConsent(e.target.checked)}
                                                className="w-4 h-4 accent-[#113c40]"
                                            />
                                            <span>상담용 개인정보 수집·이용 동의 <small className="text-[#53666a]">(필수)</small></span>
                                        </label>
                                    </div>

                                    {inlineError && (
                                        <p className="text-xs font-bold text-red-600" role="alert">{inlineError}</p>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={inlineSubmitting}
                                        className="w-full bg-[#113c40] hover:bg-[#20575a] text-white font-bold py-3.5 rounded-[10px] text-base transition-colors cursor-pointer"
                                    >
                                        {inlineSubmitting ? "접수 중..." : "무료 상담 신청 완료하기 →"}
                                    </button>
                                </form>
                            )}
                        </div>
                    </div>
                </section>
            </main>

            {/* 하이브리드 전환 서비스 상세 모달 */}
            {selectedHybrid && (() => {
                const detail = hybridDetails[selectedHybrid];
                if (!detail) return null;
                const filteredItems = hybridItems.filter((it) => {
                    if (hybridStatusFilter === "전체") return true;
                    const isClosed = it.status === "접수마감" || it.status === "마감" || (it.status && it.status.includes("마감"));
                    return hybridStatusFilter === "접수마감" ? isClosed : !isClosed;
                });
                return (
                    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-2 sm:p-6">
                        <div className="absolute inset-0 bg-[#0a1d22]/75 backdrop-blur-sm" />
                        <div className="relative bg-white w-full max-w-5xl rounded-[19px] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col text-[#172d35]">
                            <div className="bg-[#113c40] text-white px-5 py-4 flex justify-between items-center shrink-0">
                                <div>
                                    <span className="text-[#e3ed9e] text-[11px] font-bold uppercase tracking-wider">{selectedHybrid} 전환 서비스</span>
                                    <h3 className="text-lg sm:text-xl font-bold">{detail.title}</h3>
                                </div>
                                <button type="button" onClick={() => setSelectedHybrid(null)} className="p-1.5 text-white/80 hover:text-white cursor-pointer" aria-label="닫기">
                                    ✕
                                </button>
                            </div>
                            <div className="p-5 sm:p-8 overflow-y-auto flex-grow space-y-6">
                                <div className="bg-[#f7f8f4] border border-[#d9e1df] rounded-[12px] p-4 sm:p-5 space-y-2 text-xs sm:text-sm">
                                    <p className="font-bold text-[#394e55]">{detail.desc}</p>
                                    <div className="flex flex-wrap gap-2 pt-2">
                                        {detail.highlights.map((h, hi) => (
                                            <span key={hi} className="bg-[#e9f1ec] text-[#006866] px-2.5 py-1 rounded-full text-xs font-bold">✓ {h}</span>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex items-center justify-between border-b border-[#d9e1df] pb-3">
                                    <span className="font-bold text-base">제공 가능 상품 ({filteredItems.length})</span>
                                    <div className="flex gap-1.5">
                                        {(["전체", "접수중", "접수마감"] as const).map((st) => (
                                            <button
                                                key={st}
                                                type="button"
                                                onClick={() => setHybridStatusFilter(st)}
                                                className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                                                    hybridStatusFilter === st
                                                        ? "bg-[#113c40] text-white border-[#113c40]"
                                                        : "bg-white text-[#53666a] border-[#d9e1df]"
                                                }`}
                                            >
                                                {st}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {isLoadingItems && filteredItems.length === 0 ? (
                                    <div className="py-12 text-center text-[#53666a] text-sm font-bold">상품 정보를 불러오는 중...</div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {filteredItems.map((subItem, si) => (
                                            <a
                                                key={si}
                                                href={subItem.link || "#"}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="border border-[#d9e1df] rounded-[12px] overflow-hidden hover:border-[#006866] transition-all flex flex-col bg-white"
                                            >
                                                <div className="aspect-[16/10] bg-[#f7f8f4] overflow-hidden">
                                                    <img
                                                        src={subItem.img || detail.img}
                                                        alt={subItem.name}
                                                        onError={(e) => {
                                                            const t = e.currentTarget;
                                                            if (t.src !== detail.img) t.src = detail.img;
                                                        }}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>
                                                <div className="p-4 flex flex-col flex-grow justify-between">
                                                    <div>
                                                        <h5 className="font-bold text-sm text-[#172d35] mb-1 line-clamp-1">{subItem.name}</h5>
                                                        <p className="text-xs text-[#53666a] line-clamp-2 mb-3">{subItem.desc}</p>
                                                    </div>
                                                    <div className="flex justify-between items-baseline border-t border-[#e9efed] pt-2">
                                                        <span className="text-[#006866] font-bold text-sm">{subItem.price}</span>
                                                        <span className="text-[11px] text-[#53666a] font-bold">{subItem.status || "접수중"}</span>
                                                    </div>
                                                </div>
                                            </a>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="bg-[#f7f8f4] border-t border-[#d9e1df] px-5 py-3 flex justify-end gap-3 shrink-0">
                                <button type="button" onClick={() => setSelectedHybrid(null)} className="px-5 py-2.5 rounded-[10px] border border-[#d9e1df] bg-white text-xs sm:text-sm font-bold cursor-pointer">
                                    닫기
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedHybrid(null);
                                        openDrawer("2");
                                    }}
                                    className="px-6 py-2.5 rounded-[10px] bg-[#113c40] text-white text-xs sm:text-sm font-bold cursor-pointer"
                                >
                                    이 서비스로 상담 신청하기 →
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* 가족 공유 모달 (hoon style) */}
            {isShareModalOpen && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-[#0a1d22]/55 backdrop-blur-xs" />
                    <div className="relative bg-white w-full max-w-md rounded-[18px] p-6 shadow-2xl text-[#172d35]">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-xl font-bold">가족에게 보내기</h2>
                            <button type="button" onClick={() => setIsShareModalOpen(false)} className="text-[#53666a] hover:text-[#172d35] cursor-pointer">✕</button>
                        </div>
                        <p className="text-sm text-[#394e55]">가족과 상의할 수 있도록 핵심 요약과 상품 링크를 복사해 보내세요.</p>
                        <textarea
                            readOnly
                            rows={5}
                            value={`우리 가족이 함께 살펴볼 소노아임레디 더 해피 450 ONE(밀리)이에요. GC케어 무료 건강상담·병원예약·간병과 소노 리조트 연 10박 우대가 있고, 1구좌 월 18,000원(제휴카드 시 월 6,000원) × 250회, 안 쓰면 만기 시 450만 원 100% 환급돼요!\n${typeof window !== "undefined" ? window.location.href : "https://sono-partners.com/products/happy450-mili"}`}
                            className="mt-3 w-full border border-[#d9e1df] rounded-[8px] p-3 text-sm bg-[#f5f7f4] text-[#172d35]"
                        />
                        <button
                            type="button"
                            onClick={handleCopyShare}
                            className="mt-3 w-full bg-[#113c40] hover:bg-[#20575a] text-white font-bold py-3 rounded-[10px] cursor-pointer"
                        >
                            {shareCopied ? "✓ 요약과 링크가 복사되었어요!" : "요약과 링크 복사"}
                        </button>
                    </div>
                </div>
            )}

            <LandingGiftBottom
                state={giftState}
                onApplyWithGift={(gift) => {
                    giftState.setSelectedGiftId(gift._id);
                    openDrawer("2");
                }}
            />

            <LandingGiftOverlays
                state={giftState}
                onApplyWithGift={(gift) => {
                    giftState.setSelectedGiftId(gift._id);
                    openDrawer("2");
                }}
            />

            <Footer partnerMode={partnerMode} productType="happy450" />

            {/* 하단 고정 플로팅 도크 (hoon style) */}
            <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#d9e2de] px-4 py-2.5 flex items-center justify-center gap-3">
                <button
                    type="button"
                    onClick={() => setIsShareModalOpen(true)}
                    className="flex flex-col items-center justify-center min-w-[60px] text-[#172d35] hover:text-[#006866] cursor-pointer"
                >
                    <span className="text-base leading-none">🔗</span>
                    <span className="text-[11px] font-bold mt-0.5">가족 공유</span>
                </button>
                <button
                    type="button"
                    onClick={() => openDrawer("2")}
                    className="flex-1 max-w-md bg-[#113c40] hover:bg-[#20575a] text-white font-bold py-3 px-5 rounded-[10px] text-sm sm:text-base transition-colors cursor-pointer"
                >
                    {floatingCtaText
                        ? floatingCtaText
                        : giftState.gifts.length > 0
                        ? "사은품 받고 통화 가능한 시간에 상담받기"
                        : "통화 가능한 시간에 상담받기 →"}
                </button>
            </div>

            <Happy450MiliConsultDrawer
                isOpen={isConsultDrawerOpen}
                onClose={() => setIsConsultDrawerOpen(false)}
                initialUnit={drawerUnit}
                partnerId={partnerMode ? partnerId : ""}
                partnerUrl={partnerMode ? partnerUrl : ""}
                partnerName={partnerMode ? partnerName : ""}
                partnerPhone={partnerMode ? partnerPhone : ""}
                gifts={giftState.gifts}
                selectedGiftId={giftState.selectedGiftId}
                onSelectGiftId={giftState.setSelectedGiftId}
            />
        </div>
    );
}
