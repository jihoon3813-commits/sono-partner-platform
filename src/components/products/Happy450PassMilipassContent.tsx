"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import InquiryModal from "@/components/InquiryModal";
import {
    LandingGiftBottom,
    LandingGiftOverlays,
    LandingGiftTop,
    useLandingGiftEvent,
} from "./LandingGiftWidgets";
import "./happy450-pass.css";

interface Happy450PassMilipassContentProps {
    landingKey?: string;
    partnerMode?: boolean;
    partnerUrl?: string;
    partnerName?: string;
    partnerId?: string;
    partnerPhone?: string;
    pointInfo?: string;
    isPremiumMallMode?: boolean;
}

const SERVICE_EXAMPLES: Array<[string, string]> = [
    ["웨딩", "예식 날짜를 정했다면 제휴 스튜디오, 드레스, 메이크업 구성을 비교해 보세요."],
    ["여행", "휴가 일정에 맞는 국내외 패키지나 가족 맞춤 여행을 상담해 보세요."],
    ["크루즈", "부모님 기념일 여행으로 크루즈 항로와 선실 구성을 알아보세요."],
    ["골프", "동료와 떠날 골프 여행에 라운드와 숙박을 함께 구성할 수 있어요."],
    ["어학연수", "자녀의 방학에 맞춰 해외 어학연수와 기숙 캠프 일정을 비교해 보세요."],
    ["쇼핑", "혼수로 필요한 가전이나 패션 잡화를 제휴 상품에서 골라 보세요."],
    ["리빙", "근무지가 바뀌어 이사할 때 이사 서비스와 가구 구성을 알아보세요."],
    ["장지 시설", "봉안당과 수목장 등 가족에게 맞는 추모시설을 상담할 수 있어요."],
];

const COST_ITEMS: Array<{ icon: string; name: string; initial: number; max: number }> = [
    { icon: "bowl", name: "식사·간식비", initial: 10, max: 40 },
    { icon: "cart", name: "PX 생필품·장보기", initial: 10, max: 40 },
    { icon: "car", name: "휴가·외출 주유비", initial: 5, max: 35 },
    { icon: "mobile", name: "휴대폰 통신비", initial: 9, max: 25 },
];

const INITIAL_COSTS = COST_ITEMS.map((c) => c.initial);

const BOOKING_SCENES = ["회원 연동", "객실 조회", "요금 확인", "예약 완료"] as const;
const ADVANCE_LABELS = [
    "객실 조회해 보기",
    "선택한 날짜의 우대 요금 보기",
    "결제 후 예약 완료 화면 보기",
    "처음부터 다시 보기",
] as const;
const BOOKING_DATES = ["4.13 (화) – 4.14 (수)", "4.16 (금) – 4.17 (토)"] as const;

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

function calcPlan(count: 1 | 3, spendMan: number) {
    const base = count * 18000;
    const off = spendMan >= 70 ? 17000 : spendMan >= 30 ? 12000 : 0;
    return {
        base,
        off,
        net: base - off,
        totalMan: (base * 250) / 10000,
    };
}

