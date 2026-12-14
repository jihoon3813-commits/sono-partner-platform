"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import Link from "next/link";
import { useState, useEffect } from "react";
import InquiryModal from "@/components/InquiryModal";
import { Footer } from "@/components/layout";
import { hybridDetails } from "./Happy450Content";
import {
    LandingGiftBottom,
    LandingGiftOverlays,
    LandingGiftTop,
    useLandingGiftEvent,
} from "./LandingGiftWidgets";
import { formatPhoneNumber, getRawPhoneNumber } from "@/lib/phoneUtils";

interface Happy450PassContentProps {
    landingKey?: string;
    partnerMode?: boolean;
    partnerUrl?: string;
    partnerName?: string;
    partnerId?: string;
    partnerPhone?: string;
    pointInfo?: string;
    isPremiumMallMode?: boolean;
}

export default function Happy450PassContent({
    landingKey = "happy450-pass",
    partnerMode = false,
    partnerUrl = "",
    partnerName = "",
    partnerId = "",
    partnerPhone = "",
    pointInfo = "",
    isPremiumMallMode = false,
}: Happy450PassContentProps) {
    const isNewLanding = landingKey === "happy450-new";
    const [isModalOpen, setIsModalOpen] = useState(false);
    const giftState = useLandingGiftEvent(landingKey);
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

    const partnerByCustomUrl = useQuery(
        api.partners.getPartnerByCustomUrl,
        partnerUrl ? { customUrl: partnerUrl } : ("skip" as any)
    );
    const partnerByPid = useQuery(
        api.partners.getPartnerById,
        partnerId ? { partnerId: partnerId } : ("skip" as any)
    );
    const resolvedPartner = partnerByCustomUrl || partnerByPid;
    const effectivePhone =
        partnerPhone ||
        (resolvedPartner as any)?.inquiryPhone ||
        (resolvedPartner as any)?.managerPhone ||
        "";
    const formattedPhone = formatPhoneNumber(effectivePhone);
    const rawPhone = getRawPhoneNumber(effectivePhone);

    const [selectedHybrid, setSelectedHybrid] = useState<string | null>(null);
    const [hybridItems, setHybridItems] = useState<any[]>([]);
    const [isLoadingItems, setIsLoadingItems] = useState(false);
    const [hybridStatusFilter, setHybridStatusFilter] = useState<"전체" | "접수중" | "접수마감">("전체");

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
            .catch((err) => {
                console.error("Failed to load live hybrid products:", err);
            })
            .finally(() => {
                setIsLoadingItems(false);
            });

        return () => {
            document.body.style.overflow = "";
        };
    }, [selectedHybrid]);

    const hasPointBenefit = Boolean(
        pointInfo &&
            pointInfo.trim() !== "" &&
            !pointInfo.includes("없음") &&
            !pointInfo.includes("포인트") &&
            pointInfo !== "0P" &&
            pointInfo !== "0포인트"
    );

    const ctaText = isPremiumMallMode
        ? "프리미엄몰 접수 바로가기"
        : partnerMode
          ? "편하게 상담만 받아보기"
          : "제휴 파트너 신청하기";

    const scrollToSection = (id: string) => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: "smooth" });
    };

    return (
        <div
            className="min-h-screen bg-[#eef3fa] text-[#0f172a] pb-24 antialiased"
            style={{
                fontFamily:
                    '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif',
                wordBreak: "keep-all",
            }}
        >
            {/* 모바일 중심 모던/심플 컬럼 (PC에서는 조금 더 넓게 760px) */}
            <div className="max-w-[760px] mx-auto bg-[#f7fafe] shadow-[0_8px_40px_rgba(15,23,42,0.06)] border-x border-[#e2e8f0] overflow-x-hidden">
                <LandingGiftTop
                    state={giftState}
                    onApplyWithGift={(gift) => {
                        giftState.setSelectedGiftId(gift._id);
                        setIsModalOpen(true);
                    }}
                />

                {/* 1. 히어로 섹션 (밀리패스 전용 풀블리드 히어로) */}
                <section className="bg-white border-b border-[#e2e8f0]">
                    <div className="relative w-full overflow-hidden bg-[#0b1422]">
                        <img
                            src={
                                isNewLanding
                                    ? "https://res.cloudinary.com/lyjyvy54/image/upload/v1796713519/%EB%B0%94%EB%8B%B7%EA%B0%80%EC%97%90%EC%84%9C_%EC%A1%B0%EA%B0%9C%EB%A5%BC_%EA%B1%B4%EB%84%A4%EB%8A%94_%EC%82%BC%EB%8C%80_%EA%B0%80%EC%A1%B1_g42tcy.png"
                                    : "https://res.cloudinary.com/lyjyvy54/image/upload/v1796697359/%ED%9C%B4%EA%B0%80_%EB%82%98%EC%98%A8_%EC%86%90%EC%9E%90%EC%99%80_%ED%95%A0%EB%A8%B8%EB%8B%88%EC%9D%98_%ED%95%B4%EB%B3%80_%EC%82%B0%EC%B1%85_erwkgk.png"
                            }
                            alt="더 해피 450 ONE"
                            className="w-full h-auto min-h-[580px] sm:min-h-[680px] object-cover object-top block"
                        />

                        {/* 좌하단 텍스트 가독성을 위한 음영 그라데이션 */}
                        <div
                            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#07111e]/85 via-[#07111e]/40 to-transparent"
                            aria-hidden="true"
                        />
                        <div
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-[65%] bg-gradient-to-t from-[#07111e]/85 via-[#07111e]/40 to-transparent"
                            aria-hidden="true"
                        />

                        <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
                            {/* 상단: 밀리패스 인증 제휴 배지 */}
                            <div className="relative z-10 flex items-center justify-between gap-2">
                                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0b1422]/75 backdrop-blur-md border border-white/15 shadow-sm">
                                    <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="w-4.5 h-4.5 shrink-0"
                                        aria-hidden="true"
                                    >
                                        <path
                                            d="M8.5 2h7l-1.5 6h-4L8.5 2z"
                                            fill="#93c5fd"
                                            opacity="0.85"
                                        />
                                        <circle
                                            cx="12"
                                            cy="14"
                                            r="6.5"
                                            fill="#d4af37"
                                            stroke="#fef08a"
                                            strokeWidth="1.2"
                                        />
                                        <path
                                            d="M12 10.6l.95 1.93 2.13.31-1.54 1.5.36 2.12L12 15.45l-1.9 1.01.36-2.12-1.54-1.5 2.13-.31L12 10.6z"
                                            fill="#0b1930"
                                        />
                                    </svg>
                                    <span className="text-[12px] sm:text-[13px] font-extrabold tracking-tight text-white">
                                        {isNewLanding ? "소노아임레디 공식 제휴" : "밀리패스 인증 제휴"}
                                    </span>
                                    <span className="w-[1px] h-3 bg-white/30" aria-hidden="true" />
                                    <span className="text-[12px] sm:text-[13px] font-semibold tracking-tight text-white/85">
                                        소노아임레디 전용 혜택
                                    </span>
                                </div>
                            </div>

                            {/* 하단: 전용 배지, 메인 카피, 핵심 혜택 칩, CTA 버튼 */}
                            <div className="relative z-10 flex flex-col items-start">
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#f3c65f] to-[#d4a032] text-[#1a1405] text-[12px] sm:text-[13px] font-black shadow-md">
                                    <svg
                                        className="w-3.5 h-3.5 shrink-0"
                                        viewBox="0 0 24 24"
                                        fill="currentColor"
                                        aria-hidden="true"
                                    >
                                        <path d="M5 4h14v3a5 5 0 01-3.5 4.77A5.02 5.02 0 0113 14.9V18h3v2H8v-2h3v-3.1a5.02 5.02 0 01-2.5-3.13A5 5 0 015 7V4zm-2 1h1.5v3.5A2.5 2.5 0 012 6V5h1zm18 0h1v1a2.5 2.5 0 01-2.5 2.5V5H21z" />
                                    </svg>
                                    <span>{isNewLanding ? "프리미엄 라이프케어" : "밀리패스 전용"}</span>
                                </div>

                                <h1 className="mt-3 text-[28px] sm:text-[38px] font-black tracking-tight leading-[1.2] text-white drop-shadow-sm">
                                    혜택은 다 누리고
                                    <br />
                                    만기 시 납입금{" "}
                                    <span className="text-[#f5c451]">100% 환급!</span>
                                </h1>

                                <p className="mt-1.5 text-[11px] sm:text-[12px] font-medium text-white/75">
                                    ※ 만기 100% 환급은 만기 납입 후 익월 해약 또는 서비스 미이용 조건
                                </p>

                                <p className="mt-2.5 text-[13px] sm:text-[15px] font-medium leading-[1.55] text-white/85">
                                    소노호텔앤리조트 우대 혜택 + GC헬스케어, 다 쓰고도 그대로 돌려받는
                                    <br />
                                    {isNewLanding
                                        ? "프리미엄 안심 라이프케어 솔루션"
                                        : "밀리패스 회원 전용 안심 라이프케어 솔루션"}
                                </p>

                                <p className="mt-3 text-[13px] sm:text-[15px] font-extrabold text-[#f5c451] tracking-tight">
                                    소노아임레디 더 해피 450 ONE
                                </p>

                                {hasPointBenefit && (
                                    <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white/15 backdrop-blur-sm border border-white/20 text-xs font-bold text-[#f5c451]">
                                        <span>제휴 혜택:</span>
                                        <span className="text-white">{pointInfo}</span>
                                    </div>
                                )}

                                <div className="mt-3 flex flex-wrap gap-1.5 sm:gap-2">
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0f172a]/70 backdrop-blur-md border border-white/15 text-[11px] sm:text-[12px] font-bold text-white/95">
                                        <span className="text-[#f5c451] font-black">✓</span>
                                        리조트 회원가 우대
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0f172a]/70 backdrop-blur-md border border-white/15 text-[11px] sm:text-[12px] font-bold text-white/95">
                                        <span className="text-[#f5c451] font-black">✓</span>
                                        GC헬스케어 제휴
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0f172a]/70 backdrop-blur-md border border-white/15 text-[11px] sm:text-[12px] font-bold text-white/95">
                                        <span className="text-[#f5c451] font-black">✓</span>
                                        만기 100% 전액 환급
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(true)}
                                    className="mt-4 w-full py-3.5 sm:py-4 px-5 rounded-xl bg-[#0d1a2d]/90 hover:bg-[#132540] active:scale-[0.99] border border-[#d4af37]/75 text-[#f5c451] font-extrabold text-[14px] sm:text-[16px] flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.4)] transition-all cursor-pointer"
                                >
                                    <span>
                                        {isNewLanding
                                            ? "전용 혜택 확인하고 신청하기"
                                            : "밀리패스 전용 혜택 확인하고 신청하기"}
                                    </span>
                                    <span aria-hidden="true">→</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* 두 개의 혜택 요약 카드 */}
                    <div className="px-5 py-5">
                        <div className="grid grid-cols-1 gap-2.5">
                            <div
                                onClick={() => scrollToSection("affiliate-card")}
                                className="bg-[#f4f7fb] border border-[#dbe4f0] hover:border-[#93c5fd] rounded-xl p-4 cursor-pointer transition-colors"
                            >
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <div className="flex items-center gap-2">
                                        <span className="w-7 h-7 rounded-md bg-[#1d4ed8] text-white flex items-center justify-center shrink-0">
                                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                                <path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4z" />
                                                <path
                                                    fillRule="evenodd"
                                                    d="M18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z"
                                                    clipRule="evenodd"
                                                />
                                            </svg>
                                        </span>
                                        <h3 className="text-[#0f172a] text-[14px] font-black flex items-center gap-1.5">
                                            제휴카드 파격 할인
                                            <span className="bg-[#ef4444] text-white text-[9px] px-1.5 py-0.5 rounded font-bold">
                                                HOT
                                            </span>
                                        </h3>
                                    </div>
                                    <span className="text-[11px] font-bold text-[#2563eb] shrink-0">
                                        바로가기 ↓
                                    </span>
                                </div>
                                <p className="text-[#334155] text-xs font-medium leading-relaxed">
                                    납입금 자동이체 및 전월실적 달성 시{" "}
                                    <span className="text-[#1d4ed8] font-bold underline underline-offset-4">
                                        최대 월 19,000원 할인
                                    </span>
                                </p>
                                <p className="mt-2 pt-2 border-t border-[#e2e8f0] text-[11px] text-[#64748b]">
                                    자세한 조건 확인하기
                                </p>
                            </div>

                            <div
                                onClick={() => scrollToSection("gccare")}
                                className="bg-[#f4f7fb] border border-[#dbe4f0] hover:border-[#93c5fd] rounded-xl p-4 cursor-pointer transition-colors"
                            >
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <div className="flex items-center gap-2">
                                        <span className="w-7 h-7 rounded-md bg-[#0f766e] text-white flex items-center justify-center shrink-0">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2.5}
                                                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                                                />
                                            </svg>
                                        </span>
                                        <h3 className="text-[#0f172a] text-[14px] font-black flex items-center gap-1.5">
                                            GC헬스케어 특별 혜택
                                            <span className="bg-[#0d9488] text-white text-[9px] px-1.5 py-0.5 rounded font-bold">
                                                FREE
                                            </span>
                                        </h3>
                                    </div>
                                    <span className="text-[11px] font-bold text-[#0f766e] shrink-0">
                                        바로가기 ↓
                                    </span>
                                </div>
                                <p className="text-[#334155] text-xs font-medium leading-relaxed">
                                    전문간호사 1:1 상담부터 대형병원 진료예약 대행, 전문의 명의 추천,{" "}
                                    <span className="text-[#0f766e] font-bold underline underline-offset-4">
                                        중대질환Care 서비스
                                    </span>{" "}
                                    연계
                                </p>
                                <p className="mt-2 pt-2 border-t border-[#e2e8f0] text-[11px] text-[#64748b]">
                                    자세한 서비스 내용 보기
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 2. 핵심 혜택 섹션 */}
                <section className="py-10 px-5 bg-[#f4f7fb] border-b border-[#e2e8f0]">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-[#2563eb] uppercase">
                        KEY BENEFITS
                    </p>
                    <h2 className="mt-1.5 text-[24px] sm:text-[26px] font-black tracking-tight text-[#0f172a]">
                        더 해피 450 ONE 핵심 혜택
                    </h2>
                    <p className="mt-1.5 text-[13px] text-[#64748b] leading-relaxed">
                        가입부터 만기 환급까지 파트너 및 회원님께 제공되는 특별한 시그니처 혜택
                    </p>

                    <div className="grid grid-cols-2 gap-3 mt-6">
                        {[
                            {
                                title: "BENEFIT 01",
                                name: "장례서비스 약관보장",
                                desc: "20년이 지나도 1원도 추가 비용 없이 약관에 있는 의전서비스 일체를 제공해 드립니다.",
                                image: "/images/benefits/benefit_funeral.png",
                            },
                            {
                                title: "BENEFIT 02",
                                name: "하이브리드 서비스 전환 보장",
                                desc: "어학연수, 웨딩, 리빙, 골프, 크루즈, 여행 등 언제든지 다른 서비스로 전환 이용 가능합니다.",
                                image: "/images/benefits/benefit_hybrid.png",
                            },
                            {
                                title: "BENEFIT 03",
                                name: "제휴카드 파격할인",
                                desc: "소노아임레디 제휴카드 매월 청구할인 혜택을 제공합니다.",
                                image: "/images/benefits/benefit_card.png",
                            },
                            {
                                title: "BENEFIT 04",
                                name: "소노호텔앤리조트 우대할인 혜택",
                                desc: "전국 16개 지점 소노호텔앤리조트 객실 및 부대시설 우대 혜택을 제공합니다.",
                                image: "/images/benefits/benefit_resort.png",
                            },
                            {
                                title: "BENEFIT 05",
                                name: "GC헬스케어 특별혜택",
                                desc: "GC케어가 제공하는 프리미엄 건강 상담 및 헬스케어 서비스 연계 우대 혜택을 제공합니다.",
                                image: "/images/benefits/benefit_healthcare.png",
                            },
                            {
                                title: "BENEFIT 06",
                                name: "납입금 100% 전액환급",
                                desc: "상조 서비스를 이용하지 않더라도 만기 납입 완료 후 익월 해약 시 납입하신 금액 100% 전액을 환급해 드립니다.",
                                image: "/images/benefits/benefit_refund.png",
                            },
                        ].map((benefit, index) => (
                            <div
                                key={index}
                                className="bg-white border border-[#dbe4f0] rounded-xl overflow-hidden flex flex-col shadow-xs"
                            >
                                <div className="relative aspect-[5/3] overflow-hidden bg-[#e2e8f0]">
                                    <img
                                        src={benefit.image}
                                        alt={benefit.name}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                                <div className="p-3.5 flex flex-col flex-grow">
                                    <span className="inline-block self-start bg-[#eff6ff] text-[#2563eb] text-[10px] font-bold px-2 py-0.5 rounded mb-1.5">
                                        {benefit.title}
                                    </span>
                                    <h3 className="text-[13px] sm:text-[14px] font-black text-[#0f172a] mb-1 leading-snug">
                                        {benefit.name}
                                    </h3>
                                    <p className="text-[11px] sm:text-[12px] text-[#64748b] leading-relaxed">
                                        {benefit.desc}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* 3. 납입 플랜 섹션 */}
                <section className="py-10 px-5 bg-white border-b border-[#e2e8f0]">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-[#2563eb] uppercase">
                        PLAN
                    </p>
                    <h2 className="mt-1.5 text-[24px] sm:text-[26px] font-black tracking-tight text-[#0f172a]">
                        합리적인 월 납입 플랜
                    </h2>
                    <p className="mt-1.5 text-[13px] text-[#64748b] leading-relaxed">
                        부담 없는 납입금으로 미래의 상조 서비스를 준비하세요.
                    </p>

                    <div className="mt-6 space-y-3.5">
                        {[
                            {
                                name: "실속형",
                                units: "더 해피450 ONE 1구좌",
                                price: "18,000",
                                desc: "가장 기본적인 상조 서비스",
                            },
                            {
                                name: "인기형",
                                units: "더 해피450 ONE 2구좌",
                                price: "36,000",
                                desc: "더 풍성한 서비스 구성",
                                popular: true,
                            },
                            {
                                name: "베스트",
                                units: "더 해피450 ONE 3구좌",
                                price: "54,000",
                                desc: "프리미엄 서비스 구성",
                            },
                        ].map((plan, index) => (
                            <div
                                key={index}
                                className={`rounded-xl p-4 sm:p-5 transition-all ${
                                    plan.popular
                                        ? "bg-[#f4f8ff] border-2 border-[#2563eb] shadow-sm"
                                        : "bg-[#f8fafc] border border-[#e2e8f0]"
                                }`}
                            >
                                {plan.popular && (
                                    <span className="inline-block mb-2 bg-[#2563eb] text-white text-[10px] font-bold px-2.5 py-0.5 rounded">
                                        MOST POPULAR
                                    </span>
                                )}
                                <div className="flex items-end justify-between gap-2 pb-3 border-b border-[#e2e8f0]">
                                    <div>
                                        <h3 className="text-[18px] font-black text-[#0f172a]">
                                            {plan.name}
                                        </h3>
                                        <span className="text-xs font-semibold text-[#64748b]">
                                            {plan.units}
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <span
                                            className={`text-[26px] font-black tracking-tight ${
                                                plan.popular ? "text-[#1d4ed8]" : "text-[#0f172a]"
                                            }`}
                                        >
                                            {plan.price}
                                        </span>
                                        <span className="text-xs font-bold text-[#64748b] ml-1">
                                            원/월
                                        </span>
                                    </div>
                                </div>

                                <div className="mt-3 grid grid-cols-2 gap-2">
                                    <div className="bg-white border border-[#dbe4f0] rounded-lg px-3 py-2">
                                        <p className="text-[10px] font-bold text-[#2563eb]">
                                            제휴카드 할인
                                        </p>
                                        <p className="text-[10px] text-[#64748b]">30만원 실적 시</p>
                                        <p className="mt-1 text-[15px] font-black text-[#0f172a]">
                                            {Math.max(
                                                0,
                                                Number(plan.price.replace(/,/g, "")) - 12000
                                            ).toLocaleString()}
                                            <span className="text-xs font-bold ml-0.5">원</span>
                                        </p>
                                    </div>
                                    <div className="bg-white border border-[#bfdbfe] rounded-lg px-3 py-2">
                                        <p className="text-[10px] font-bold text-[#1d4ed8]">
                                            제휴카드 최대할인
                                        </p>
                                        <p className="text-[10px] text-[#64748b]">전월 실적 충족 시</p>
                                        <p className="mt-1 text-[15px] font-black text-[#1d4ed8]">
                                            {Math.max(
                                                0,
                                                Number(plan.price.replace(/,/g, "")) - 19000
                                            ).toLocaleString()}
                                            <span className="text-xs font-bold ml-0.5">원</span>
                                        </p>
                                    </div>
                                </div>

                                <p className="mt-3 text-xs font-semibold text-[#475569]">
                                    {plan.desc}
                                </p>
                                <div className="mt-2.5 pt-2.5 border-t border-[#e2e8f0] grid grid-cols-2 gap-1.5 text-[11px] font-semibold text-[#334155]">
                                    {[
                                        "레디캐시 전환",
                                        "소노아임레디 멤버십",
                                        "납입금 100% 환급",
                                    ].map((text, i) => (
                                        <div key={i} className="flex items-center gap-1.5">
                                            <span className="text-[#2563eb] font-bold">✓</span>
                                            <span>{text}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* 환급 보장 강조 박스 */}
                    <div className="mt-5 rounded-xl bg-gradient-to-br from-[#13294b] to-[#1e3a6d] text-white p-5">
                        <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-lg bg-[#3b82f6]/25 text-[#93c5fd] flex items-center justify-center shrink-0">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2.5}
                                        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                                    />
                                </svg>
                            </div>
                            <div>
                                <h4 className="text-[15px] font-black leading-snug">
                                    할인 받아도{" "}
                                    <span className="text-[#93c5fd] underline underline-offset-4">
                                        환급은 100% 그대로!
                                    </span>
                                </h4>
                                <p className="mt-1.5 text-xs text-white/85 leading-relaxed">
                                    제휴카드로 할인을 받았다고 하더라도{" "}
                                    <b className="text-white">만기환급금은 가입 금액 그대로 인정</b>해 드립니다.
                                </p>
                                <p className="mt-1 text-[11px] text-white/65 leading-relaxed">
                                    (예: 월 18,000원 회비를 제휴카드를 통해 전액 할인 받았어도, 만기 시 18,000원 납입으로 인정)
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="mt-4 text-center space-y-1 text-[11px] font-semibold text-[#64748b]">
                        <p>*100% 환급 조건 : 만기 납입 후 익월 해약 시*</p>
                        <p>*레디캐시 사용 조건 : 가입 상품의 해약환급금 80% 사용 가능*</p>
                    </div>
                </section>

                {/* 4. 제휴카드 할인 혜택 섹션 */}
                <section id="affiliate-card" className="py-10 px-5 bg-[#f4f7fb] border-b border-[#e2e8f0] scroll-mt-4">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-[#2563eb] uppercase">
                        AFFILIATE CARD
                    </p>
                    <h2 className="mt-1.5 text-[24px] sm:text-[26px] font-black tracking-tight text-[#0f172a]">
                        제휴카드 할인 혜택
                    </h2>
                    <p className="mt-1.5 text-[13px] text-[#64748b] leading-relaxed">
                        제휴카드로 결제 시 매월 납입금 부담을 더 줄여드립니다.
                    </p>

                    <div className="mt-5 space-y-4">
                        {/* KB국민카드 */}
                        <div className="bg-white border border-[#dbe4f0] rounded-xl p-4 sm:p-5 shadow-xs">
                            <span className="inline-block bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe] text-[10px] font-bold px-2.5 py-0.5 rounded mb-3">
                                연회비 가장 저렴
                            </span>
                            <div className="aspect-[1.6/1] mb-3.5 flex items-center justify-center bg-[#f8fafc] rounded-lg p-3 border border-[#e2e8f0]">
                                <img
                                    src="https://res.cloudinary.com/dfkntvpmv/image/upload/v1781097491/%EC%86%8C%EB%85%B8%EC%95%84%EC%9E%84%EB%A0%88%EB%94%94_KB%EC%B9%B4%EB%93%9C_ffyvb2_zql90f.png"
                                    alt="소노아임레디 KB국민카드"
                                    className="w-full h-full object-contain"
                                />
                            </div>
                            <h3 className="text-[17px] font-black text-[#0f172a]">
                                소노아임레디 KB국민카드
                            </h3>
                            <p className="text-[#2563eb] font-bold text-sm mt-0.5">
                                최대 <span className="text-[20px] font-black">1.7만원</span> 할인
                            </p>

                            <div className="mt-3 bg-[#f4f7fb] rounded-lg p-3 border border-[#dbe4f0] space-y-1.5 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-[#64748b] font-semibold">전월 30만원 실적 시</span>
                                    <span className="text-[#0f172a] font-black">12,000원 할인</span>
                                </div>
                                <div className="flex justify-between text-[#1d4ed8]">
                                    <span className="font-semibold">첫 달 실적 없어도</span>
                                    <span className="font-black underline underline-offset-4">12,000원 할인</span>
                                </div>
                            </div>

                            <div className="mt-3 space-y-1.5 text-xs font-semibold px-0.5">
                                <div className="flex justify-between">
                                    <span className="text-[#64748b]">전월 30만원 ↑</span>
                                    <span>12,000원</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-[#64748b]">전월 70만원 ↑</span>
                                    <span>17,000원</span>
                                </div>
                                <div className="flex justify-between pt-2 border-t border-[#e2e8f0]">
                                    <span className="text-[#64748b]">연회비</span>
                                    <span>국내외겸용 15,000원</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 mt-4">
                                <a
                                    href="tel:1899-0077"
                                    className="flex items-center justify-center bg-[#13294b] text-white font-bold py-2.5 rounded-lg text-xs hover:bg-[#1e3a6d] transition-colors"
                                >
                                    1899-0077 전화 신청
                                </a>
                                <a
                                    href="https://card.kbcard.com/CRD/DVIEW/HCAMCXPRICAC0076?cooperationcode=04342&mainCC=a&solicitorcode=7030201000"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-center bg-[#2563eb] text-white font-bold py-2.5 rounded-lg text-xs hover:bg-[#1d4ed8] transition-colors"
                                >
                                    온라인 신청
                                </a>
                            </div>
                        </div>

                        {/* 하나카드 */}
                        <div className="bg-white border border-[#dbe4f0] rounded-xl p-4 sm:p-5 shadow-xs">
                            <span className="inline-block bg-[#fef2f2] text-[#dc2626] border border-[#fecaca] text-[10px] font-bold px-2.5 py-0.5 rounded mb-3">
                                빠른 신청(전용번호)
                            </span>
                            <div className="aspect-[1.6/1] mb-3.5 flex items-center justify-center bg-[#f8fafc] rounded-lg p-3 border border-[#e2e8f0]">
                                <img
                                    src="https://res.cloudinary.com/dfkntvpmv/image/upload/v1781097508/%EC%86%8C%EB%85%B8%EC%95%84%EC%9E%84%EB%A0%88%EB%94%94_%ED%94%8C%EB%9F%AC%EC%8A%A4_%ED%95%98%EB%82%98%EC%B9%B4%EB%93%9C_nyopom_delgx0.png"
                                    alt="소노아임레디 플러스 하나카드"
                                    className="w-full h-full object-contain"
                                />
                            </div>
                            <h3 className="text-[17px] font-black text-[#0f172a]">
                                소노아임레디 플러스 하나카드
                            </h3>
                            <p className="text-[#dc2626] font-bold text-sm mt-0.5">
                                최대 <span className="text-[20px] font-black">1.9만원</span> 할인
                            </p>

                            <div className="mt-3 bg-[#f4f7fb] rounded-lg p-3 border border-[#dbe4f0] space-y-1.5 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-[#64748b] font-semibold">전월 30만원 실적 시</span>
                                    <span className="text-[#0f172a] font-black">12,000원 할인</span>
                                </div>
                                <div className="flex justify-between text-[#dc2626]">
                                    <span className="font-semibold">첫 달 실적 없어도</span>
                                    <span className="font-black underline underline-offset-4">12,000원 할인</span>
                                </div>
                            </div>

                            <div className="mt-3 space-y-1.5 text-xs font-semibold px-0.5">
                                <div className="flex justify-between">
                                    <span className="text-[#64748b]">전월 30만원 ↑</span>
                                    <span>12,000원</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-[#64748b]">전월 100만원 ↑</span>
                                    <span>19,000원</span>
                                </div>
                                <div className="flex justify-between pt-2 border-t border-[#e2e8f0]">
                                    <span className="text-[#64748b]">연회비</span>
                                    <span>국내외겸용 20,000원</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 mt-4">
                                <a
                                    href="tel:1800-0672"
                                    className="flex items-center justify-center bg-[#13294b] text-white font-bold py-2.5 rounded-lg text-xs hover:bg-[#1e3a6d] transition-colors"
                                >
                                    1800-0672 전화 신청
                                </a>
                                <a
                                    href="https://m.hanacard.co.kr/MPACMM101M.web?CD_PD_SEQ=13910"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-center bg-[#2563eb] text-white font-bold py-2.5 rounded-lg text-xs hover:bg-[#1d4ed8] transition-colors"
                                >
                                    온라인 신청
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* 자동이체 변경 안내 */}
                    <div className="mt-5 bg-white border border-[#dbe4f0] rounded-xl p-4 sm:p-5">
                        <h4 className="text-[14px] font-black text-[#0f172a]">
                            카드 발급 후 꼭 확인하세요!
                        </h4>
                        <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                            제휴카드를 발급받으신 후, 반드시{" "}
                            <span className="text-[#2563eb] font-bold underline underline-offset-4">
                                자동이체 결제 수단을 해당 카드로 변경
                            </span>
                            하셔야 혜택이 적용됩니다.
                        </p>
                        <button
                            type="button"
                            onClick={() => setIsTransferModalOpen(true)}
                            className="mt-3 w-full py-2.5 px-4 rounded-lg bg-[#eff6ff] border border-[#bfdbfe] text-[#1d4ed8] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#dbeafe] transition-colors"
                        >
                            <span>자동이체 변경 안내</span>
                            <span>→</span>
                        </button>
                    </div>

                    <div className="mt-4 space-y-1 text-[11px] text-[#64748b] leading-relaxed">
                        <p>
                            ※ 전월 실적 제외 항목 : 장/단기 카드대출, 무이자할부, 아파트관리비, 국세/지방세/관세, 수수료, 이자, 연회비 등
                        </p>
                        <p>※ 제휴카드 관련 문의는 해당 카드사 고객센터로 문의하세요.</p>
                    </div>
                </section>

                {/* 5. 상조 서비스 섹션 */}
                <section className="py-10 px-5 bg-white border-b border-[#e2e8f0]">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-[#2563eb] uppercase">
                        FUNERAL SERVICE
                    </p>
                    <h2 className="mt-1.5 text-[24px] sm:text-[26px] font-black tracking-tight text-[#0f172a] leading-snug">
                        품격 있는 마지막 인사,
                        <br />
                        소노아임레디가 함께합니다
                    </h2>
                    <p className="mt-2 text-[13px] text-[#64748b] leading-relaxed">
                        고객 만족 99% 전문 장례 지도사가 정성을 다해 고인의 명복을 빌며, 유가족의 슬픔을 함께 나누는 신뢰의 서비스를 약속드립니다.
                    </p>

                    <div className="mt-5 space-y-3.5">
                        {[
                            {
                                title: "정성을 다하는 서비스",
                                desc: "고인을 위한 관과 수의를 정직하게 정성을 다합니다.",
                                img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785932612/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_09_20_03_1_1_uk04ro.png",
                            },
                            {
                                title: "고객님을 위로하는 마음",
                                desc: "전문 장례지도사가 모든 예법주관부터 행정업무까지 편리하게 지원합니다.",
                                img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785932613/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_09_20_04_2_1_dqziit.png",
                            },
                            {
                                title: "전문가의 따뜻한 손길",
                                desc: "필요한 장의용품부터 고인 전용 차량까지 모두 제공합니다.",
                                img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785932608/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_09_20_04_3_1_whaflz.png",
                            },
                        ].map((item, index) => (
                            <div
                                key={index}
                                className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl overflow-hidden"
                            >
                                <div className="aspect-[16/10] bg-[#e2e8f0] overflow-hidden">
                                    <img
                                        src={item.img}
                                        alt={item.title}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                                <div className="p-4">
                                    <h3 className="text-[15px] font-black text-[#0f172a]">
                                        {item.title}
                                    </h3>
                                    <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                                        {item.desc}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* 시그니처 특별함 */}
                    <div className="mt-7">
                        <div className="bg-[#13294b] text-white py-3 px-4 rounded-lg text-center font-bold text-xs sm:text-sm mb-3.5">
                            ★ 소노아임레디 상조 서비스만의 시그니처 특별함
                        </div>
                        <div className="space-y-3">
                            {[
                                {
                                    title: "처음부터 끝까지",
                                    desc: "장례지도사는 1건의 장례가 끝날 때까지 책임지고 함께합니다. 24시간 긴급의전센터(1588-2227)를 운영하며 접수 시 전문 장례지도사가 2시간 이내 현장에 도착하여 도와드립니다.",
                                    sub: "*도서 및 산간지역 제외, 상황에 따라 출동시간은 변동될 수 있음",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785933208/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_09_20_04_4_1_webcz3.png",
                                },
                                {
                                    title: "전문가와 같이",
                                    desc: "고객 만족도 99%*의 전문 장례지도사가 장례물품 준비부터 장례 진행, 행정 절차까지 유가족이 큰 어려움 없이 마무리할 수 있도록 곁에서 세심하게 관리해 드립니다.",
                                    sub: "*2025년 12월말 기준",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785932614/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_09_20_04_5_1_illnk5.png",
                                },
                                {
                                    title: "용품 보증 시스템",
                                    desc: "규격용품보다 하위용품은 사용하지 않습니다. 소노아임레디만의 디자인 특허 고깔, 대마 100% 수의 등 빠짐없이 정직하게 준비해 드립니다.",
                                    sub: "*고깔: 디자인등록증 제 30-1110105호/수의: 2024년 1월 fiti 직물테스트 기준 *1년 단위 주기 테스트 진행",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785932613/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_09_20_04_6_1_slqmry.png",
                                },
                            ].map((item, index) => (
                                <div
                                    key={index}
                                    className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl overflow-hidden flex flex-col sm:flex-row"
                                >
                                    <div className="sm:w-36 h-40 sm:h-auto shrink-0 bg-[#e2e8f0]">
                                        <img
                                            src={item.img}
                                            alt={item.title}
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                    <div className="p-4 flex flex-col justify-between">
                                        <div>
                                            <h4 className="text-[14px] font-black text-[#0f172a]">
                                                {item.title}
                                            </h4>
                                            <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                                                {item.desc}
                                            </p>
                                        </div>
                                        <p className="mt-2.5 pt-2 border-t border-[#e2e8f0] text-[10px] text-[#64748b]">
                                            {item.sub}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* 6. 의전 서비스 상세 구성 */}
                <section className="py-10 px-5 bg-[#f4f7fb] border-b border-[#e2e8f0]">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-[#2563eb] uppercase">
                        SERVICE DETAILS
                    </p>
                    <h2 className="mt-1.5 text-[24px] sm:text-[26px] font-black tracking-tight text-[#0f172a]">
                        의전 서비스 상세 구성
                    </h2>

                    <div className="mt-5 grid grid-cols-1 gap-3">
                        {[
                            {
                                title: "고인용품 (입관/수시)",
                                rows: [
                                    {
                                        label: "관",
                                        value: (
                                            <>
                                                <p>오동나무 45mm (매장)</p>
                                                <p>오동나무 18mm/유골함 (화장)</p>
                                            </>
                                        ),
                                    },
                                    {
                                        label: "수의",
                                        value: (
                                            <>
                                                <p>대마 100% 기계직</p>
                                                <p className="text-[#64748b] text-[11px]">
                                                    (꽃관보/도우미 대체 가능)
                                                </p>
                                            </>
                                        ),
                                    },
                                ],
                            },
                            {
                                title: "입관용품",
                                rows: [
                                    {
                                        label: "의류",
                                        value: (
                                            <>
                                                도포, 원삼, 천금, 지금
                                                <br />
                                                (수의와 동일 제품)
                                            </>
                                        ),
                                    },
                                    {
                                        label: "기타",
                                        value: (
                                            <>
                                                명정, 관보, 베개, 습신 등
                                                <br />
                                                규격품 일체 제공
                                            </>
                                        ),
                                    },
                                ],
                            },
                            {
                                title: "빈소 및 기타용품",
                                rows: [
                                    {
                                        label: "빈소내 용품",
                                        value: (
                                            <>
                                                향, 양초, 부의록, 위패 등
                                                <br />
                                                필요량 일체 제공
                                            </>
                                        ),
                                    },
                                    {
                                        label: "대여/기타",
                                        value: (
                                            <>
                                                향로, 촛대 (대여)
                                                <br />
                                                완장, 상장, 장갑 (제공)
                                            </>
                                        ),
                                    },
                                ],
                            },
                            {
                                title: "의전 및 제단",
                                rows: [
                                    {
                                        label: "현대식 상복",
                                        value: (
                                            <>
                                                검정 양복 / 개량 한복
                                                <br />
                                                <span className="text-[#1d4ed8] font-bold">
                                                    각 5벌 (남녀 무관)
                                                </span>
                                            </>
                                        ),
                                    },
                                    {
                                        label: "꽃장식",
                                        value: (
                                            <>
                                                헌화용 국화 30송이, 꽃바구니 2개
                                                <br />
                                                <span className="text-[#1d4ed8] font-bold">
                                                    생화 제단장식 제공
                                                </span>
                                            </>
                                        ),
                                    },
                                ],
                            },
                            {
                                title: "차량지원",
                                rows: [
                                    { label: "이송차량", value: "관내 (시, 군내) 무료 제공" },
                                    {
                                        label: "유족버스/리무진",
                                        value: (
                                            <>
                                                왕복 300km 제공
                                                <br />
                                                <span className="text-[#1d4ed8] font-bold">
                                                    택 1 (초과시 별도)
                                                </span>
                                            </>
                                        ),
                                    },
                                ],
                            },
                            {
                                title: "인력지원",
                                rows: [
                                    {
                                        label: "장례지도사",
                                        value: (
                                            <>
                                                국가공인 지도사{" "}
                                                <span className="text-[#1d4ed8] font-bold">1명</span>
                                                <p className="text-[#64748b] text-[11px]">
                                                    (입관 및 행사 진행)
                                                </p>
                                            </>
                                        ),
                                    },
                                    {
                                        label: "의전도우미",
                                        value: (
                                            <>
                                                전문 도우미{" "}
                                                <span className="text-[#1d4ed8] font-bold">5명</span>
                                                <p className="text-[#64748b] text-[11px]">
                                                    (접객 및 빈소 관리)
                                                </p>
                                            </>
                                        ),
                                    },
                                ],
                            },
                        ].map((card, idx) => (
                            <div
                                key={idx}
                                className="bg-white border border-[#dbe4f0] rounded-xl overflow-hidden"
                            >
                                <div className="bg-[#eff6ff] text-[#13294b] px-4 py-2.5 text-xs font-black border-b border-[#dbe4f0]">
                                    {card.title}
                                </div>
                                <div className="p-4 space-y-3 text-xs">
                                    {card.rows.map((r, ri) => (
                                        <div
                                            key={ri}
                                            className={`flex justify-between items-start gap-4 ${
                                                ri > 0 ? "pt-3 border-t border-[#f1f5f9]" : ""
                                            }`}
                                        >
                                            <span className="font-bold text-[#2563eb] shrink-0">
                                                {r.label}
                                            </span>
                                            <div className="text-right font-medium text-[#0f172a] leading-relaxed">
                                                {r.value}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="mt-4 space-y-1 text-[11px] text-[#64748b]">
                        <p>
                            ※ 상기 품목은 지역 및 장례식장 여건에 따라 동급의 타 제품으로 대체될 수 있습니다.
                        </p>
                        <p>※ 고객의 요청에 의해 품목을 추가하실 경우 별도의 비용이 발생할 수 있습니다.</p>
                    </div>

                    {/* 24시간 긴급 장례 접수 안내 배너 */}
                    <div className="mt-6 rounded-xl bg-gradient-to-br from-[#13294b] to-[#1e293b] text-white p-5 border border-[#334155]">
                        <span className="inline-flex items-center bg-red-500/20 text-red-300 border border-red-400/30 text-[10px] font-bold px-2.5 py-0.5 rounded mb-2.5">
                            24시간 365일 연중무휴 긴급 상황실
                        </span>
                        <h3 className="text-[18px] font-black leading-snug">
                            갑작스러운 임종 시{" "}
                            <span className="text-[#f87171]">24시간 긴급 장례 접수</span>
                        </h3>
                        <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                            당황하지 마시고 바로 전화 주십시오. 국가공인 장례지도사가 즉시 현장으로 출동하여 수의, 관, 차량 및 식장 수급을 진정성 있게 케어합니다.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-200">
                            <span className="bg-white/10 px-2.5 py-1 rounded">
                                🛡️ 전국 소노 전문 장례식장 연계 우대
                            </span>
                            <span className="bg-white/10 px-2.5 py-1 rounded">
                                👥 지도사 2인 &amp; 의전도우미 5인 밀착 케어
                            </span>
                        </div>
                        <div className="mt-4 bg-white/5 rounded-lg p-3.5 text-center border border-white/10">
                            <div className="text-[11px] text-slate-300 font-semibold">
                                24시간 긴급 장례 접수 전용
                            </div>
                            <a
                                href="tel:1588-2227"
                                className="mt-0.5 block text-2xl font-black text-white tracking-widest"
                            >
                                1588-2227
                            </a>
                            <a
                                href="tel:1588-2227"
                                className="mt-2.5 inline-flex items-center justify-center w-full bg-[#ef4444] hover:bg-[#dc2626] text-white font-bold text-xs py-2.5 rounded-lg transition-colors"
                            >
                                지금 긴급 출동 요청
                            </a>
                        </div>
                    </div>
                </section>

                {/* 7. 전환(하이브리드) 서비스 섹션 */}
                <section className="py-10 px-5 bg-white border-b border-[#e2e8f0]">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-[#2563eb] uppercase">
                        HYBRID SERVICE
                    </p>
                    <h2 className="mt-1.5 text-[24px] sm:text-[26px] font-black tracking-tight text-[#0f172a]">
                        전환(하이브리드) 서비스
                    </h2>
                    <div className="mt-2 space-y-0.5 text-[11px] text-[#64748b]">
                        <p>
                            ※ 가입 상품 금액 이상의 서비스 이용 시, 잔여 부금 및 차액 납부 후 이용 가능
                        </p>
                        <p>
                            ※ 제휴 상황에 따라 일부 서비스는 변동될 수 있으며, 자세한 내용은 소노아임레디 홈페이지 확인
                        </p>
                    </div>

                    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                            {
                                title: "여유롭고 편안한 세계 여행",
                                subtitle: "내 멤버십 혜택으로 전 세계 어디든 스마트 한 여정",
                                desc: "원하시는 해외/국내 패키지 여행부터 전용 맞춤 투어, 호텔 예약까지 내 납입금 한도 내에서 자유롭게 실시간 전환이 가능합니다.",
                                key: "여행",
                                badge: "하이브리드 전환",
                                img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product01.jpg",
                                features: [
                                    "글로벌 1위 여행사 연계 혜택 제공",
                                    "회원 전용 맞춤 개별 투어 설계",
                                    "납입금 한도 내 실시간 전환",
                                ],
                            },
                            {
                                title: "프리미엄 럭셔리 크루즈 여행",
                                subtitle: "지중해, 아시아, 알래스카 5성급 럭셔리 크루즈 혜택",
                                desc: "평생 기억에 남을 최고급 크루즈 여행으로 전환하여 호화로운 선상 연회와 환상적인 휴양지를 편안하게 즐기실 수 있습니다.",
                                key: "크루즈",
                                badge: "하이브리드 전환",
                                img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product09.jpg",
                                features: [
                                    "5성급 대형 크루즈 전용 객실 지원",
                                    "전문 한국인 가이드 전담 동행",
                                    "선상 뷔페, 공연, 부대시설 풀패키지 포함",
                                ],
                            },
                            {
                                title: "VIP 골프 라운딩 투어",
                                subtitle: "국내외 명문 골프장 특별 라운딩 전환 혜택",
                                desc: "명문 골프 클럽에서의 특별한 라운딩과 최고급 리조트 숙박이 연계된 명품 골프 투어 서비스입니다.",
                                key: "골프",
                                badge: "하이브리드 전환",
                                img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product02.jpg",
                                features: [
                                    "제휴 명문 CC 그린피 우대 지원",
                                    "명문 해외 골프장 맞춤형 투어 패키지",
                                    "동반자 우대 혜택 및 예약 지원",
                                ],
                            },
                            {
                                title: "어학연수 & 교육",
                                subtitle: "자녀 및 손자녀를 위한 해외 프리미엄 어학연수 전환",
                                desc: "원어민 1:1 멘토링과 안전한 해외 전용 기숙 캠프 프로그램으로 최고의 글로벌 교육 기회를 스마트하게 매칭해 드립니다.",
                                key: "교육/어학연수",
                                badge: "하이브리드 전환",
                                img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product04.jpg",
                                features: [
                                    "해외 우수 교육 기관 전속 매칭",
                                    "24시간 안전 케어 및 밀착 관리 시스템",
                                    "연수 비용 100% 주계약금으로 대체",
                                ],
                            },
                            {
                                title: "로맨틱 웨딩 컨설팅",
                                subtitle: "웨딩홀, 드레스, 메이크업부터 완벽한 결혼식 연출",
                                desc: "트렌디한 프리미엄 스튜디오, 브랜드 드레스, 메이크업 패키지와 제휴 홀 혜택을 결합하여 단 한 번뿐인 감동의 순간을 완성합니다.",
                                key: "웨딩",
                                badge: "하이브리드 전환",
                                img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product06.jpg",
                                features: [
                                    "트렌디 스튜디오 & 명품 드레스 제휴",
                                    "전문 웨딩 플래너 1:1 맞춤 컨설팅",
                                    "제휴 고급 웨딩홀 대관료 우대 할인",
                                ],
                            },
                            {
                                title: "명품 라이프 & 쇼핑",
                                subtitle: "트렌디 가전부터 프리미엄 명품 쇼핑 혜택",
                                desc: "일상의 품격을 높여주는 고급 브랜드 패션 컬렉션, 잡화 및 최신 스마트 홈 가전제품을 내 혜택 그대로 연계하여 스마트하게 구매 가능합니다.",
                                key: "쇼핑",
                                badge: "하이브리드 전환",
                                img: "https://github.com/jihoon3813-commits/img_sono/blob/main/photo_best02_product10.jpg?raw=true",
                                features: [
                                    "정품 인증 브랜드 라이프스타일 컬렉션",
                                    "최신 가전 트렌드 상시 라인업 구축",
                                    "안전한 택배 배송 및 신속 교환 보장",
                                ],
                            },
                            {
                                title: "스마트 홈 리빙 컨시어지",
                                subtitle: "현대리바트 가구 및 프리미엄 이사 서비스 전환",
                                desc: "명품 이사 서비스인 통인익스프레스 이사 컨시어지와 함께 현대리바트의 거실, 주방, 침실, 키즈 가구 패키지를 아임레디 혜택으로 자유롭게 이용 가능합니다.",
                                key: "리빙",
                                badge: "하이브리드 전환",
                                img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product07.jpg",
                                features: [
                                    "현대리바트 거실/주방/침실/키즈 가구 패키지",
                                    "통인익스프레스 이사 및 입주 청소 지원",
                                    "이사/정리수납 전문 리빙 토탈 컨시어지 지원",
                                ],
                            },
                            {
                                title: "장지 시설 서비스",
                                subtitle: "봉안당·수목장·봉안묘 등 엄선된 명품 추모시설",
                                desc: "소중한 분을 평온하게 모실 수 있도록 전국 우수 봉안당, 봉안묘, 수목장 등 합법적인 허가 및 관리가 이뤄지는 명품 장지 시설을 엄선하여 맞춤 전환 혜택을 제공합니다.",
                                key: "쉼케어",
                                badge: "하이브리드 전환",
                                img: "https://github.com/jihoon3813-commits/img_sono/blob/main/photo_best02_product08.jpg?raw=true",
                                features: [
                                    "전국 우수 봉안당·봉안묘·수목장 제휴 우대",
                                    "합법적 허가 및 체계적 관리 장지시설 엄선",
                                    "전문 장지 컨설팅 및 현장 동행 답사 지원",
                                ],
                            },
                        ].map((item, index) => (
                            <div
                                key={index}
                                className="bg-[#f8fafc] border border-[#dbe4f0] rounded-xl overflow-hidden flex flex-col"
                            >
                                <div className="relative aspect-[16/10] overflow-hidden bg-[#e2e8f0]">
                                    <img
                                        src={item.img}
                                        alt={item.title}
                                        className="w-full h-full object-cover"
                                    />
                                    <span className="absolute right-2.5 bottom-2.5 bg-[#0f172a]/75 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                                        {item.badge}
                                    </span>
                                </div>
                                <div className="p-3.5 flex flex-col flex-grow">
                                    <h3 className="font-black text-[#0f172a] text-[14px] leading-snug">
                                        {item.title}
                                    </h3>
                                    <p className="text-[#2563eb] text-[11px] font-semibold mt-0.5">
                                        {item.subtitle}
                                    </p>
                                    <p className="text-[#64748b] text-xs leading-relaxed mt-1.5 line-clamp-2">
                                        {item.desc}
                                    </p>
                                    <ul className="mt-2.5 pt-2.5 border-t border-[#e2e8f0] space-y-1 flex-grow">
                                        {item.features.map((f, fi) => (
                                            <li
                                                key={fi}
                                                className="flex items-start gap-1.5 text-[11px] text-[#334155] font-medium"
                                            >
                                                <span className="text-[#2563eb] font-bold">✓</span>
                                                <span>{f}</span>
                                            </li>
                                        ))}
                                    </ul>
                                    <button
                                        type="button"
                                        className="hidden mt-3 w-full py-2 px-3 rounded-lg bg-white border border-[#dbe4f0] text-xs font-bold text-[#1d4ed8] justify-between items-center cursor-pointer"
                                    >
                                        <span>자세히 보기</span>
                                        <span>→</span>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* 8. GC케어 헬스케어서비스 섹션 */}
                <section id="gccare" className="py-10 px-5 bg-[#f4f7fb] border-b border-[#e2e8f0] scroll-mt-4">
                    <div className="rounded-xl bg-gradient-to-br from-[#13294b] to-[#1a3a6c] text-white p-5 text-center mb-6">
                        <span className="inline-block bg-white/15 text-[#93c5fd] text-[10px] font-bold px-3 py-0.5 rounded border border-white/20 uppercase tracking-wider mb-3">
                            ★ NEW
                        </span>
                        <div className="flex items-center justify-center gap-3 mb-3">
                            <img
                                src="https://res.cloudinary.com/lyjyvy54/image/upload/v1785909883/%EC%86%8C%EB%85%B8%EC%95%84%EC%9E%84%EB%A0%88%EB%94%94_BI_3_w_mpxzbh.png"
                                alt="소노아임레디"
                                className="h-5 object-contain"
                            />
                            <span className="text-[#93c5fd] font-bold">×</span>
                            <img
                                src="https://res.cloudinary.com/lyjyvy54/image/upload/v1785909760/logo_gc_wh_zmguys.png"
                                alt="GC케어"
                                className="h-5 object-contain"
                            />
                        </div>
                        <h2 className="text-[24px] font-black">GC케어 헬스케어서비스</h2>
                        <p className="mt-1.5 text-[#93c5fd] text-sm font-bold">
                            평소 건강관리부터 중대질환 이후의 회복까지
                        </p>
                        <p className="mt-1.5 text-xs text-white/80 leading-relaxed">
                            건강상담과 병원예약은 물론, 중대질환 발생 시 간호사 병원 동행·간병·생활지원까지 전문적이고 따뜻한 케어를 약속합니다.
                        </p>
                    </div>

                    {/* 01. 평상시 건강관리 */}
                    <div>
                        <div className="border-l-4 border-[#2563eb] pl-3 mb-3.5">
                            <h3 className="text-[16px] font-black text-[#0f172a]">
                                01. 평상시 건강관리
                            </h3>
                            <p className="text-xs text-[#64748b] mt-0.5">
                                가입 구좌와 관계없이 다양하고 전문적인 건강관리 서비스를 자유롭게 이용하실 수 있습니다.
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                            {[
                                {
                                    title: "전문간호사·전문의 건강상담",
                                    desc: "언제든 전문 의료진과의 건강 상담 서비스 제공",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785911342/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_03_25_32_1_1_rzcp61.png",
                                },
                                {
                                    title: "대형병원 진료예약 및 명의 안내",
                                    desc: "전국 주요 대학병원 및 대형병원 진료 예약 대행 및 최적의 분야별 명의 추천 안내",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785911342/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_03_25_32_2_1_jyu0db.png",
                                },
                                {
                                    title: "건강검진 컨설팅 및 우대예약",
                                    desc: "개인별 맞춤형 검진 프로그램 설계 및 제휴 검진센터 우대 할인 예약 지원",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785911342/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_03_25_32_3_1_xa3lms.png",
                                },
                                {
                                    title: "건강기능식품 구매우대",
                                    desc: "GC녹십자 임직원몰을 통한 온라인 구매 시 임직원가로 구매 혜택",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785911342/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_03_25_33_4_1_rk2xiq.png",
                                },
                                {
                                    title: "건강정보 월 1회 제공",
                                    desc: "계절별, 연령별 맞춤형 예방 의학 정보 및 전문 트렌드 건강 레터를 모바일로 매월 발송",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785911342/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_03_25_34_6_1_wkcumd.png",
                                },
                                {
                                    title: "9대 백신 접종 우대",
                                    desc: "독감, 대상포진, 자궁경부암 등 필수 9대 주요 백신 접종의 협약 병원 우대 혜택",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785911343/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_03_25_34_8_1_mljpfx.png",
                                },
                                {
                                    title: "해외 중입자치료 컨시어지",
                                    desc: "꿈의 암 치료로 불리는 해외 중입자치료 전문 코디네이션 및 현지 이송/치료 컨시어지",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785911342/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_03_25_34_7_1_hhjyii.png",
                                },
                                {
                                    title: "건강 안부콜 분기 1회",
                                    desc: "건강상태 확인 후 필요시 전문가 상담진행 및 병원안내, 진료예약 제공",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785911342/ChatGPT_Image_2026%EB%85%84_8%EC%9B%94_5%EC%9D%BC_%EC%98%A4%ED%9B%84_03_25_35_9_1_y4dcvo.png",
                                },
                            ].map((item, idx) => (
                                <div
                                    key={idx}
                                    className="bg-white border border-[#dbe4f0] rounded-xl overflow-hidden"
                                >
                                    <div className="aspect-[16/10] overflow-hidden">
                                        <img
                                            src={item.img}
                                            alt={item.title}
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                    <div className="p-3">
                                        <h4 className="font-black text-xs text-[#0f172a] leading-snug mb-1">
                                            {item.title}
                                        </h4>
                                        <p className="text-[11px] text-[#64748b] leading-snug line-clamp-2">
                                            {item.desc}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <p className="mt-2.5 text-[11px] text-[#64748b]">
                            ※ 검진비·진료비·백신비·제품 구매비·해외 치료비 등 실제 의료 관련 직접 실비는 고객 본인 부담입니다.
                        </p>
                    </div>

                    {/* 02. 구좌별 중대질환 지원 */}
                    <div className="mt-8">
                        <div className="border-l-4 border-[#2563eb] pl-3 mb-3.5">
                            <h3 className="text-[16px] font-black text-[#0f172a]">
                                02. 구좌별 중대질환 지원
                            </h3>
                            <p className="text-xs text-[#64748b] mt-0.5">
                                중대질환 진단 시 가입하신 구좌 수에 따라 맞춤형 전문 집중 케어가 차등 지원됩니다.
                            </p>
                        </div>

                        <div className="bg-white border border-[#dbe4f0] rounded-xl overflow-hidden">
                            <div className="grid grid-cols-[1.5fr_0.75fr_0.8fr_0.85fr] gap-1.5 px-3 py-2.5 bg-[#eff6ff] text-[11px] font-black text-[#13294b] items-center">
                                <span>지원 서비스</span>
                                <span className="text-center">기본(1)</span>
                                <span className="text-center text-[#2563eb]">플러스(2)</span>
                                <span className="text-center text-[#1e40af]">프리미엄(3)</span>
                            </div>
                            {[
                                {
                                    name: "간호사 병원 동행",
                                    desc: "치료 시 전문 간호사가 직접 내방하여 동행 서비스 제공",
                                    t1: "2회",
                                    t2: "4회",
                                    t3: "6회",
                                },
                                {
                                    name: "전문 간병인 지원",
                                    desc: "수술/입원 시 전문 간병인을 파견하여 집중 수발 지원",
                                    t1: "3일",
                                    t2: "6일",
                                    t3: "9일",
                                },
                                {
                                    name: "차량 에스코트",
                                    desc: "이송이 필요한 경우 전용 기사 및 고급 차량 에스코트 제공",
                                    t1: "-",
                                    t2: "2회",
                                    t3: "4회",
                                },
                                {
                                    name: "가사도우미 지원",
                                    desc: "가정 복귀 후 빠른 회복을 위한 가사 대행 서비스 제공",
                                    t1: "-",
                                    t2: "1회",
                                    t3: "2회",
                                },
                                {
                                    name: "정리수납 서비스",
                                    desc: "쾌적하고 위생적인 요양 환경을 위한 실내 정리정돈 수납 서비스",
                                    t1: "-",
                                    t2: "1회",
                                    t3: "2회",
                                },
                                {
                                    name: "케어스테이",
                                    desc: "요양 및 힐링 케어를 위한 엄선된 숙박 요양 서비스 지원",
                                    t1: "-",
                                    t2: "-",
                                    t3: "1박",
                                },
                            ].map((row, idx) => (
                                <div
                                    key={idx}
                                    className="grid grid-cols-[1.5fr_0.75fr_0.8fr_0.85fr] gap-1.5 px-3 py-2.5 border-t border-[#e2e8f0] items-center text-xs"
                                >
                                    <div>
                                        <p className="font-bold text-[#0f172a]">{row.name}</p>
                                        <p className="text-[10px] text-[#64748b] leading-snug mt-0.5">
                                            {row.desc}
                                        </p>
                                    </div>
                                    <span className="text-center font-semibold text-[#64748b]">
                                        {row.t1}
                                    </span>
                                    <span className="text-center font-bold text-[#2563eb]">
                                        {row.t2}
                                    </span>
                                    <span className="text-center font-black text-[#13294b]">
                                        {row.t3}
                                    </span>
                                </div>
                            ))}
                        </div>
                        <p className="mt-2.5 text-[11px] text-[#64748b]">
                            ※ 실제 중대질환 진단 확인(진단서 발급 등) 후 서비스 이용이 개시될 수 있으며, 서비스별 제공 세부 요건이 별도로 적용됩니다.
                        </p>
                    </div>

                    {/* 이용 대상 및 방법 */}
                    <div className="mt-6 space-y-3.5">
                        <div className="bg-white border border-[#dbe4f0] rounded-xl p-4 sm:p-5">
                            <h3 className="text-[14px] font-black text-[#0f172a] mb-3 flex items-center gap-2">
                                <span className="w-1 h-4 bg-[#2563eb] rounded-sm" />
                                이용 대상 및 기간
                            </h3>
                            <ul className="space-y-2 text-xs text-[#475569]">
                                <li className="flex items-start gap-2">
                                    <span className="text-[#2563eb] font-bold">✓</span>
                                    <span>
                                        <strong className="text-[#0f172a]">서비스 자격 기준</strong>: 기본(1구좌), 플러스(2구좌), 프리미엄(3구좌) 가입 고객 대상
                                    </span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-[#2563eb] font-bold">✓</span>
                                    <span>
                                        <strong className="text-[#0f172a]">서비스 개시</strong>: 상품 가입 후{" "}
                                        <strong className="text-[#0f172a]">6회차 정상 납부 완료</strong> 후 익월 25일내 서비스 개시
                                    </span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-[#2563eb] font-bold">✓</span>
                                    <span>
                                        <strong className="text-[#0f172a]">제공 기간</strong>: 서비스 개시일로부터{" "}
                                        <strong className="text-[#0f172a]">총 24개월간</strong> 혜택 이용 가능
                                    </span>
                                </li>
                            </ul>
                            <p className="mt-3 pt-2.5 border-t border-[#e2e8f0] text-[11px] text-[#64748b] leading-relaxed">
                                ※ 직계가족 혜택 지정은 서비스를 처음 이용하실 때 공식 등록 절차를 통해 지정하며, 1회 등록 완료 후에는 타인으로 절대 변경하실 수 없습니다.
                            </p>
                        </div>

                        <div className="bg-white border border-[#dbe4f0] rounded-xl p-4 sm:p-5">
                            <h3 className="text-[14px] font-black text-[#0f172a] mb-3.5 flex items-center gap-2">
                                <span className="w-1 h-4 bg-[#2563eb] rounded-sm" />
                                서비스 이용 방법
                            </h3>
                            <div className="grid grid-cols-4 gap-2 mb-3.5">
                                {[
                                    { step: "1", name: "알림톡 확인" },
                                    { step: "2", name: "콜센터 신청" },
                                    { step: "3", name: "간호사 상담" },
                                    { step: "4", name: "서비스 제공" },
                                ].map((item, idx) => (
                                    <div key={idx} className="flex flex-col items-center text-center">
                                        <div className="w-7 h-7 rounded-md bg-[#eff6ff] border border-[#bfdbfe] text-[#1d4ed8] flex items-center justify-center font-black text-xs mb-1">
                                            {item.step}
                                        </div>
                                        <span className="text-[11px] font-bold text-[#334155]">
                                            {item.name}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <div className="bg-[#f4f7fb] border border-[#dbe4f0] rounded-lg p-3 text-xs">
                                <div className="text-[10px] font-bold text-[#64748b]">
                                    GC케어 전용 헬스콜센터
                                </div>
                                <div className="text-[15px] font-black text-[#1d4ed8] mt-0.5">
                                    2027년 2월 중 오픈 예정
                                </div>
                                <div className="text-[11px] text-[#64748b] mt-1">
                                    평일 오전 9시 ~ 오후 6시 · 토·일요일 및 법정 공휴일 휴무
                                </div>
                            </div>
                            <p className="mt-3 pt-2.5 border-t border-[#e2e8f0] text-[11px] text-[#64748b] leading-relaxed">
                                ※ 본 서비스는 소노아임레디 상조상품 가입 고객에 한해 제공되는 제휴 부가서비스입니다.
                                <br />※ 월 납입 미납 또는 구좌 중도 해약 시 익월부터 즉시 서비스 제공이 중단되거나 서비스 등급이 변경될 수 있습니다.
                            </p>
                        </div>
                    </div>
                </section>

                {/* 9. 소노그룹 멤버십 섹션 */}
                <section className="py-10 px-5 bg-white border-b border-[#e2e8f0]">
                    <p className="text-[11px] font-bold tracking-[0.18em] text-[#2563eb] uppercase">
                        SONO MEMBER MEMBERSHIP
                    </p>
                    <h2 className="mt-1.5 text-[22px] sm:text-[24px] font-black tracking-tight text-[#0f172a] leading-snug">
                        가입 후 회원 정상 유지기간 내 맘껏 누리는
                        <br />
                        소노아임레디 멤버십
                    </h2>
                    <ul className="mt-2.5 space-y-1 text-xs font-medium text-[#64748b]">
                        <li>• 행사(장례/전환) 시 가입일로부터 5년간 제공</li>
                        <li>• 멤버십 서비스는 당사 및 제휴사의 사정에 따라 축소 및 확대, 변경될 수 있습니다.</li>
                    </ul>

                    {/* 멤버십 카드 목업 */}
                    <div className="mt-4 w-full max-w-[290px] h-36 rounded-xl bg-gradient-to-br from-[#0c2340] to-[#1d3557] text-white p-4 flex flex-col justify-between shadow-md border border-white/10">
                        <div className="flex justify-between items-start">
                            <span className="text-sm font-black tracking-widest text-[#93c5fd]">
                                I&apos;m Ready
                            </span>
                            <span className="text-[10px] text-white/50 font-bold uppercase">
                                Membership
                            </span>
                        </div>
                        <div className="text-xs font-mono tracking-widest text-white/60">
                            •••• •••• •••• 4500
                        </div>
                        <div className="flex justify-between items-end">
                            <div className="text-[9px] font-bold text-white/40 tracking-wider">
                                SONO MEMBER CARD
                            </div>
                            <div className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center">
                                <div className="w-3 h-3 rounded-full bg-[#93c5fd]" />
                            </div>
                        </div>
                    </div>

                    {/* 6대 멤버십 카드 */}
                    <div className="mt-5 space-y-3.5">
                        {[
                            {
                                badge: "리조트/호텔",
                                partner: "소노호텔앤리조트 (구 대명리조트)",
                                title: "전국 소노호텔앤리조트 객실 우대",
                                subtitle:
                                    "전국 16개 지점 소노호텔앤리조트 객실을 할인 가격으로 이용 가능합니다.",
                                img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913144/benefit_list_bg01_ouicgo.jpg",
                                target: "회원 본인에 한해 이용 가능 (연 10박 제한, 양도 불가)",
                                method: "컨택센터(1588-8511) 또는 홈페이지 하단 [리조트 예약] 후 비수기 주중 이용",
                                period: "가입 시점부터 만기 시까지 비수기 주중 적용",
                                details: [
                                    "호텔 [패밀리 / 슈페리어] 객실 할인: 비수기 주중 이용 시 무기명 회원가 + 1만원 (일~목요일) / + 2만원 (금요일)",
                                    "리조트 [패밀리 / 스위트] 객실 할인: 비수기 주중 이용 시 무기명 회원가 + 1만원 (일~목요일) / + 2만원 (금요일)",
                                ],
                                note: "※ 전국 16개 지점 소노호텔앤리조트 객실을 할인 가격으로 이용 가능합니다.\n※ 멤버십 혜택은 당사 및 제휴사의 사정 및 시즌에 따라 변동 될 수 있습니다.\n※ 회원 본인 모바일 멤버십 카드, 신분증 지참 필수\n※ 리조트 사용의 경우 연 10박으로 제한되며, 회원 본인에 한해서만 이용이 가능합니다.\n※ 예약방법 : 당사 컨택센터(1588-8511) 또는 홈페이지 하단의 [리조트 예약] > 소노호텔앤리조트(구 대명리조트) 홈페이지를 통해 잔여 객실 확인 후 비수기 주중 객실만 예약 가능합니다.\n※ 리조트 객실 이용은 관련 법령에 의한 리조트 정회원 우선 예약 제도에 따라 이용이 제한될 수 있으며, 리조트 상황에 따라 객실은 조기 마감될 수 있습니다.\n※ 성수기 안내 : 여름 성수기 (7월 중순 ~ 8월 말), 겨울 성수기 (12월 중순 ~ 1월 말), 연휴, 휴일 전 일, 토요일은 예약이 제외됩니다.",
                            },
                            {
                                badge: "오션월드/워터파크",
                                partner: "비발디파크 오션월드",
                                title: "오션월드 & 워터파크 4계절 할인",
                                subtitle: "비발디파크 오션월드 및 전국 소노 아쿠아월드 할인 우대",
                                img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913537/benefit_list_bg02_wa1jzf.jpg",
                                target: "본인 포함 2인 할인 적용 (양도 불가)",
                                method: "매표소에서 소노아임레디 모바일 멤버십 바코드 제시",
                                period: "연중 상시 적용 (전 시즌)",
                                details: [
                                    "오션월드 / 오션어드벤처 할인 (최대 30% 우대 할인 혜택)",
                                    "오션플레이 할인 (최대 35% 우대 할인 혜택)",
                                ],
                                note: "※ 본인포함 2인, 연간 10회 이용 가능 (오션월드 / 오션어드벤처 / 오션플레이)\n※ 타 할인 쿠폰과 중복 적용은 불가합니다.\n※ 현장에서 멤버십 카드 제시 후 이용 가능합니다.\n※ 회원 본인 모바일 멤버십 카드, 신분증 지참 필수 (미지참 시, 우대 혜택이 적용되지 않습니다.)\n※ 멤버십 우대 혜택은 당사/제휴사의 사정 및 시즌에 따라 변동 될 수 있습니다.\n※ 소노호텔앤리조트 객실 예약은 투숙 예정일로부터 90일전부터 이용 가능합니다.\n※ 객실 이용 혜택은 소노아임레디와 제휴된 소노호텔앤리조트 사업장(호텔/리조트)에서 이용 가능하며, 사업장별 상황에 따라 확대 및 축소 될 수 있습니다.",
                            },
                            {
                                badge: "레저/부대시설",
                                partner: "비발디파크 레저 부대시설",
                                title: "비발디파크 레저 부대시설 우대",
                                subtitle: "골프 소노펠리체CC 그린피 및 전국 사우나 시설 할인 혜택",
                                img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913145/benefit_list_bg04_veb7an.jpg",
                                target: "회원 본인 (사우나는 본인 포함 2인 적용)",
                                method: "부대시설 결제 시 멤버십 바코드 또는 모바일 카드 제시",
                                period: "연간 이용 횟수 한도 내 상시 적용",
                                details: [
                                    "골프 소노펠리체CC 그린피 할인 (비발디파크 WEST / 델피노 CC 주중 그린피 10% 할인 - 회원본인, 연간 10회 이용 가능)",
                                    "소노호텔앤리조트 사우나 할인 (사우나 10% 우대 할인 - 소노캄 제주 35% 할인, 소노휴 양평 제외 - 본인포함 2인, 연간 10회 이용 가능)",
                                ],
                                note: "※ 현장에서 멤버십 카드 제시 후 이용 가능합니다.\n※ 회원 본인 모바일 멤버십 카드, 신분증 지참 필수 (미지참 시, 우대 혜택이 적용되지 않습니다.)\n※ 멤버십 우대 혜택은 당사/제휴사의 사정 및 시즌에 따라 변동 될 수 있습니다.\n※ 소노호텔앤리조트 객실 예약은 투숙 예정일로부터 90일전부터 이용 가능합니다.\n※ 객실 이용 혜택은 소노아임레디와 제휴된 소노호텔앤리조트 사업장(호텔/리조트)에서 이용 가능하며, 사업장별 상황에 따라 확대 및 축소 될 수 있습니다.",
                            },
                            {
                                badge: "스키/보드",
                                partner: "비발디파크 스키",
                                title: "비발디파크 스키 & 스노우보드 할인",
                                subtitle: "리프트 및 장비 렌탈 우대 할인 혜택",
                                img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913147/benefit_list_bg03_bmckql.jpg",
                                target: "본인 포함 2인까지 할인 혜택 적용",
                                method: "매표소에서 모바일 멤버십 카드 제시",
                                period: "스키장 동계 시즌 운영 기간 내 상시 적용",
                                details: [
                                    "비발디파크 스키 할인 (리프트 / 렌탈 최대 30% 우대 할인 혜택)",
                                ],
                                note: "※ 본인포함 2인, 연간 10회 이용 가능\n※ 현장에서 멤버십 카드 제시 후 이용 가능합니다.\n※ 회원 본인 모바일 멤버십 카드, 신분증 지참 필수 (미지참 시, 우대 혜택이 적용되지 않습니다.)\n※ 멤버십 우대 혜택은 당사/제휴사의 사정 및 시즌에 따라 변동 될 수 있습니다.\n※ 소노호텔앤리조트 객실 예약은 투숙 예정일로부터 90일전부터 이용 가능합니다.\n※ 객실 이용 혜택은 소노아임레디와 제휴된 소노호텔앤리조트 사업장(호텔/리조트)에서 이용 가능하며, 사업장별 상황에 따라 확대 및 축소 될 수 있습니다.",
                            },
                            {
                                badge: "헬스케어",
                                partner: "쥬비스 다이어트",
                                title: "쥬비스 다이어트 특별 우대 혜택",
                                subtitle: "감량부터 요요 관리까지 완벽하게 케어하는 쥬비스 다이어트",
                                img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913158/fileView_qxl4nr.png",
                                target: "소노아임레디 회원 본인 및 배우자, 직계가족",
                                method: "소노아임레디 회원 전용 쥬비스 상담 페이지를 통한 등록",
                                period: "가입 후 회원 유지 기간 내 횟수 제한 없이 제공",
                                details: [
                                    "소노아임레디 회원 전용 다이어트 프로그램 10% 추가 관리",
                                    "전문 컨설턴트의 1:1 맞춤 감량 및 요요 방지 코칭",
                                    "무리한 식단조절 없이 영양 밸런스 기반 푸드 케어",
                                ],
                                note: "* 주의사항: 타 이벤트 및 제휴 혜택과 중복 적용은 불가합니다.\n※ 행사(장례/전환) 시에도 가입일로부터 5년간 멤버십 서비스를 제공합니다.\n※ 멤버십서비스는 당사 및 제휴사의 사정에 따라 축소 및 확대, 변경될 수 있습니다.\n※ 멤버십 카드는 1회차 납입 후부터 홈페이지에서 조회가 가능합니다.\n※ 이름/생년월일/핸드폰번호가 동일한 경우에만 확인 가능합니다. (상품 가입이 본인 명의가 아닐 경우 확인 불가)\n※ 제휴사 이용 시 카드 사용자 확인을 위해 신분증이 필요할 수 있습니다.",
                            },
                            {
                                badge: "여가/레저",
                                partner: "삼양라운드힐",
                                title: "삼양라운드힐(구 삼양목장) 입장권 할인",
                                subtitle: "600만평 국내 최대의 유기초지목장, 푸른 초원에서의 힐링",
                                img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913154/fileView_rhh44m.jpg",
                                target: "회원 본인 및 동반 3인 적용 (총 4인 혜택)",
                                method: "삼양라운드힐 매표소에서 모바일 멤버십 카드와 신분증 제시",
                                period: "가입 후 회원 정상 유지기간 내 상시 적용",
                                details: [
                                    "입장권 대인/소인 무조건 2,000원 우대 할인 제공",
                                    "동반 3인까지 동일하게 동일 2,000원 할인 혜택",
                                    "청정 대관령 풍력발전기 및 양떼 목장 힐링 투어",
                                ],
                                note: "* 주의사항: 모바일 멤버십 카드 미지참 시 우대 적용이 불가능합니다.\n※ 행사(장례/전환) 시에도 가입일로부터 5년간 멤버십 서비스를 제공합니다.\n※ 멤버십서비스는 당사 및 제휴사의 사정에 따라 축소 및 확대, 변경될 수 있습니다.\n※ 멤버십 카드는 1회차 납입 후부터 홈페이지에서 조회가 가능합니다.\n※ 이름/생년월일/핸드폰번호가 동일한 경우에만 확인 가능합니다. (상품 가입이 본인 명의가 아닐 경우 확인 불가)\n※ 제휴사 이용 시 카드 사용자 확인을 위해 신분증이 필요할 수 있습니다.",
                            },
                        ].map((item, idx) => (
                            <div
                                key={idx}
                                className="bg-[#f8fafc] border border-[#dbe4f0] rounded-xl overflow-hidden"
                            >
                                <div className="relative aspect-[16/9] overflow-hidden">
                                    <span className="absolute top-2.5 left-2.5 bg-[#13294b]/85 text-white text-[10px] font-bold px-2 py-0.5 rounded z-10">
                                        {item.badge}
                                    </span>
                                    <img
                                        src={item.img}
                                        alt={item.title}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                                <div className="p-4">
                                    <p className="text-[11px] font-bold text-[#2563eb]">
                                        제휴사: {item.partner}
                                    </p>
                                    <h3 className="mt-0.5 text-[15px] font-black text-[#0f172a]">
                                        {item.title}
                                    </h3>
                                    <p className="mt-1 text-xs text-[#64748b] leading-relaxed">
                                        {item.subtitle}
                                    </p>
                                    <div className="mt-3 bg-white border border-[#e2e8f0] rounded-lg p-3 space-y-1.5 text-[11px] text-[#475569]">
                                        <div>
                                            <strong className="text-[#0f172a] mr-1.5">이용 대상</strong>
                                            {item.target}
                                        </div>
                                        <div>
                                            <strong className="text-[#0f172a] mr-1.5">이용 방법</strong>
                                            {item.method}
                                        </div>
                                        <div>
                                            <strong className="text-[#0f172a] mr-1.5">이용 기간</strong>
                                            {item.period}
                                        </div>
                                    </div>
                                    <div className="mt-3 space-y-1">
                                        {item.details.map((d, di) => (
                                            <p
                                                key={di}
                                                className="text-xs font-semibold text-[#0f172a] flex items-start gap-1.5"
                                            >
                                                <span className="text-[#2563eb] font-bold">✓</span>
                                                <span>{d}</span>
                                            </p>
                                        ))}
                                    </div>
                                    <p className="mt-3 pt-2.5 border-t border-[#e2e8f0] text-[10px] text-[#64748b] whitespace-pre-line leading-relaxed">
                                        {item.note}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* 리조트 예약 방법 */}
                    <div className="mt-7 pt-6 border-t border-[#e2e8f0]">
                        <h3 className="text-[17px] font-black text-[#0f172a]">
                            리조트 예약 방법
                        </h3>
                        <p className="mt-1 text-xs text-[#64748b] leading-relaxed">
                            소노호텔앤리조트 회원가입 및 개인정보 동의가 필요하며 객실요금 결제 시 예약이 완료됩니다.
                            <br />
                            제휴사 사정에 따라 예약가능 리조트는 사전 고지 없이 변경됩니다.
                        </p>
                        <div className="mt-4 grid grid-cols-2 gap-2.5">
                            {[
                                {
                                    step: "STEP 1",
                                    title: "소노아임레디 홈페이지 '개인정보 제공 동의하기' 동의 후 '소노호텔앤리조트 가기'",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913594/reserve_step_01_x5sksh.jpg",
                                },
                                {
                                    step: "STEP 2",
                                    title: "소노호텔앤리조트 My SONO → MENU → 회원권 연동",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913596/reserve_step_02_wk7wd2.jpg",
                                },
                                {
                                    step: "STEP 3",
                                    title: "라이프웨이 회원권 연동 클릭 후 연동",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913596/reserve_step_03_gjehmo.jpg",
                                },
                                {
                                    step: "STEP 4",
                                    title: "리조트 예약 및 결제",
                                    sub: "* 레디캐쉬로 결제 원할 시, 선 결제 후 리조트에서 결제수단 변경",
                                    img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785981110/reserve_step_04_eycfpo.jpg",
                                },
                            ].map((item, idx) => (
                                <div
                                    key={idx}
                                    className="bg-[#f8fafc] border border-[#dbe4f0] rounded-xl p-3 flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="aspect-square rounded-lg overflow-hidden bg-[#e2e8f0] mb-2">
                                            <img
                                                src={item.img}
                                                alt={item.step}
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                        <div className="text-[11px] font-black text-[#2563eb]">
                                            {item.step}
                                        </div>
                                        <p className="mt-1 text-[11px] font-bold text-[#0f172a] leading-snug">
                                            {item.title}
                                        </p>
                                    </div>
                                    {item.sub && (
                                        <p className="mt-1.5 text-[10px] text-[#64748b] leading-snug">
                                            {item.sub}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* 10. 소노아임레디몰 섹션 */}
                <section className="py-10 px-5 bg-[#f4f7fb] border-b border-[#e2e8f0]">
                    <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#dbe4f0]">
                        <div>
                            <h2 className="text-[22px] font-black text-[#0f172a]">
                                소노아임레디몰
                            </h2>
                            <p className="mt-0.5 text-xs text-[#64748b] font-semibold">
                                소노아임레디 회원을 위한 전용 프라이빗 쇼핑몰!
                            </p>
                        </div>
                        <a
                            href="https://www.imreadymall.com/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 bg-[#1d4ed8] text-white font-bold text-xs px-3 py-2 rounded-lg"
                        >
                            소노아임레디몰 바로가기 →
                        </a>
                    </div>

                    <div className="mt-5">
                        <img
                            src="https://github.com/jihoon3813-commits/img_sono/blob/main/computer_main.png?raw=true"
                            alt="소노아임레디몰 메인"
                            className="w-full h-auto rounded-lg"
                        />
                    </div>

                    <div className="mt-5 space-y-2.5">
                        {[
                            {
                                title: "매일 기다려지는 특가 상품과 이벤트",
                                desc: "타임딜, 릴레이딜부터 룰렛 이벤트까지! 매일 새로운 상품과 이벤트가 쏟아집니다.",
                            },
                            {
                                title: "신규 가입자 5,000원 쿠폰을!",
                                desc: "신규 가입 고객에게만 제공되는 혜택을 받아보세요. 필요한 상품을 더 합리적인 가격으로 경험해 보세요!",
                            },
                            {
                                title: "레디캐쉬로 연결되는 합리적인 소비",
                                desc: "소노아임레디몰에서 레디캐쉬를 활용해 보세요! 구매 부담은 줄이고, 풍부한 혜택을 받아보세요!",
                            },
                        ].map((b, i) => (
                            <div
                                key={i}
                                className="bg-white border border-[#dbe4f0] rounded-xl p-4"
                            >
                                <h3 className="text-sm font-black text-[#1d4ed8]">{b.title}</h3>
                                <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                                    {b.desc}
                                </p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* 11. 레디캐시 안내 */}
                <section className="py-9 px-5 bg-white border-b border-[#e2e8f0]">
                    <h3 className="text-[18px] font-black text-[#0f172a] mb-3.5">
                        레디캐시 안내
                    </h3>
                    <ul className="space-y-2 text-xs text-[#475569] leading-relaxed">
                        {[
                            "레디캐시는 회원님이 가입한 상품의 해약환급금 내에서 당사가 정한 기준 금액에 한 해 1원당 1캐시로 전환하여 사용 가능합니다.",
                            "레디캐시는 납입한 상품 금액에서 사용한 레디캐시 금액만큼 차감되며 상품 이용(장례 또는 전환 서비스) 시, 사용한 레디캐시 금액만큼 추가 금액이 발생합니다.",
                            "레디캐시의 환불은 취소 완료일로부터 3영업일 이내 사용한 레디캐시 금액만큼 환불됩니다.",
                            "제휴 상황에 따라 일부 서비스는 변동될 수 있습니다. 자세한 내용은 공식 홈페이지 제휴 서비스 페이지를 참고하시기 바랍니다.",
                            "고객님께서 가입한 상품에 따라 레디캐시 발생 시점 및 금액은 상이할 수 있습니다.",
                        ].map((text, i) => (
                            <li key={i} className="flex items-start gap-2">
                                <span className="mt-1.5 w-1.5 h-1.5 rounded-sm bg-[#2563eb] shrink-0" />
                                <span>{text}</span>
                            </li>
                        ))}
                    </ul>
                </section>

                {/* 12. 중요정보 고지사항 */}
                <section className="py-9 px-5 bg-[#f4f7fb] border-b border-[#e2e8f0]">
                    <h2 className="text-[18px] font-black text-[#0f172a] text-center mb-4">
                        중요정보 고지사항
                    </h2>
                    <div className="space-y-3">
                        <div className="bg-white border border-[#dbe4f0] rounded-xl p-4">
                            <h3 className="text-xs font-black text-[#2563eb] mb-2">
                                ■ 환급기준 및 환급시기
                            </h3>
                            <ul className="space-y-1 text-xs text-[#475569] leading-relaxed">
                                <li>• 중도해약에 대한 환급 기준은 상조서비스 약관 규정에 의해 공정하게 환급됩니다.</li>
                                <li>• 환급금은 해약 신청서 완료일로부터 3영업일 이내에 수령하실 수 있습니다.</li>
                            </ul>
                        </div>

                        <div className="bg-white border border-[#dbe4f0] rounded-xl p-4">
                            <h3 className="text-xs font-black text-[#2563eb] mb-2">
                                ■ 총 고객환급의무액 및 자산 현황{" "}
                                <span className="text-[11px] font-medium text-[#64748b]">
                                    (2025년 12월말 기준)
                                </span>
                            </h3>
                            <div className="grid grid-cols-2 gap-2 bg-[#f4f7fb] border border-[#dbe4f0] rounded-lg p-3 mb-2">
                                <div>
                                    <p className="text-[10px] font-bold text-[#64748b]">
                                        총 고객환급의무액
                                    </p>
                                    <p className="text-xs font-black text-[#1d4ed8] mt-0.5">
                                        1,129,868,124천원
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold text-[#64748b]">
                                        상조 관련 자산
                                    </p>
                                    <p className="text-xs font-black text-[#1d4ed8] mt-0.5">
                                        1,230,275,029천원
                                    </p>
                                </div>
                            </div>
                            <p className="text-[11px] text-[#64748b]">
                                (주)소노스테이션은 성지회계법인의 공인회계사를 통해 외부 회계감사를 받고 있습니다.
                            </p>
                        </div>

                        <div className="bg-white border border-[#dbe4f0] rounded-xl p-4">
                            <h3 className="text-xs font-black text-[#2563eb] mb-2">
                                ■ 고객 불입금 관리방법
                            </h3>
                            <p className="text-xs text-[#475569] leading-relaxed">
                                [할부거래에 관한 법률] 제18조에 의거 선불식 할부거래업 등록을 완료하였으며, 동법 제27조에 따라 고객 불입금의 50%는 상조보증공제조합과의 소비자피해보상 공제계약을 통해 안전하게 보관됩니다.
                            </p>
                        </div>

                        <div className="bg-white border border-[#dbe4f0] rounded-xl p-4">
                            <h3 className="text-xs font-black text-[#2563eb] mb-2">
                                ■ 소비자 유의사항
                            </h3>
                            <ul className="space-y-1 text-xs text-[#475569] leading-relaxed">
                                <li>• 장의차량 운행 시 발생되는 도로 통행료 및 주차비 등은 고객 부담입니다.</li>
                                <li>• 장례식장 임대료 및 접객용 음식료 등은 상품 기본 구성에서 제외됩니다.</li>
                                <li>• 회비 납입 도중 행사 발생 시, 할인 전까지 잔여 회비를 일시납 하셔야 합니다.</li>
                            </ul>
                        </div>
                    </div>
                </section>

                {/* 13. 최종 CTA 섹션 */}
                <section className="py-10 px-5 bg-gradient-to-br from-[#13294b] to-[#1e3a6d] text-white text-center">
                    <h2 className="text-[22px] font-black leading-tight">
                        더 해피 450 ONE으로
                        <br />
                        어디에서도 볼 수 없는
                        <br />
                        혜택을 받아가세요
                    </h2>
                    <p className="mt-2.5 text-xs text-white/80 leading-relaxed">
                        본 상품은 소노 아임레디와 제휴한 제휴사 회원에게만 제공하는 혜택이 포함되어 있습니다.
                    </p>
                    {partnerMode && (
                        <div className="mt-5">
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(true)}
                                className="w-full py-3.5 px-5 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-white font-bold text-sm shadow-md cursor-pointer transition-colors"
                            >
                                {ctaText} →
                            </button>
                        </div>
                    )}
                </section>

                <LandingGiftBottom
                    state={giftState}
                    onApplyWithGift={(gift) => {
                        giftState.setSelectedGiftId(gift._id);
                        setIsModalOpen(true);
                    }}
                />

                <Footer partnerMode={partnerMode} compact />
            </div>

            <LandingGiftOverlays
                state={giftState}
                onApplyWithGift={(gift) => {
                    giftState.setSelectedGiftId(gift._id);
                    setIsModalOpen(true);
                }}
            />

            {/* 하단 플로팅 빠른 상담 신청 바 */}
            {!isModalOpen && (
                <div className="fixed bottom-3.5 left-0 right-0 z-40 flex justify-center px-3 pointer-events-none">
                    <div className="pointer-events-auto flex items-center gap-2 bg-[#13294b]/95 backdrop-blur-md text-white px-3.5 py-2.5 rounded-xl shadow-xl border border-[#3b82f6]/40">
                        {formattedPhone && (
                            <div className="flex items-center gap-1.5">
                                <a
                                    href={`tel:${rawPhone}`}
                                    className="px-2.5 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-bold"
                                >
                                    전화
                                </a>
                                <a
                                    href={`sms:${rawPhone}`}
                                    className="px-2.5 py-1.5 rounded-md bg-sky-600 text-white text-xs font-bold"
                                >
                                    문자
                                </a>
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(true)}
                            className="flex items-center gap-2 px-3 py-1 font-bold text-xs sm:text-sm cursor-pointer"
                        >
                            <span className="inline-block w-2 h-2 rounded-full bg-[#60a5fa] animate-pulse" />
                            <span>더 해피 450 ONE 지금 상담받기</span>
                            <span className="text-[#93c5fd] font-black">→</span>
                        </button>
                    </div>
                </div>
            )}

            {/* 하이브리드 전환 서비스 모달 */}
            {selectedHybrid &&
                (() => {
                    const detail = hybridDetails[selectedHybrid];
                    if (!detail) return null;
                    const filteredHybridItems = (hybridItems || []).filter((subItem) => {
                        if (hybridStatusFilter === "전체") return true;
                        const isClosed =
                            subItem.status &&
                            (subItem.status === "접수마감" ||
                                subItem.status === "마감" ||
                                subItem.status.includes("마감"));
                        if (hybridStatusFilter === "접수마감") return isClosed;
                        if (hybridStatusFilter === "접수중") return !isClosed;
                        return true;
                    });

                    return (
                        <div
                            className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/55 backdrop-blur-sm p-3"
                            onClick={() => setSelectedHybrid(null)}
                        >
                            <div
                                className="relative bg-white text-[#0f172a] w-full max-w-[680px] max-h-[90vh] rounded-xl overflow-hidden shadow-2xl flex flex-col border border-[#dbe4f0]"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="bg-[#f4f7fb] border-b border-[#e2e8f0] px-4 py-3 flex justify-between items-center shrink-0">
                                    <div className="flex items-center gap-2">
                                        <span className="bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe] text-[10px] font-bold px-2 py-0.5 rounded">
                                            {selectedHybrid === "쉼케어" ? "장지 시설" : selectedHybrid} 하이브리드 전환
                                        </span>
                                        <span className="text-xs font-semibold text-[#64748b]">
                                            100% 가치 대체 서비스
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedHybrid(null)}
                                        className="p-1 text-[#64748b] hover:text-[#0f172a] cursor-pointer"
                                        aria-label="닫기"
                                    >
                                        ✕
                                    </button>
                                </div>

                                <div className="p-4 space-y-4 overflow-y-auto flex-grow">
                                    <div className="aspect-[16/10] rounded-lg overflow-hidden bg-[#f1f5f9]">
                                        <img
                                            src={detail.img}
                                            alt={detail.title}
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-[#2563eb]">
                                            {detail.subtitle}
                                        </p>
                                        <h3 className="text-lg font-black mt-0.5">{detail.title}</h3>
                                        <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">
                                            {detail.desc}
                                        </p>
                                    </div>
                                    <div className="bg-[#f4f7fb] border border-[#dbe4f0] rounded-lg p-3.5">
                                        <h4 className="text-xs font-black text-[#1d4ed8] mb-2">
                                            주요 핵심 포함사항
                                        </h4>
                                        <ul className="space-y-1 text-xs font-semibold text-[#334155]">
                                            {detail.highlights.map((hl, i) => (
                                                <li key={i} className="flex items-center gap-2">
                                                    <span className="text-[#2563eb]">✓</span>
                                                    <span>{hl}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                    <div className="border border-[#e2e8f0] rounded-lg overflow-hidden text-xs">
                                        {[
                                            ["이용 가능 상품", detail.guide.available],
                                            ["이용 조건", detail.guide.conditions],
                                            ["추가 비용 안내", detail.guide.fees],
                                            ["신청 방법", detail.guide.method],
                                        ].map(([k, v], i) => (
                                            <div
                                                key={i}
                                                className={`flex ${i > 0 ? "border-t border-[#e2e8f0]" : ""}`}
                                            >
                                                <div className="w-28 shrink-0 bg-[#f8fafc] p-2.5 font-bold text-[#475569]">
                                                    {k}
                                                </div>
                                                <div className="p-2.5 font-medium text-[#0f172a]">
                                                    {v}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {isLoadingItems ? (
                                        <div className="py-5 text-center text-xs font-semibold text-[#64748b]">
                                            실시간 전환 가능 상품을 불러오는 중입니다...
                                        </div>
                                    ) : (
                                        filteredHybridItems.length > 0 && (
                                            <div className="space-y-2.5 pt-2 border-t border-[#e2e8f0]">
                                                <div className="flex items-center justify-between">
                                                    <h4 className="text-sm font-black">
                                                        전환 가능 상품 목록 ({filteredHybridItems.length}개)
                                                    </h4>
                                                    <div className="flex gap-1.5 text-[11px] font-bold">
                                                        {(["전체", "접수중", "접수마감"] as const).map(
                                                            (st) => (
                                                                <button
                                                                    key={st}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setHybridStatusFilter(st)
                                                                    }
                                                                    className={`cursor-pointer ${
                                                                        hybridStatusFilter === st
                                                                            ? "text-[#2563eb] underline"
                                                                            : "text-[#64748b]"
                                                                    }`}
                                                                >
                                                                    {st}
                                                                </button>
                                                            )
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="space-y-2">
                                                    {filteredHybridItems.map((subItem, subIdx) => (
                                                        <a
                                                            key={subIdx}
                                                            href={
                                                                subItem.link ||
                                                                `https://www.sonoimready.com/front/sc/chgServList?prdctCd=${encodeURIComponent(
                                                                    selectedHybrid || ""
                                                                )}`
                                                            }
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="block bg-[#f8fafc] border border-[#dbe4f0] rounded-lg p-3"
                                                        >
                                                            <div className="font-bold text-xs text-[#0f172a]">
                                                                {subItem.name}
                                                            </div>
                                                            <div className="text-[11px] text-[#64748b] mt-0.5 line-clamp-1">
                                                                {subItem.desc}
                                                            </div>
                                                            <div className="flex justify-between items-center mt-1.5 text-xs font-bold text-[#2563eb]">
                                                                <span>{subItem.price}</span>
                                                                <span className="text-[10px] text-[#64748b]">
                                                                    {subItem.status}
                                                                </span>
                                                            </div>
                                                        </a>
                                                    ))}
                                                </div>
                                            </div>
                                        )
                                    )}
                                </div>

                                <div className="bg-[#f4f7fb] border-t border-[#e2e8f0] px-4 py-3 flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedHybrid(null)}
                                        className="flex-1 py-2.5 rounded-lg bg-white border border-[#dbe4f0] text-xs font-bold cursor-pointer"
                                    >
                                        닫기
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedHybrid(null);
                                            setIsModalOpen(true);
                                        }}
                                        className="flex-1 py-2.5 rounded-lg bg-[#1d4ed8] text-white text-xs font-bold cursor-pointer"
                                    >
                                        빠른 상담 신청하기
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })()}

            {/* 자동이체 변경 안내 모달 */}
            {isTransferModalOpen && (
                <div
                    className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-3"
                    onClick={() => setIsTransferModalOpen(false)}
                >
                    <div
                        className="relative bg-white text-[#0f172a] w-full max-w-[500px] rounded-xl p-5 shadow-2xl max-h-[90vh] overflow-y-auto border border-[#dbe4f0]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex justify-between items-center pb-3 border-b border-[#e2e8f0]">
                            <h3 className="text-lg font-black">자동이체 변경 안내</h3>
                            <button
                                type="button"
                                onClick={() => setIsTransferModalOpen(false)}
                                className="text-[#64748b] font-bold cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="mt-4 space-y-4 text-xs">
                            <div className="bg-[#f4f7fb] p-3.5 rounded-lg border border-[#dbe4f0] font-semibold">
                                카드 발급 후 반드시 아래 방법 중 하나를 선택하여{" "}
                                <span className="text-[#2563eb] font-bold underline">
                                    결제수단을 해당 제휴카드로 변경
                                </span>
                                하셔야 할인 혜택이 적용됩니다.
                            </div>
                            <div>
                                <h4 className="font-black text-sm mb-1">방법 01. 고객센터 전화 신청</h4>
                                <p className="text-[#475569]">
                                    소노아임레디 고객센터{" "}
                                    <a
                                        href="tel:1588-8511"
                                        className="text-[#1d4ed8] font-black underline"
                                    >
                                        1588-8511
                                    </a>{" "}
                                    연결 후 상담원을 통해 결제 카드 변경을 요청하세요.
                                </p>
                            </div>
                            <div>
                                <h4 className="font-black text-sm mb-1">방법 02. 공식 홈페이지 직접 변경</h4>
                                <p className="text-[#475569] mb-2">
                                    로그인 &gt; My아임레디 &gt; 결제수단 관리 &gt; 결제수단 변경 버튼을 선택하세요.
                                </p>
                                <a
                                    href="https://www.sonoimready.com/front/login/login"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-block bg-[#1d4ed8] text-white font-bold px-4 py-2 rounded-lg"
                                >
                                    마이페이지 바로가기 →
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <InquiryModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                partnerName={partnerName}
                partnerId={partnerId}
                productType="happy450"
                initialUnit="1"
                showProductSelect={false}
                isPremiumMallMode={isPremiumMallMode}
                isMilipassEvent={!isNewLanding}
                landingKey={landingKey}
                variant="drawer"
                gifts={giftState.gifts}
                selectedGiftId={giftState.selectedGiftId}
                onSelectGiftId={giftState.setSelectedGiftId}
            />
        </div>
    );
}