export default function Happy450PassMilipassContent({
    landingKey = "happy450-pass",
    partnerName = "",
    partnerId = "",
    isPremiumMallMode = false,
}: Happy450PassMilipassContentProps) {
    const giftState = useLandingGiftEvent(landingKey);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // 8 conversion services
    const [serviceIndex, setServiceIndex] = useState(0);

    // Plan comparison & card spend calculator
    const [units, setUnits] = useState<1 | 3>(1);
    const [costs, setCosts] = useState<number[]>(INITIAL_COSTS);
    const [planAnimTick, setPlanAnimTick] = useState(0);
    const billRef = useRef<HTMLDivElement>(null);
    const unit1Ref = useRef<HTMLButtonElement>(null);
    const unit3Ref = useRef<HTMLButtonElement>(null);

    // Booking interactive tour
    const [bookingStage, setBookingStage] = useState(0);
    const [bookingDay, setBookingDay] = useState<0 | 1>(0);
    const [bookingAuto, setBookingAuto] = useState(false);
    const bookingPlayedRef = useRef(false);
    const bookingTimerRef = useRef<number | null>(null);
    const bookingRef = useRef<HTMLDivElement>(null);
    const bookingStageRef = useRef(0);
    bookingStageRef.current = bookingStage;

    // Hero carousel
    const [heroIndex, setHeroIndex] = useState<0 | 1>(0);
    const [heroRunning, setHeroRunning] = useState(true);
    const [heroLightPaused, setHeroLightPaused] = useState(false);
    const [heroVisible, setHeroVisible] = useState(true);
    const [heroStatusText, setHeroStatusText] = useState("");
    const [isDraggingHero, setIsDraggingHero] = useState(false);
    const [docHidden, setDocHidden] = useState(false);
    const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

    const heroRegionRef = useRef<HTMLElement>(null);
    const carouselRef = useRef<HTMLDivElement>(null);
    const copyPaneRef = useRef<HTMLDivElement>(null);
    const photoPaneRef = useRef<HTMLDivElement>(null);
    const heroBtnRef = useRef<HTMLButtonElement>(null);
    const planAskRef = useRef<HTMLButtonElement>(null);
    const lastBtnRef = useRef<HTMLButtonElement>(null);
    const plansRef = useRef<HTMLElement>(null);
    const perksRef = useRef<HTMLElement>(null);
    const finalRef = useRef<HTMLElement>(null);
    const stickyBarRef = useRef<HTMLDivElement>(null);
    const heroControlsRef = useRef<Array<HTMLButtonElement | null>>([null, null]);

    const heroAlarmRef = useRef<number | null>(null);
    const heroIndexRef = useRef<0 | 1>(0);
    heroIndexRef.current = heroIndex;
    const heroRunningRef = useRef(true);
    heroRunningRef.current = heroRunning;
    const heroVisibleRef = useRef(true);
    heroVisibleRef.current = heroVisible;
    const docHiddenRef = useRef(false);
    docHiddenRef.current = docHidden;
    const modalOpenRef = useRef(false);
    modalOpenRef.current = isModalOpen;
    const reducedRef = useRef(false);
    reducedRef.current = prefersReducedMotion;
    const dragRef = useRef<{
        id: number;
        x: number;
        y: number;
        start: number;
        offset: number;
        side: -1 | 1;
        matched: boolean;
    } | null>(null);

    // Sticky CTA visibility
    const [stickyVisible, setStickyVisible] = useState(false);
    const [stickyOnNavy, setStickyOnNavy] = useState(false);

    // Sync query params (?units=3, ?hero=2) on client mount only to avoid hydration mismatch
    const applyHeroPaint = useCallback((current: 0 | 1, offset: number, side: -1 | 1, animate: boolean) => {
        const panes = [copyPaneRef.current, photoPaneRef.current];
        const activePane = panes[current];
        const otherPane = panes[1 - current];
        const transition =
            animate && !reducedRef.current ? "transform .46s cubic-bezier(.21,.71,.22,1)" : "none";
        if (activePane) {
            activePane.style.transition = transition;
            activePane.style.transform = `translate3d(${offset}%,0,0)`;
        }
        if (otherPane) {
            otherPane.style.transition = transition;
            otherPane.style.transform = `translate3d(${offset - side * 100}%,0,0)`;
        }
    }, []);

    const scheduleHero = useCallback(() => {
        if (heroAlarmRef.current !== null) {
            window.clearTimeout(heroAlarmRef.current);
            heroAlarmRef.current = null;
        }
        const canRun =
            heroRunningRef.current &&
            heroVisibleRef.current &&
            !docHiddenRef.current &&
            !modalOpenRef.current &&
            !dragRef.current &&
            !carouselRef.current?.matches(":focus-visible");
        if (canRun) {
            heroAlarmRef.current = window.setTimeout(() => {
                if (
                    heroRunningRef.current &&
                    heroVisibleRef.current &&
                    !docHiddenRef.current &&
                    !modalOpenRef.current &&
                    !dragRef.current &&
                    !carouselRef.current?.matches(":focus-visible")
                ) {
                    const next = (1 - heroIndexRef.current) as 0 | 1;
                    applyHeroPaint(heroIndexRef.current, 0, -1, false);
                    void carouselRef.current?.offsetWidth;
                    applyHeroPaint(heroIndexRef.current, -100, -1, true);
                    heroIndexRef.current = next;
                    setHeroIndex(next);
                    setHeroLightPaused(false);
                }
            }, 7000);
        }
    }, [applyHeroPaint]);

    const moveHero = useCallback(
        (to: 0 | 1, side: -1 | 1, manual = false, from = 0) => {
            if (manual) {
                heroRunningRef.current = false;
                setHeroRunning(false);
            }
            const changed = to !== heroIndexRef.current;
            applyHeroPaint(heroIndexRef.current, from, side, false);
            void carouselRef.current?.offsetWidth;
            applyHeroPaint(heroIndexRef.current, changed ? side * 100 : 0, side, true);
            heroIndexRef.current = to;
            setHeroIndex(to);
            if (changed) setHeroLightPaused(false);
            if (manual && changed) {
                setHeroStatusText(to === 0 ? "첫 번째 화면, 납입금과 혜택" : "두 번째 화면, 장례와 웨딩");
            }
        },
        [applyHeroPaint]
    );

    const stopHeroRotation = useCallback(() => {
        heroRunningRef.current = false;
        setHeroRunning(false);
        if (heroAlarmRef.current !== null) {
            window.clearTimeout(heroAlarmRef.current);
            heroAlarmRef.current = null;
        }
    }, []);

    // Initialize reduced motion, query params, visibility listeners
    useEffect(() => {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        reducedRef.current = mq.matches;
        setPrefersReducedMotion(mq.matches);
        if (mq.matches) {
            heroRunningRef.current = false;
            setHeroRunning(false);
        }

        const params = new URLSearchParams(window.location.search);
        if (params.get("units") === "3") {
            setUnits(3);
        }
        const initialHero: 0 | 1 = params.get("hero") === "2" ? 1 : 0;
        heroIndexRef.current = initialHero;
        setHeroIndex(initialHero);
        applyHeroPaint(initialHero, 0, initialHero === 1 ? 1 : -1, false);

        const onMotionChange = (e: MediaQueryListEvent) => {
            reducedRef.current = e.matches;
            setPrefersReducedMotion(e.matches);
            if (e.matches) {
                stopHeroRotation();
                if (bookingTimerRef.current !== null) {
                    window.clearTimeout(bookingTimerRef.current);
                    bookingTimerRef.current = null;
                }
                setBookingAuto(false);
            }
        };
        const onVisibility = () => {
            const hidden = document.hidden;
            docHiddenRef.current = hidden;
            setDocHidden(hidden);
            if (hidden) {
                if (bookingTimerRef.current !== null) {
                    window.clearTimeout(bookingTimerRef.current);
                    bookingTimerRef.current = null;
                }
                setBookingAuto(false);
            }
        };

        mq.addEventListener?.("change", onMotionChange);
        document.addEventListener("visibilitychange", onVisibility);

        let heroObs: IntersectionObserver | null = null;
        if ("IntersectionObserver" in window && carouselRef.current) {
            heroObs = new IntersectionObserver(
                ([entry]) => {
                    const visible = entry.intersectionRatio >= 0.48;
                    heroVisibleRef.current = visible;
                    setHeroVisible(visible);
                },
                { threshold: [0, 0.48, 1] }
            );
            heroObs.observe(carouselRef.current);
        }

        return () => {
            mq.removeEventListener?.("change", onMotionChange);
            document.removeEventListener("visibilitychange", onVisibility);
            heroObs?.disconnect();
            if (heroAlarmRef.current !== null) {
                window.clearTimeout(heroAlarmRef.current);
            }
        };
    }, [applyHeroPaint, stopHeroRotation]);

    // Re-schedule hero auto-rotation whenever relevant state changes
    useEffect(() => {
        scheduleHero();
        return () => {
            if (heroAlarmRef.current !== null) {
                window.clearTimeout(heroAlarmRef.current);
                heroAlarmRef.current = null;
            }
        };
    }, [heroIndex, heroRunning, heroVisible, docHidden, isModalOpen, prefersReducedMotion, scheduleHero]);

    // Booking tour helpers
    const stopBooking = useCallback(() => {
        if (bookingTimerRef.current !== null) {
            window.clearTimeout(bookingTimerRef.current);
            bookingTimerRef.current = null;
        }
        setBookingAuto(false);
    }, []);

    const startBookingAuto = useCallback(() => {
        bookingPlayedRef.current = true;
        if (bookingTimerRef.current !== null) {
            window.clearTimeout(bookingTimerRef.current);
            bookingTimerRef.current = null;
        }
        if (bookingStageRef.current === 3) {
            setBookingStage(0);
            bookingStageRef.current = 0;
        }
        setBookingAuto(true);

        const tick = () => {
            bookingTimerRef.current = window.setTimeout(() => {
                const next = bookingStageRef.current + 1;
                if (next <= 3) {
                    bookingStageRef.current = next;
                    setBookingStage(next);
                }
                if (next >= 3) {
                    bookingTimerRef.current = null;
                    setBookingAuto(false);
                } else {
                    tick();
                }
            }, 4200);
        };
        tick();
    }, []);

    useEffect(() => {
        if (!("IntersectionObserver" in window) || !bookingRef.current) return;
        const obs = new IntersectionObserver(
            ([entry]) => {
                if (
                    entry.intersectionRatio >= 0.72 &&
                    !bookingPlayedRef.current &&
                    !reducedRef.current &&
                    !document.hidden &&
                    !modalOpenRef.current
                ) {
                    startBookingAuto();
                }
                if (entry.intersectionRatio < 0.35) {
                    stopBooking();
                }
            },
            { threshold: [0, 0.35, 0.72] }
        );
        obs.observe(bookingRef.current);
        return () => {
            obs.disconnect();
            if (bookingTimerRef.current !== null) {
                window.clearTimeout(bookingTimerRef.current);
            }
        };
    }, [startBookingAuto, stopBooking]);

    // Sticky CTA dock listener
    useEffect(() => {
        const dock = () => {
            const heroBtn = heroBtnRef.current;
            const planAsk = planAskRef.current;
            const lastBtn = lastBtnRef.current;
            const plans = plansRef.current;
            const perks = perksRef.current;
            const finalEl = finalRef.current;
            if (!heroBtn || !planAsk || !lastBtn || !plans || !perks || !finalEl) return;

            const nearBottom = (el: HTMLElement) => {
                const rect = el.getBoundingClientRect();
                return rect.top < window.innerHeight - 5 && rect.bottom > window.innerHeight * 0.45;
            };
            const show =
                heroBtn.getBoundingClientRect().bottom < 5 &&
                !nearBottom(planAsk) &&
                !nearBottom(lastBtn);
            setStickyVisible(show);

            if (show) {
                const barH = stickyBarRef.current?.offsetHeight || 74;
                const top = window.innerHeight - barH;
                const planBounds = plans.getBoundingClientRect();
                const onPlans = planBounds.top < top && planBounds.bottom > top;
                const onPerksOrFinal =
                    perks.getBoundingClientRect().top < top &&
                    finalEl.getBoundingClientRect().bottom > top;
                setStickyOnNavy(onPlans || onPerksOrFinal);
            }
        };
        window.addEventListener("scroll", dock, { passive: true });
        window.addEventListener("resize", dock);
        dock();
        return () => {
            window.removeEventListener("scroll", dock);
            window.removeEventListener("resize", dock);
        };
    }, []);

    // Plan change helper
    const handleChangeUnit = useCallback((value: 1 | 3) => {
        setUnits((prev) => {
            if (prev !== value) {
                setPlanAnimTick((t) => t + 1);
            }
            return value;
        });
    }, []);

    // Retrigger animation class cleanly
    useEffect(() => {
        if (planAnimTick === 0 || !billRef.current) return;
        const panel = billRef.current;
        panel.classList.remove("planChanged");
        void panel.offsetWidth;
        panel.classList.add("planChanged");
    }, [planAnimTick]);

    const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
        e.preventDefault();
        const next: 1 | 3 = e.key === "Home" ? 1 : e.key === "End" ? 3 : ((4 - units) as 1 | 3);
        handleChangeUnit(next);
        (next === 1 ? unit1Ref.current : unit3Ref.current)?.focus();
    };

    // Open Inquiry Modal
    const openForm = useCallback(() => {
        stopBooking();
        stopHeroRotation();
        setIsModalOpen(true);
    }, [stopBooking, stopHeroRotation]);

    // Hero pointer drag handlers
    const handleHeroPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (dragRef.current || !e.isPrimary || e.button !== 0) return;
        dragRef.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            start: e.timeStamp,
            offset: 0,
            side: -1,
            matched: false,
        };
        carouselRef.current?.setPointerCapture(e.pointerId);
        scheduleHero();
    };

    const handleHeroPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        if (!drag || e.pointerId !== drag.id || !carouselRef.current) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (!drag.matched) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
            if (Math.abs(dy) >= Math.abs(dx)) {
                dragRef.current = null;
                scheduleHero();
                return;
            }
            drag.matched = true;
            setIsDraggingHero(true);
        }
        drag.side = dx < 0 ? -1 : 1;
        drag.offset = Math.max(-100, Math.min(100, (dx / carouselRef.current.clientWidth) * 100));
        applyHeroPaint(heroIndexRef.current, drag.offset, drag.side, false);
    };

    const handleHeroPointerFinish = (e: React.PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        if (!drag || e.pointerId !== drag.id || !carouselRef.current) return;
        dragRef.current = null;
        setIsDraggingHero(false);
        if (!drag.matched) {
            scheduleHero();
            return;
        }
        const px = Math.abs((drag.offset * carouselRef.current.clientWidth) / 100);
        const change =
            e.type === "pointerup" &&
            (Math.abs(drag.offset) > 15 || (px > 24 && px / Math.max(e.timeStamp - drag.start, 1) > 0.32));
        moveHero(
            change ? ((1 - heroIndexRef.current) as 0 | 1) : heroIndexRef.current,
            drag.side,
            change,
            drag.offset
        );
    };

    const handleHeroKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
        if (e.altKey || e.metaKey || e.ctrlKey || e.repeat || !["ArrowRight", "ArrowLeft"].includes(e.key)) {
            return;
        }
        const target = e.target as Node;
        const insideCarousel = carouselRef.current?.contains(target);
        const insideNav = heroControlsRef.current.some((btn) => btn === target);
        if (!insideCarousel && !insideNav) return;
        e.preventDefault();
        const next = (1 - heroIndexRef.current) as 0 | 1;
        moveHero(next, e.key === "ArrowRight" ? -1 : 1, true);
        if (insideNav) {
            heroControlsRef.current[next]?.focus({ preventScroll: true });
        }
    };

    // Computed financial values
    const spendMan = useMemo(() => costs.reduce((sum, x) => sum + x, 0), [costs]);
    const plan1 = useMemo(() => calcPlan(1, spendMan), [spendMan]);
    const plan3 = useMemo(() => calcPlan(3, spendMan), [spendMan]);
    const currentPlan = units === 1 ? plan1 : plan3;
    const isOne = units === 1;
    const totalPriceLabel = `${currentPlan.totalMan.toLocaleString("ko-KR")}만 원`;
    const spendLabel = spendMan ? `${spendMan}만 원` : "0원";
    const isCopyLit =
        heroIndex === 0 && heroVisible && !docHidden && !isModalOpen && !prefersReducedMotion && !heroLightPaused;

    return (
        <div className="mpPage">
            <main className="mpLanding" id="mp-landing">
                {/* Inline SVG Sprite (exact symbols from preview/index.html) */}
                <svg xmlns="http://www.w3.org/2000/svg" className="sprite" aria-hidden="true" fill="none">
                    <symbol id="mp-phone" viewBox="0 0 24 24">
                        <path d="m7 3 3 5-2.4 2a13 13 0 0 0 6.4 6.4l2-2.4 5 3-.8 3.2c-.5 2.8-8.2-.4-12.8-5S.1 3.9 3.8 3.3L7 3Z" />
                    </symbol>
                    <symbol id="mp-shield" viewBox="0 0 24 24">
                        <path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5l8-3Z" fill="currentColor" stroke="none" />
                        <path d="m8.4 11.7 2.6 2.6 4.7-5.1" stroke="#0c1d3d" strokeWidth="2.1" />
                    </symbol>
                    <symbol id="mp-check" viewBox="0 0 24 24">
                        <path d="m5 12 4.4 4.5L19 7" />
                    </symbol>
                    <symbol id="mp-cup" viewBox="0 0 24 24">
                        <path d="M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zm13 1h1.5a3 3 0 0 1 0 6h-1.8M8 6c2-2-2-2 0-4m4 4c2-2-2-2 0-4M2 21h18" />
                    </symbol>
                    <symbol id="mp-gift" viewBox="0 0 24 24">
                        <path d="M4 12v9h16v-9M2 8h20v4H2zm10 0v13m0-13C10-2 1 6 8 8h4c2-10 11-2 4 0Z" />
                    </symbol>
                    <symbol id="mp-ring" viewBox="0 0 32 32">
                        <circle cx="12" cy="18.5" r="8.4" />
                        <circle cx="21" cy="18.5" r="8.4" />
                        <path d="m12 10-5-5 2-2h6l2 2zM24 3v5m-2.5-2.5h5" />
                    </symbol>
                    <symbol id="mp-palm" viewBox="0 0 32 32">
                        <path d="M2 27c4-4 9-5 14-2s8 3 14 0M10 24c2-3 3.5-8 3.5-13M14 11c-5-5-11-2-12 3 4-2.8 7-3 12-3-3-6-1-8 1-10 2 4 1 5 0 9 4-5 10-3 12 1-6-1-8 0-12 0 4 0 7 4 5 8l-6-8c-4 0-7 4-7 7l7-7Z" />
                        <circle cx="26" cy="18" r="3" />
                    </symbol>
                    <symbol id="mp-money" viewBox="0 0 32 32">
                        <path d="M4 12a12.5 12.5 0 1 1 0 9M3 5l1 7 7-1M9.5 11.5l3.7 10 3-10 3 10 3.7-10m-14 4h15" />
                    </symbol>
                    <symbol id="mp-undoIcon" viewBox="0 0 24 24">
                        <path d="M3 5v6h6m-6 0a9 9 0 1 1 2 7" />
                    </symbol>
                    <symbol id="mp-card" viewBox="0 0 24 24">
                        <rect x="2" y="5" width="20" height="14" rx="3" />
                        <path d="M2 10h20M6 15h3" />
                    </symbol>
                    <symbol id="mp-bowl" viewBox="0 0 24 24">
                        <path d="M2 11h20c-1 9-7 10-10 10S3 20 2 11Zm4-3c3-2-2-3 1-5m5 5c3-2-2-3 1-5m5 5c3-2-2-3 1-5" />
                    </symbol>
                    <symbol id="mp-cart" viewBox="0 0 24 24">
                        <path d="M2 3h3l3 13h11l3-9H6" />
                        <circle cx="9" cy="20" r="1.2" />
                        <circle cx="18" cy="20" r="1.2" />
                    </symbol>
                    <symbol id="mp-car" viewBox="0 0 24 24">
                        <path d="M3 17v3m18-3v3M2 16v-4l3-7h14l3 7v5H2ZM3 10h18M6 14h2m8 0h2" />
                    </symbol>
                    <symbol id="mp-mobile" viewBox="0 0 24 24">
                        <rect x="5" y="2" width="14" height="20" rx="3" />
                        <path d="M11 18h2m-4-13h6" />
                    </symbol>
                </svg>

                <LandingGiftTop
                    state={giftState}
                    onApplyWithGift={(gift) => {
                        giftState.setSelectedGiftId(gift._id);
                        openForm();
                    }}
                />

                <header>
                    <div className="brand">
                        <b>MILIPASS</b>
                        <span>×</span>소노아임레디
                    </div>
                    <button type="button" className="mini" onClick={openForm}>
                        <svg aria-hidden="true">
                            <use href="#mp-phone" />
                        </svg>
                        상담 신청
                    </button>
                </header>

                <section
                    ref={heroRegionRef}
                    className="hero"
                    aria-label="밀리패스 상품 소개"
                    aria-roledescription="슬라이드 쇼"
                    onKeyDown={handleHeroKeyDown}
                    onFocusCapture={() => scheduleHero()}
                    onBlurCapture={() => requestAnimationFrame(scheduleHero)}
                >
                    <div className="heroBar">
                        <p className="tag">
                            <svg aria-hidden="true">
                                <use href="#mp-shield" />
                            </svg>
                            밀리패스 인증 군 간부 전용
                        </p>
                        <div role="group" aria-label="첫 화면 선택" className="heroNav">
                            <button
                                ref={(el) => {
                                    heroControlsRef.current[0] = el;
                                }}
                                type="button"
                                aria-pressed={heroIndex === 0}
                                aria-controls="heroCopy"
                                aria-label="첫 번째 혜택형 보기"
                                onClick={() => {
                                    if (heroIndex !== 0) moveHero(0, 1, true);
                                    else stopHeroRotation();
                                }}
                            >
                                <i />
                            </button>
                            <button
                                ref={(el) => {
                                    heroControlsRef.current[1] = el;
                                }}
                                type="button"
                                aria-pressed={heroIndex === 1}
                                aria-controls="heroPhoto"
                                aria-label="두 번째 사진형 보기"
                                onClick={() => {
                                    if (heroIndex !== 1) moveHero(1, -1, true);
                                    else stopHeroRotation();
                                }}
                            >
                                <i />
                            </button>
                            <button
                                type="button"
                                className="mpHeroToggle"
                                aria-label={heroRunning ? "첫 화면 자동 전환 일시 정지" : "첫 화면 자동 전환 재생"}
                                onClick={() => {
                                    const next = !heroRunning;
                                    heroRunningRef.current = next;
                                    setHeroRunning(next);
                                    setHeroLightPaused(!next);
                                }}
                            >
                                <svg viewBox="0 0 16 16" aria-hidden="true">
                                    {heroRunning ? (
                                        <path d="M5 3v10M11 3v10" strokeWidth="3" strokeLinecap="round" />
                                    ) : (
                                        <path d="M4 2.5 13 8 4 13.5Z" fill="currentColor" stroke="none" />
                                    )}
                                </svg>
                            </button>
                        </div>
                    </div>

                    <div
                        ref={carouselRef}
                        className={`mpCarousel${isDraggingHero ? " dragging" : ""}`}
                        tabIndex={0}
                        aria-label="좌우로 밀거나 방향키로 전환"
                        role="group"
                        onDragStart={(e) => e.preventDefault()}
                        onPointerDown={handleHeroPointerDown}
                        onPointerMove={handleHeroPointerMove}
                        onPointerUp={handleHeroPointerFinish}
                        onPointerCancel={handleHeroPointerFinish}
                        onLostPointerCapture={handleHeroPointerFinish}
                    >
                        <div
                            ref={copyPaneRef}
                            className={`heroPane copyPane${isCopyLit ? " lit" : ""}`}
                            id="heroCopy"
                            role="group"
                            aria-roledescription="슬라이드"
                            aria-label="1 / 2 · 납입금과 혜택"
                            aria-hidden={heroIndex !== 0}
                            inert={heroIndex !== 0}
                        >
                            <div className="copyArt" aria-hidden="true">
                                <img
                                    src="/images/happy450-pass-v2/wedding-detail.webp"
                                    width={840}
                                    height={1260}
                                    alt=""
                                    decoding="async"
                                    draggable={false}
                                />
                                {/* The lighting shares the photo's viewBox so it tracks the metal at every width. */}
                                <svg className="jewelLight" viewBox="0 0 840 1260" focusable="false">
                                    <defs>
                                        <clipPath id="mpFrontBand">
                                            <path d="M113 587C121 647 418 675 532 586L530 655C515 766 150 772 114 687Z" />
                                        </clipPath>
                                        <linearGradient id="mpMetalLight">
                                            <stop stopColor="#ffcc62" stopOpacity="0" />
                                            <stop offset=".42" stopColor="#ffe4a4" stopOpacity=".3" />
                                            <stop offset=".55" stopColor="#fffbe1" stopOpacity=".7" />
                                            <stop offset=".68" stopColor="#ffe69c" stopOpacity=".22" />
                                            <stop offset="1" stopColor="#ffdf97" stopOpacity="0" />
                                        </linearGradient>
                                        <radialGradient id="mpGemLight">
                                            <stop stopColor="#fff" />
                                            <stop offset=".16" stopColor="#fffbe2" stopOpacity=".94" />
                                            <stop offset=".46" stopColor="#fff5ce" stopOpacity=".43" />
                                            <stop offset="1" stopColor="#ffda8e" stopOpacity="0" />
                                        </radialGradient>
                                    </defs>
                                    <g clipPath="url(#mpFrontBand)">
                                        <g className="bandLight">
                                            <path fill="url(#mpMetalLight)" d="M-57 760 14 558H185L117 760Z" />
                                        </g>
                                    </g>
                                    <g transform="translate(271 542)">
                                        <circle className="bandSpot" r="47" fill="url(#mpGemLight)" />
                                    </g>
                                    <g transform="translate(478 459)">
                                        <g className="gemGlint">
                                            <circle r="86" fill="url(#mpGemLight)" />
                                            <path
                                                d="M0-97C4-8 8-6 83 0 8 5 5 7 0 97 -4 7-7 5-83 0-7-6-4-8 0-97Z"
                                                fill="#fffef8"
                                            />
                                            <circle r="13" fill="#fff" />
                                        </g>
                                    </g>
                                </svg>
                            </div>
                            <div className="heroOffer">
                                <svg aria-hidden="true">
                                    <use href="#mp-cup" />
                                </svg>
                                상담 완료 시 <b>커피 쿠폰 증정</b>
                            </div>
                            <div className="copyPitch">
                                <h2>
                                    인생에서 마주할
                                    <br />
                                    <mark>두 가지 큰일,</mark>
                                    <br />
                                    <strong>월 6,000원</strong>으로
                                    <br />
                                    미리 준비하세요
                                </h2>
                                <p>1구좌 월 18,000원에서 제휴카드 12,000원 할인 시</p>
                            </div>
                            <div className="copyUses">
                                <p>
                                    부모님 장례부터 내 결혼식 <b>스·드·메</b>까지
                                </p>
                                <p>소노리조트·오션월드 우대도 함께 누리세요.</p>
                            </div>
                            <div className="copyFacts">
                                <div className="quickFacts">
                                    <div>
                                        <span>제휴카드 할인 시</span>
                                        <b>월 6,000원</b>
                                    </div>
                                    <div>
                                        <span>장례 대신 전환</span>
                                        <b>웨딩 등 8종</b>
                                    </div>
                                    <div>
                                        <span>환급 조건 충족 시</span>
                                        <b>450만 원 환급</b>
                                    </div>
                                </div>
                                <p>
                                    장례·전환 서비스와 레디캐시 미이용 기준으로
                                    <br />
                                    250회 완납 다음 달 해약 신청 시 <b>납입금 100% 환급</b>
                                </p>
                            </div>
                        </div>

                        <div
                            ref={photoPaneRef}
                            className="heroPane photoPane"
                            id="heroPhoto"
                            role="group"
                            aria-roledescription="슬라이드"
                            aria-label="2 / 2 · 장례와 웨딩"
                            aria-hidden={heroIndex !== 1}
                            inert={heroIndex !== 1}
                        >
                            <div className="photo">
                                <img
                                    src="/images/happy450-pass-v2/leave.webp"
                                    alt="저녁 바닷가에서 함께 웃고 있는 군 간부와 연인"
                                    draggable={false}
                                    fetchPriority="high"
                                    width={1122}
                                    height={1402}
                                />
                            </div>
                            <div className="lead">
                                <h1>
                                    부모님 장례부터
                                    <br />
                                    나의 결혼 준비까지
                                </h1>
                                <div className="price">
                                    <span>월</span> 6,000<span>원</span>
                                </div>
                                <p className="condition">
                                    1구좌 월 18,000원에서
                                    <br />
                                    제휴카드 12,000원 할인 시
                                </p>
                            </div>
                            <div className="reasons">
                                <div>
                                    <svg aria-hidden="true">
                                        <use href="#mp-ring" />
                                    </svg>
                                    <b>장례·웨딩</b>
                                    <span>필요에 맞게 선택</span>
                                </div>
                                <div>
                                    <svg aria-hidden="true">
                                        <use href="#mp-palm" />
                                    </svg>
                                    <b>소노리조트</b>
                                    <span>회원 객실 우대</span>
                                </div>
                                <div>
                                    <svg aria-hidden="true">
                                        <use href="#mp-money" />
                                    </svg>
                                    <b>납입금 100%</b>
                                    <span>조건 충족 시 환급</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <span className="srOnly" role="status">
                        {heroStatusText}
                    </span>

                    <div className="herofoot">
                        <button ref={heroBtnRef} type="button" className="cta primary" onClick={openForm}>
                            밀리패스 혜택 상담 신청하기
                        </button>
                        <div className="coffee">
                            <svg aria-hidden="true">
                                <use href="#mp-cup" />
                            </svg>
                            상담 완료 시 <b>커피 쿠폰 증정</b>
                        </div>
                        <div className="termsIntro">
                            <b>소노아임레디 더 해피 450 ONE</b> · 선불식 할부 상조상품
                            <br />
                            1구좌 250회 납입 · 총 450만 원.
                            <br />
                            소노아임레디 KB국민카드 자동납부 및 전월 인정 실적 30만 원 이상 70만 원 미만 기준. 연회비
                            15,000원 별도.
                            <br />
                            장례·전환 서비스와 레디캐시 미이용 기준, 완납한 다음 달에 해약을 신청하면 납입금 100%
                            환급.
                        </div>
                    </div>
                </section>

                <section className="section life">
                    <p className="eyebrow">더 해피 450 ONE</p>
                    <h2>
                        간부님이 먼저 준비하고 싶은
                        <br />
                        <em>순간은 언제인가요?</em>
                    </h2>
                    <article className="scene">
                        <img src="/images/happy450-pass-v2/flower.webp" loading="lazy" alt="정갈한 흰 국화 장식" />
                        <div>
                            <h3>부모님의 마지막 길</h3>
                            <p>
                                갑작스러운 부고에 무엇부터 해야 할지 막막할 때, 장례지도사가 의전과 행정 절차를
                                함께합니다.
                            </p>
                        </div>
                    </article>
                    <article className="scene">
                        <img
                            src="/images/happy450-pass-v2/wedding.webp"
                            loading="lazy"
                            alt="예식장에서 미소 짓는 신랑 신부"
                        />
                        <div>
                            <h3>두 사람의 결혼식</h3>
                            <p>
                                결혼을 앞두고 웨딩으로 전환하면 스튜디오 촬영, 드레스, 메이크업을 함께 상담할 수
                                있어요.
                            </p>
                        </div>
                    </article>
                    <div className="choices">
                        <h3>
                            장례 대신 선택할 수 있는 <strong>8가지</strong>
                        </h3>
                        <div className="mpServices" aria-label="전환 서비스 예시" role="group">
                            {SERVICE_EXAMPLES.map(([label], i) => (
                                <button
                                    key={label}
                                    type="button"
                                    aria-pressed={serviceIndex === i}
                                    onClick={() => setServiceIndex(i)}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        <p className="mpServiceText" aria-live="polite">
                            {SERVICE_EXAMPLES[serviceIndex][1]}
                        </p>
                    </div>
                    <p className="small">
                        한 구좌는 장례 또는 전환 서비스 중 하나에 사용합니다. 이용 상품에 따라 남은 납입금과 차액을
                        내야 하며 제휴 내용은 변경될 수 있습니다.
                    </p>
                </section>

                <section ref={plansRef} className="plans" id="plans" aria-labelledby="mpPlanTitle">
                    <p className="perkKicker">구좌별 납입금 비교</p>
                    <h2 id="mpPlanTitle">
                        한 가지를 준비할까,
                        <br />
                        <em>가족까지 함께 준비할까?</em>
                    </h2>
                    <div className="planBasis">
                        <p>예상 월 부담액</p>
                        <a href="#calc" aria-label="계산기에서 전월 실적 조정하기">
                            전월 실적 <b>{spendLabel}</b>
                            <svg aria-hidden="true" viewBox="0 0 16 16">
                                <path d="m6 3 5 5-5 5" />
                            </svg>
                        </a>
                    </div>
                    <div className="tabs" role="tablist" aria-label="구좌별 예상 월 부담액" aria-describedby="mpPlanCardTerms">
                        <button
                            ref={unit1Ref}
                            id="mpUnit1"
                            role="tab"
                            type="button"
                            aria-controls="mpBill"
                            aria-selected={units === 1}
                            tabIndex={units === 1 ? 0 : -1}
                            onClick={() => handleChangeUnit(1)}
                            onKeyDown={handleTabKeyDown}
                        >
                            <span className="tierName">
                                <b>1구좌</b> 기본형
                                <svg aria-hidden="true">
                                    <use href="#mp-check" />
                                </svg>
                            </span>
                            <span className="tierPrice">
                                월 <strong>{won(plan1.net)}</strong>
                            </span>
                        </button>
                        <button
                            ref={unit3Ref}
                            id="mpUnit3"
                            role="tab"
                            type="button"
                            aria-controls="mpBill"
                            aria-selected={units === 3}
                            tabIndex={units === 3 ? 0 : -1}
                            onClick={() => handleChangeUnit(3)}
                            onKeyDown={handleTabKeyDown}
                        >
                            <span className="tierName">
                                <b>3구좌</b> 가족형
                                <svg aria-hidden="true">
                                    <use href="#mp-check" />
                                </svg>
                            </span>
                            <span className="tierPrice">
                                월 <strong>{won(plan3.net)}</strong>
                            </span>
                        </button>
                    </div>
                    <p id="mpPlanCardTerms" className="mpPlanCardTerms">
                        소노아임레디 KB국민카드 자동납부 기준
                        <br />
                        전월 인정 실적별 할인 · 연회비 15,000원 별도
                    </p>
                    <div
                        ref={billRef}
                        className="bill"
                        id="mpBill"
                        role="tabpanel"
                        aria-labelledby={units === 1 ? "mpUnit1" : "mpUnit3"}
                        tabIndex={0}
                    >
                        <div className="planStory">
                            <h3>{isOne ? "부모님 장례 또는 나의 웨딩" : "부모님 장례 두 건과 나의 웨딩"}</h3>
                            <p className="mpPlanSub">
                                {isOne ? "한 가지 행사에 1구좌를 쓰는 예시예요." : "장례 2구좌, 웨딩 1구좌로 나눈 예시예요."}
                            </p>
                        </div>
                        <dl className="monthly">
                            <div>
                                <dt>월 기본 납입금</dt>
                                <dd>{won(currentPlan.base)}</dd>
                            </div>
                            <div className="deduct">
                                <dt>제휴카드 청구할인</dt>
                                <dd>{currentPlan.off ? `−${won(currentPlan.off)}` : "0원"}</dd>
                            </div>
                        </dl>
                        <p className="mpLevel">
                            {!currentPlan.off
                                ? "전월 실적 30만 원 미만으로 할인이 없어요."
                                : isOne
                                  ? "카드 할인은 본인 기준 월 한도예요."
                                  : "세 구좌를 합쳐 한 번만 할인해요."}
                        </p>
                        <div className="result" aria-live="polite" aria-atomic="true">
                            <span>예상 월 부담액</span>
                            <b>{won(currentPlan.net)}</b>
                        </div>
                        <dl className="maturity">
                            <div>
                                <dt>납입 기간</dt>
                                <dd>
                                    250회 <small>(20년 10개월)</small>
                                </dd>
                            </div>
                            <div>
                                <dt>총 납입금</dt>
                                <dd>{totalPriceLabel}</dd>
                            </div>
                        </dl>
                        <div className="refund">
                            <p>
                                <svg aria-hidden="true">
                                    <use href="#mp-check" />
                                </svg>
                                완납 다음 달 해약 신청 시
                            </p>
                            <b className="mpReturn">납입금 100% · {totalPriceLabel} 환급</b>
                            <p className="mpRule">
                                {isOne ? "해당 구좌에서" : "세 구좌 모두에서"} 장례·전환 서비스와 레디캐시를 이용하지
                                않은 경우에만 해당합니다. 자동으로 환급되지 않습니다.
                            </p>
                        </div>
                    </div>
                    <p className="planNote">
                        중도 해약 시 약관에 따라 환급금이 납입금보다 적거나 없을 수 있습니다. 카드 할인은 약정 납입금과
                        별개입니다.
                    </p>
                    <button
                        ref={planAskRef}
                        className="cta primary mpPlanAsk"
                        type="button"
                        onClick={openForm}
                    >
                        <svg aria-hidden="true">
                            <use href="#mp-phone" />
                        </svg>
                        <span>{units}구좌로 상담 신청하기</span>
                    </button>
                </section>

                <section className="section calc" id="calc">
                    <p className="eyebrow">제휴카드 실적 계산기</p>
                    <h2>
                        평소 쓰는 생활비로
                        <br />
                        <em>얼마나 할인받을 수 있을까?</em>
                    </h2>
                    <p className="sub">
                        전월에 카드로 결제한 금액을 넣어 보세요.
                        <br />
                        실적에 포함되는 지출만 계산해 주세요.
                    </p>
                    <div className="calculator">
                        <div className="calcHead">
                            <h3>한 달 생활비</h3>
                            <button type="button" onClick={() => setCosts(INITIAL_COSTS)}>
                                <svg aria-hidden="true">
                                    <use href="#mp-undoIcon" />
                                </svg>
                                예시로 초기화
                            </button>
                        </div>
                        <div>
                            {COST_ITEMS.map((item, i) => {
                                const val = costs[i];
                                const id = `mpCost${i}`;
                                const pct = (val / item.max) * 100;
                                return (
                                    <div key={item.name} className="range">
                                        <label htmlFor={id}>
                                            <span>
                                                <svg aria-hidden="true">
                                                    <use href={`#mp-${item.icon}`} />
                                                </svg>
                                                {item.name}
                                            </span>
                                            <output htmlFor={id}>{val === 0 ? "0원" : `${val}만 원`}</output>
                                        </label>
                                        <input
                                            type="range"
                                            min={0}
                                            max={item.max}
                                            step={1}
                                            value={val}
                                            id={id}
                                            aria-valuetext={`${val}만 원`}
                                            style={{ ["--x" as string]: `${pct}%` }}
                                            onChange={(e) => {
                                                const nextVal = Number(e.target.value);
                                                setCosts((prev) => {
                                                    const copy = [...prev];
                                                    copy[i] = nextVal;
                                                    return copy;
                                                });
                                            }}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                        <div className="total">
                            <span>전월 예상 인정 실적</span>
                            <strong>{spendLabel}</strong>
                        </div>
                        <div className="mpMeter">
                            <i
                                style={{
                                    width: `${Math.min(100, (spendMan / 70) * 100)}%`,
                                    backgroundColor: currentPlan.off ? "#08aa80" : "#507eda",
                                }}
                            />
                        </div>
                        <div className="ticks">
                            <span>0</span>
                            <span>30만 원</span>
                            <span>70만 원</span>
                        </div>
                        <div className={`outcome${currentPlan.off === 0 ? " low" : ""}`} role="status">
                            <b>
                                {currentPlan.off
                                    ? `월 ${won(currentPlan.off)} 청구할인 예상`
                                    : "30만 원 미만 · 기본 납입금 적용"}
                            </b>
                            <span>
                                {units}구좌 기준 예상 월 부담액 {won(currentPlan.net)}
                            </span>
                        </div>
                        <a href="#plans" className="backToPlans">
                            이 실적으로 1구좌·3구좌 비교하기{" "}
                            <svg viewBox="0 0 18 18" aria-hidden="true">
                                <path d="M9 15V3m-5 5 5-5 5 5" />
                            </svg>
                        </a>
                    </div>
                    <div className="kb">
                        <svg aria-hidden="true">
                            <use href="#mp-card" />
                        </svg>
                        <b>소노아임레디 KB국민카드</b>
                    </div>
                    <p className="small">
                        월 납입금 자동납부 시 전월 실적 30만 원 이상은 월 12,000원, 70만 원 이상은 월 17,000원을
                        청구할인합니다. 본인 기준 월 한도이며 연회비는 15,000원입니다.
                    </p>
                    <details>
                        <summary>실적 제외 항목과 할인 조건</summary>
                        <div>
                            해당 카드로 할인받은 이용 건 전체, 무이자할부, 세금·공과금, 아파트관리비, 상품권·선불카드
                            구입 또는 충전, 무승인 대중교통, 취소 금액 등은 제외됩니다. 식권이 선불 충전으로 처리되는
                            경우도 제외하고 입력하세요.
                            <br />
                            <br />
                            최초 사용 등록일부터 다음 달 말일까지는 실적이 없어도 1구간 할인이 적용됩니다. 계산기는 이
                            유예기간 이후를 가정합니다. 실제 적용은 카드사 매출 분류 및 약관에 따릅니다.{" "}
                            <a
                                href="https://m.kbcard.com/CRD/DVIEW/HCAMCXPRICAC0076?cooperationcode=04342&mainCC=b"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                카드사 안내 확인
                            </a>
                        </div>
                    </details>
                </section>

                <section ref={perksRef} className="perks" id="membership" aria-labelledby="mpPerkTitle">
                    <div className="perkIntro">
                        <p className="perkKicker">멤버십 3대 혜택</p>
                        <h2 id="mpPerkTitle">
                            간부님의 휴가부터
                            <br />
                            <em>부모님 건강까지</em>
                        </h2>
                        <nav className="perkIndex" aria-label="멤버십 혜택 바로가기">
                            <a href="#stay">
                                <svg viewBox="0 0 32 32" aria-hidden="true">
                                    <path d="M3 28h26M6 28V8l12-5v25m0-17h8v17M10 11v2m4-4v2m-4 6v2m4-4v2m8-2v2m0 3v2M10 28v-5h4v5" />
                                </svg>
                                호텔·리조트
                            </a>
                            <a href="#leisure">
                                <svg viewBox="0 0 32 32" aria-hidden="true">
                                    <circle cx="24.7" cy="7.8" r="3.5" />
                                    <path d="M2 22 12.6 6l7.2 11 3-4.3 7 10.3M8 13l3.7 1.9 2.3-2.3 3.5 1.3M2 27q3-3 7 0t7 0 7 0 7 0" />
                                </svg>
                                레저 할인
                            </a>
                            <a href="#health">
                                <svg viewBox="0 0 32 32" aria-hidden="true">
                                    <path d="M5 16C-2 7 9 0 16 9c7-9 18-2 11 7M7 20l9 8 9-8M2 17h8l3-5 4 10 3-5h10" />
                                </svg>
                                건강 상담
                            </a>
                        </nav>
                    </div>

                    <article className="perk" id="stay" aria-labelledby="mpStayTitle">
                        <img
                            className="perkPhoto"
                            src="/images/happy450-pass-v2/resort.webp"
                            loading="lazy"
                            alt="저녁빛이 비치는 바닷가 리조트와 수영장 예시"
                            width={1080}
                            height={720}
                        />
                        <div className="perkText">
                            <p className="perkBrand">
                                <span>01</span>소노호텔앤리조트
                            </p>
                            <h3 id="mpStayTitle">부모님과 떠나는 평일 1박</h3>
                            <p>
                                비수기 화요일에 부모님을 모시고 여행한다면, 회원 본인이 함께 묵을 객실과{" "}
                                <strong>우대 요금</strong>을 조회해 보세요.
                            </p>
                            <dl className="benefitFacts">
                                <div>
                                    <dt>이용 가능일</dt>
                                    <dd>비수기 주중</dd>
                                </div>
                                <div>
                                    <dt>회원 본인 한도</dt>
                                    <dd>연 10박</dd>
                                </div>
                            </dl>

                            <div
                                ref={bookingRef}
                                className="booking"
                                id="booking"
                                aria-label="리조트 예약 과정 그래픽"
                                onKeyDown={() => {
                                    if (bookingAuto) stopBooking();
                                }}
                            >
                                <div className="tourHead">
                                    <b>객실 예약 체험</b>
                                    <button
                                        type="button"
                                        className={bookingAuto ? "on" : undefined}
                                        onClick={() => (bookingAuto ? stopBooking() : startBookingAuto())}
                                    >
                                        {bookingAuto ? "일시 정지" : bookingStage === 3 ? "다시 재생" : "자동 재생"}
                                    </button>
                                </div>
                                <div
                                    className={`steps${bookingAuto && bookingStage < 3 ? " timed" : ""}`}
                                    role="group"
                                    aria-label="예약 과정 선택"
                                >
                                    {BOOKING_SCENES.map((label, n) => (
                                        <button
                                            key={label}
                                            type="button"
                                            aria-pressed={bookingStage === n}
                                            className={n < bookingStage ? "past" : undefined}
                                            onClick={() => {
                                                bookingPlayedRef.current = true;
                                                stopBooking();
                                                setBookingStage(n);
                                            }}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                                <div className="screen">
                                    <div className="slide linked" hidden={bookingStage !== 0}>
                                        <div className="linkart">
                                            <div className="passcard">
                                                소노아임레디
                                                <small>MEMBERSHIP</small>
                                                <i />
                                            </div>
                                            <div className="chain">
                                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                                    <path d="m10 7 2-2a5 5 0 0 1 7 7l-2 2M7 10l-2 2a5 5 0 0 0 7 7l2-2m-5-2 6-6" />
                                                </svg>
                                            </div>
                                            <div className="passcard b">
                                                SONO
                                                <small>HOTELS &amp; RESORTS</small>
                                            </div>
                                        </div>
                                        <h4>라이프웨이 회원권 연동</h4>
                                        <p>
                                            소노아임레디의 ‘리조트 예약’에서 정보 제공에 동의하고 소노호텔앤리조트에
                                            로그인하세요.
                                            <br />
                                            My SONO › MENU › 회원권 연동
                                        </p>
                                    </div>
                                    <div className="slide search" hidden={bookingStage !== 1}>
                                        <h4>2027년 4월 · 1박 예시</h4>
                                        <p>체크인 날짜별 우대 요금을 비교해 보세요.</p>
                                        <div className="mpDates" role="group" aria-label="체크인 예시 날짜">
                                            <button
                                                type="button"
                                                aria-pressed={bookingDay === 0}
                                                onClick={() => {
                                                    bookingPlayedRef.current = true;
                                                    stopBooking();
                                                    setBookingDay(0);
                                                    setBookingStage(1);
                                                }}
                                            >
                                                4.13 <small>화</small>
                                            </button>
                                            <button
                                                type="button"
                                                aria-pressed={bookingDay === 1}
                                                onClick={() => {
                                                    bookingPlayedRef.current = true;
                                                    stopBooking();
                                                    setBookingDay(1);
                                                    setBookingStage(1);
                                                }}
                                            >
                                                4.16 <small>금</small>
                                            </button>
                                        </div>
                                        <div className="room">
                                            <img
                                                src="/images/happy450-pass-v2/room.webp"
                                                loading="lazy"
                                                alt="침대와 바다가 보이는 객실 예시"
                                            />
                                            <span>
                                                <b>리조트 패밀리</b>성인 3명 · 객실 1개
                                            </span>
                                        </div>
                                    </div>
                                    <div className="slide rate" hidden={bookingStage !== 2}>
                                        <div className="room">
                                            <img src="/images/happy450-pass-v2/room.webp" loading="lazy" alt="" />
                                            <span>
                                                <b>패밀리 · 1박</b>
                                                <span>{BOOKING_DATES[bookingDay]}</span>
                                            </span>
                                        </div>
                                        <div className="example">
                                            <span>비수기 우대 요금 예시</span>
                                            <b>무기명 회원가 + {bookingDay === 0 ? "1만 원" : "2만 원"}</b>
                                        </div>
                                        <p>실제 예약 시 잔여 객실과 최종 금액, 취소 규정을 확인한 뒤 결제하세요.</p>
                                    </div>
                                    <div className="slide confirm" hidden={bookingStage !== 3}>
                                        <div className="success">
                                            <svg aria-hidden="true">
                                                <use href="#mp-check" />
                                            </svg>
                                        </div>
                                        <h4>객실 요금 결제 후 예약 완료</h4>
                                        <p>{BOOKING_DATES[bookingDay]}</p>
                                        <p>예약 내역을 확인하고, 체크인할 때 신분증과 모바일 멤버십 카드를 준비하세요.</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="mpAdvance"
                                    onClick={() => {
                                        bookingPlayedRef.current = true;
                                        stopBooking();
                                        setBookingStage((s) => (s + 1) % 4);
                                    }}
                                >
                                    {ADVANCE_LABELS[bookingStage]}
                                </button>
                                <p className="demoNote">이용 과정 예시로, 실제 조회·결제·예약은 진행되지 않습니다.</p>
                            </div>

                            <details>
                                <summary>객실 우대 조건과 예약 방법</summary>
                                <div>
                                    회원 본인에 한해 연 10박까지 가능하며 양도할 수 없습니다. 비수기 주중 대상 객실은
                                    무기명 회원가에 일~목요일 1만 원, 금요일 2만 원을 더한 금액입니다. 토요일과 성수기,
                                    연휴, 휴일 전날은 제외됩니다.
                                    <br />
                                    <br />
                                    소노호텔앤리조트 회원가입 후 온라인으로 연동하거나 컨택센터(1588-8511)로
                                    문의하세요. 지점·시즌·잔여 객실에 따라 이용이 제한될 수 있으며 정회원 우선 예약으로
                                    조기 마감될 수 있습니다.
                                </div>
                            </details>
                        </div>
                    </article>

                    <article className="perk" id="leisure" aria-labelledby="mpLeisureTitle">
                        <img
                            className="perkPhoto"
                            src="/images/happy450-pass-v2/ski.webp"
                            alt="해 질 무렵 스키 여행을 즐기는 두 동료 예시"
                            loading="lazy"
                            width={1080}
                            height={720}
                        />
                        <div className="perkText">
                            <p className="perkBrand">
                                <span>02</span>오션월드 · 비발디파크 스키
                            </p>
                            <h3 id="mpLeisureTitle">동료와 떠나는 스키 여행</h3>
                            <p>
                                휴가를 맞춰 동료와 스키를 타러 간다면, 현장 매표소에서{" "}
                                <strong>모바일 멤버십 카드와 신분증</strong>을 보여 주세요.
                            </p>
                            <dl className="benefitFacts">
                                <div>
                                    <dt>리프트·렌탈 할인</dt>
                                    <dd>최대 30%</dd>
                                </div>
                                <div>
                                    <dt>이용 인원</dt>
                                    <dd>본인 포함 2인까지</dd>
                                </div>
                            </dl>
                            <details>
                                <summary>여름에 오션월드에 간다면?</summary>
                                <div>
                                    회원 본인과 동반 1인까지 현장에서 멤버십 바코드와 신분증을 제시하면 최대 30%
                                    할인을 받을 수 있어요. 워터파크와 스키 우대는 각각 연 10회 한도이며 다른 할인
                                    쿠폰과 중복 적용되지 않습니다. 시즌과 시설별 요금은 이용 전에 확인하세요.
                                </div>
                            </details>
                        </div>
                    </article>

                    <article className="perk" id="health" aria-labelledby="mpHealthTitle">
                        <img
                            className="perkPhoto"
                            src="/images/happy450-pass-v2/care.webp"
                            alt="전화로 건강 상담을 진행하는 간호사 연출 이미지"
                            loading="lazy"
                            width={1080}
                            height={720}
                        />
                        <div className="perkText">
                            <p className="perkBrand">
                                <span>03</span>GC케어 헬스케어 서비스
                            </p>
                            <h3 id="mpHealthTitle" className="mpHealthTitle">
                                근무 중 부모님 진료가 걱정될 때
                            </h3>
                            <p>
                                아버지의 대학병원 진료가 필요하다면, 혜택 대상 등록 후 전문 간호사에게{" "}
                                <strong>진료과 상담과 예약 지원</strong>을 요청할 수 있어요.
                            </p>
                            <dl className="benefitFacts mpHealthFacts">
                                <div>
                                    <dt>6회 정상 납부 후</dt>
                                    <dd>다음 달 25일 이내 개시</dd>
                                </div>
                                <div>
                                    <dt>개시일부터</dt>
                                    <dd>24개월 제공</dd>
                                </div>
                            </dl>
                            <details>
                                <summary>가족 등록과 비용 확인하기</summary>
                                <div>
                                    직계가족은 첫 이용 시 대상자를 정식 등록해야 하며 등록 후 변경할 수 없습니다.
                                    진료비와 검진비 등은 본인이 부담합니다. 제공 범위는 구좌와 서비스별 요건에 따라
                                    달라집니다. 전용 전화상담센터는 2027년 2월 개설 예정입니다.
                                </div>
                            </details>
                        </div>
                    </article>

                    <p className="perkNote">
                        사진과 예약 화면은 이해를 돕기 위한 예시입니다. 멤버십은 정상 유지 회원 대상이며 제휴사 및
                        시즌에 따라 혜택이 달라질 수 있습니다.
                    </p>
                </section>

                <LandingGiftBottom
                    state={giftState}
                    onApplyWithGift={(gift) => {
                        giftState.setSelectedGiftId(gift._id);
                        openForm();
                    }}
                />

                <section ref={finalRef} className="final">
                    <div>
                        <p>밀리패스 인증 군 간부 전용</p>
                        <h2>
                            통화하기 편한 시간을
                            <br />
                            골라 주세요
                        </h2>
                    </div>
                    <img
                        src="/images/happy450-pass-v2/coupon.webp"
                        loading="lazy"
                        alt="커피를 든 군인과 리조트 일러스트"
                    />
                    <button ref={lastBtnRef} type="button" className="cta primary" onClick={openForm}>
                        더 해피 450 ONE 상담 신청하기
                    </button>
                    <div className="coffee">
                        <svg aria-hidden="true">
                            <use href="#mp-gift" />
                        </svg>
                        상담 완료 시 <b>커피 쿠폰 증정</b>
                    </div>
                </section>

                <footer>
                    <details>
                        <summary>가입 전 꼭 확인해 주세요</summary>
                        <div>
                            더 해피 450 ONE은 ㈜소노스테이션의 선불식 할부 상조상품입니다. 계약 시 가입 녹취와 계약서,
                            서비스 내역, 해약환급금표를 확인하세요.
                            <br />
                            <br />
                            완납 전 장례 이용 시 해당 구좌의 남은 회비는 발인 전까지 한 번에 납부해야 합니다.
                            장례식장 임대료, 접객 음식료, 차량 통행료 및 주차비 등은 별도 부담입니다. 전환 시 선택
                            상품에 따라 잔여 납입금과 차액을 부담합니다.
                            <br />
                            <br />
                            장례·전환 서비스 미이용 구좌는 250회 완납 다음 달에 직접 해약을 신청해야 납입금 100%를
                            환급받을 수 있습니다. 레디캐시 사용액은 차감됩니다. 중도 해약환급금은 약관에 따르며 해약
                            신청 완료일로부터 3영업일 이내 지급됩니다.
                            <br />
                            <br />
                            회원 불입금의 50%는 상조보증공제조합과의 소비자피해보상 공제계약으로 보호됩니다. 장례 또는
                            전환 서비스 이용 시 멤버십 제공 기간은 가입일로부터 5년입니다.
                        </div>
                    </details>
                    <div className="links">
                        <Link href="/disclosure">중요정보 고시 및 해약환급금표</Link>
                        <Link href="/privacy">개인정보처리방침</Link>
                    </div>
                    <b>㈜라이프앤조이 · 소노아임레디 공식총판</b>
                    <p>
                        경기도 하남시 미사대로 510, 624호(아이에스비즈타워)
                        <br />
                        사업자등록번호 388-86-02921
                    </p>
                </footer>

                <div
                    ref={stickyBarRef}
                    className={`sticky${stickyOnNavy ? " onNavy" : ""}`}
                    hidden={!stickyVisible}
                >
                    <button type="button" className="cta primary" onClick={openForm}>
                        <svg aria-hidden="true">
                            <use href="#mp-phone" />
                        </svg>
                        밀리패스 상담 신청하기
                    </button>
                </div>
            </main>

            <LandingGiftOverlays
                state={giftState}
                onApplyWithGift={(gift) => {
                    giftState.setSelectedGiftId(gift._id);
                    openForm();
                }}
            />

            <InquiryModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                partnerName={partnerName}
                partnerId={partnerId}
                productType="happy450"
                initialUnit={String(units)}
                showProductSelect={false}
                isPremiumMallMode={isPremiumMallMode}
                isMilipassEvent={true}
                landingKey={landingKey}
                variant="drawer"
                gifts={giftState.gifts}
                selectedGiftId={giftState.selectedGiftId}
                onSelectGiftId={giftState.setSelectedGiftId}
            />
        </div>
    );
}
