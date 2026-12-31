"use client";

import { useState, useEffect, useRef } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { MaeumGiftItem } from "./products/MaeumGiftEventSection";
import { getCurrentLandingContext } from "@/lib/landingInfo";
import "./products/happy450-pass-inquiry.css";

interface DaumPostcodeData {
    address: string;
    addressType: string;
    bname: string;
    buildingName: string;
    zonecode: string;
}

interface InquiryModalProps {
    isOpen: boolean;
    onClose: () => void;
    partnerName?: string;
    partnerId?: string;
    productType?: string;
    planType?: string;
    showProductSelect?: boolean;
    initialAppliance?: string;
    initialUnit?: string;
    initialPlanId?: string;
    isPremiumMallMode?: boolean;
    variant?: "modal" | "drawer";
    gifts?: MaeumGiftItem[];
    selectedGiftId?: string;
    onSelectGiftId?: (id: string) => void;
    isMilipassEvent?: boolean;
    landingKey?: string;
}

const SMARTCARE_PRODUCT_TYPES = ["smartcare", "스마트케어", "스마트 케어", "스마트케어(광고)"];
const TIME_SLOTS = [
    "10:00~11:00",
    "11:00~12:00",
    "14:00~15:00",
    "15:00~16:00",
    "16:00~17:00",
    "17:00~18:00",
];

export default function InquiryModal({
    isOpen,
    onClose,
    partnerName = "",
    partnerId = "",
    productType = "",
    planType = "",
    showProductSelect = false,
    initialAppliance = "",
    initialUnit = "4",
    initialPlanId = "",
    isPremiumMallMode = false,
    variant = "modal",
    gifts = [],
    selectedGiftId = "",
    onSelectGiftId,
    isMilipassEvent = false,
    landingKey = "",
}: InquiryModalProps) {
    // Convex 실시간 제품 정보 쿼리
    const rawProductsData = useQuery(api.products.get);
    const productsData = (rawProductsData || []).filter((p: any) => p.isVisible !== false);
    const careProducts = useQuery(api.careProducts.get);

    const formatApplianceText = (brand?: string, name?: string, model?: string) => {
        const cleanBrand = (brand || "").trim();
        let cleanName = (name || "").trim();
        
        if (cleanBrand) {
            const bracketBrand = `[${cleanBrand}]`;
            if (cleanName.startsWith(bracketBrand)) {
                cleanName = cleanName.slice(bracketBrand.length).trim();
            } else if (cleanName.startsWith(cleanBrand)) {
                cleanName = cleanName.slice(cleanBrand.length).trim();
            }
        }
        
        const brandPrefix = cleanBrand ? `[${cleanBrand}] ` : "";
        const modelSuffix = model ? ` (${model})` : "";
        return `${brandPrefix}${cleanName}${modelSuffix}`;
    };

    const [selectedUnit, setSelectedUnit] = useState<string>(initialUnit);
    const [selectedPlanId, setSelectedPlanId] = useState<string>(initialPlanId);
    const [selectedAppliance, setSelectedAppliance] = useState<string>(initialAppliance || "상담 시 결정");
    const [internalGiftId, setInternalGiftId] = useState<string>(selectedGiftId);

    useEffect(() => {
        if (isOpen && gifts.length > 0) {
            const matched = gifts.find((g) => g._id === selectedGiftId);
            const nextId = matched ? matched._id : gifts[0]._id;
            setInternalGiftId(nextId);
            onSelectGiftId?.(nextId);
        } else if (!gifts.length) {
            setInternalGiftId("");
        }
    }, [isOpen, gifts, selectedGiftId, onSelectGiftId]);

    const activeGift =
        gifts.length > 0
            ? gifts.find((g) => g._id === internalGiftId) || gifts[0]
            : null;

    const productListRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isOpen) {
            const isSmartCare = SMARTCARE_PRODUCT_TYPES.includes(productType);
            const filteredCareProducts = isSmartCare 
                ? ((careProducts && careProducts.length > 0)
                    ? careProducts.filter(c => c.productType !== "standard" && !c.name.includes("더해피450"))
                    : [
                        { _id: "sc4_2", name: "스마트케어 4더블", slotCount: 2 },
                        { _id: "sc5_1", name: "스마트케어 5", slotCount: 1 },
                        { _id: "sc5_2", name: "스마트케어 5더블", slotCount: 2 },
                        { _id: "sc5_3", name: "스마트케어 5트리플", slotCount: 3 },
                        { _id: "sc5_4", name: "스마트케어 5쿼드", slotCount: 4 },
                    ])
                : (careProducts || []);

            if (initialPlanId) {
                setSelectedPlanId(initialPlanId);
                const cp = filteredCareProducts.find(c => c._id === initialPlanId);
                if (cp) setSelectedUnit(cp.slotCount.toString());
            } else if (initialUnit) {
                const isHappy450Init = ["happy450", "더 해피 450", "더 해피 450 ONE"].includes(productType);
                const resolvedInitUnit =
                    isHappy450Init && !["1", "2", "3"].includes(initialUnit)
                        ? "1"
                        : initialUnit;
                setSelectedUnit(resolvedInitUnit);
                const cp = filteredCareProducts.find(c => c.slotCount === Number(resolvedInitUnit));
                if (cp) setSelectedPlanId(cp._id);
            } else if (filteredCareProducts.length > 0) {
                setSelectedPlanId(filteredCareProducts[0]._id);
                setSelectedUnit(filteredCareProducts[0].slotCount.toString());
            }
            if (initialAppliance) {
                // If the parent passed a string, format it if brand is prepended without brackets
                let cleaned = initialAppliance;
                // e.g. "LG [LG] 오브제..." -> "[LG] 오브제..."
                const brands = ["LG", "삼성", "다이슨", "쿠쿠", "코웨이", "sk매직", "SK매직"];
                for (const b of brands) {
                    if (cleaned.startsWith(`${b} [${b}]`)) {
                        cleaned = cleaned.replace(`${b} [${b}]`, `[${b}]`);
                    } else if (cleaned.startsWith(`${b} ${b}`)) {
                        cleaned = cleaned.replace(`${b} ${b}`, `${b}`);
                    }
                }
                setSelectedAppliance(cleaned);
            }
        }
    }, [isOpen, initialPlanId, initialUnit, initialAppliance, careProducts, productType]);

    const allAppliances = productsData || [];
    const isLoadingAppliances = productsData === undefined;

    const [formData, setFormData] = useState({
        name: "",
        phone: "",
        birthdate: "",
        gender: "-",
        zonecode: "",
        address: "",
        addressDetail: "",
        selectedProduct: productType || "",
        preferredTime: "",
        inquiry: "",
        privacyAgreed: false,
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const isMpTheme = landingKey === "happy450-pass" && !isPremiumMallMode;
    const [mpTermsOpen, setMpTermsOpen] = useState(false);
    const [mpContactError, setMpContactError] = useState("");
    const [mpTimeError, setMpTimeError] = useState("");
    const [mpConsentError, setMpConsentError] = useState("");
    const [mpSubmitError, setMpSubmitError] = useState("");
    const mpDialogRef = useRef<HTMLElement>(null);
    const mpDismissRef = useRef<HTMLButtonElement>(null);
    const mpDoneRef = useRef<HTMLButtonElement>(null);
    const mpNameRef = useRef<HTMLInputElement>(null);
    const mpPhoneRef = useRef<HTMLInputElement>(null);
    const mpFirstSlotRef = useRef<HTMLButtonElement>(null);
    const mpConsentRef = useRef<HTMLInputElement>(null);
    const mpPrivacyRef = useRef<HTMLDivElement>(null);

    const clearMpErrors = () => {
        setMpContactError("");
        setMpTimeError("");
        setMpConsentError("");
        setMpSubmitError("");
    };

    const submitApplication = async (overrideUnit?: string) => {
        setIsSubmitting(true);
        try {
            const selectedProd = formData.selectedProduct || productType;
            let productName = selectedProd;
            if (selectedProd === "happy450") productName = "더 해피 450 ONE";
            if (selectedProd === "smartcare") productName = "스마트케어";

            let calculatedPlanType = planType || "-";
            let productsInfo = "";
            const isSmartCareProduct = SMARTCARE_PRODUCT_TYPES.includes(selectedProd);
            const isHappy450Product = ["happy450", "더 해피 450", "더 해피 450 ONE"].includes(selectedProd);
            const unitToUse = overrideUnit ?? selectedUnit;

            if (isSmartCareProduct) {
                const currentPlan = careProducts?.find(cp => cp._id === selectedPlanId);
                calculatedPlanType = currentPlan
                    ? `${currentPlan.name} (${currentPlan.slotCount}구좌)`
                    : `${unitToUse}구좌`;
                productsInfo = selectedAppliance;
            } else if (isHappy450Product) {
                calculatedPlanType = `${unitToUse}구좌`;
            }

            const resolvedPartnerId = (partnerId || "").trim() || "ADMIN";
            const resolvedPartnerName =
                (partnerName || "").trim() ||
                (resolvedPartnerId === "ADMIN" ? "본사 직접 신청" : "");
            const resolvedProductType = (productName || "").trim() || "스마트케어";

            const response = await fetch("/api/applications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    partnerId: resolvedPartnerId,
                    partnerName: resolvedPartnerName,
                    productType: resolvedProductType,
                    planType: calculatedPlanType,
                    products: productsInfo,
                    name: formData.name,
                    phone: formData.phone,
                    birthdate: formData.birthdate,
                    gender: formData.gender || "-",
                    email: "",
                    zipcode: formData.zonecode,
                    address: formData.address,
                    addressDetail: formData.addressDetail,
                    preferredTime: formData.preferredTime,
                    inquiry: formData.inquiry,
                    accessPath: "H",
                    ...getCurrentLandingContext(landingKey || (isMilipassEvent ? "happy450-pass" : undefined)),
                    selectedGift: activeGift?.name || "",
                    selectedGiftId: activeGift?._id || "",
                }),
            });

            const result = await response.json();

            if (response.ok && result.success) {
                setIsSubmitted(true);
                return { ok: true as const };
            }
            return { ok: false as const, message: result.message || "신청 처리에 실패했습니다." };
        } catch (error) {
            console.error("Submission error:", error);
            return {
                ok: false as const,
                message: error instanceof Error ? error.message : "신청 중 오류가 발생했습니다. 다시 시도해주세요.",
            };
        } finally {
            setIsSubmitting(false);
        }
    };

    useEffect(() => {
        if (productType) {
            setFormData(prev => ({ ...prev, selectedProduct: productType }));
        }
    }, [productType]);

    useEffect(() => {
        if (isOpen && !document.getElementById("daum-postcode-script") && !isPremiumMallMode) {
            const script = document.createElement("script");
            script.id = "daum-postcode-script";
            script.src = "//t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
            script.async = true;
            document.body.appendChild(script);
        }
    }, [isOpen, isPremiumMallMode]);

    const formatPhone = (value: string) => {
        const numbers = value.replace(/[^0-9]/g, "");
        if (numbers.length <= 3) return numbers;
        if (numbers.length <= 7) return `${numbers.slice(0, 3)}-${numbers.slice(3)}`;
        if (numbers.length <= 11) return `${numbers.slice(0, 3)}-${numbers.slice(3, 7)}-${numbers.slice(7)}`;
        return `${numbers.slice(0, 3)}-${numbers.slice(3, 7)}-${numbers.slice(7, 11)}`;
    };

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const formatted = formatPhone(e.target.value);
        setFormData(prev => ({ ...prev, phone: formatted }));
    };

    const handleBirthdateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value.replace(/[^0-9]/g, "").slice(0, 8);
        setFormData(prev => ({ ...prev, birthdate: value }));
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
        }));
    };

    const openAddressSearch = () => {
        const daum = (window as any).daum;
        if (daum && daum.Postcode) {
            new daum.Postcode({
                oncomplete: (data: any) => {
                    let addr = data.roadAddress || data.address;
                    let extraAddr = '';

                    if (data.bname !== '' && /[동|로|가]$/g.test(data.bname)) {
                        extraAddr += data.bname;
                    }
                    if (data.buildingName !== '' && data.apartment === 'Y') {
                        extraAddr += (extraAddr !== '' ? ', ' + data.buildingName : data.buildingName);
                    }
                    if (extraAddr !== '') {
                        extraAddr = ' (' + extraAddr + ')';
                    }

                    setFormData(prev => ({
                        ...prev,
                        zonecode: data.zonecode,
                        address: addr + extraAddr,
                    }));
                },
            }).open();
        } else {
            alert("주소 검색 서비스를 로딩 중입니다. 잠시 후 다시 시도해주세요.");
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const currentProduct = formData.selectedProduct || productType;
        const isSmartCare = SMARTCARE_PRODUCT_TYPES.includes(currentProduct);
        const isHappy450 = ["happy450", "더 해피 450", "더 해피 450 ONE"].includes(currentProduct);

        if (isPremiumMallMode) {
            // Validation for premium mall mode
            if (!selectedUnit) {
                alert("가입 구좌를 선택해주세요.");
                return;
            }

            // Redirect logic
            let redirectUrl = "";
            if (isHappy450) {
                const happy450Mapping: Record<string, string> = {
                    "1": "https://www.premiummall.co.kr/rental/list-view.html?uid=1447",
                    "2": "https://www.premiummall.co.kr/rental/list-view.html?uid=1448",
                    "3": "https://www.premiummall.co.kr/rental/list-view.html?uid=1449"
                };
                redirectUrl = happy450Mapping[selectedUnit];
            } else if (isSmartCare) {
                let planName = "";
                let slotCount = Number(selectedUnit);

                if (selectedPlanId === "sc4_2") {
                    planName = "스마트케어 4더블";
                    slotCount = 2;
                } else if (selectedPlanId === "sc5_1") {
                    planName = "스마트케어 5";
                    slotCount = 1;
                } else if (selectedPlanId === "sc5_2") {
                    planName = "스마트케어 5더블";
                    slotCount = 2;
                } else if (selectedPlanId === "sc5_3") {
                    planName = "스마트케어 5트리플";
                    slotCount = 3;
                } else if (selectedPlanId === "sc5_4") {
                    planName = "스마트케어 5쿼드";
                    slotCount = 4;
                } else {
                    const currentPlan = (careProducts || []).find(cp => cp._id === selectedPlanId);
                    if (currentPlan) {
                        planName = currentPlan.name;
                        slotCount = currentPlan.slotCount;
                    }
                }

                // 스마트케어4더블 2구좌: https://www.premiummall.co.kr/rental/list-view.html?uid=1512
                // 스마트케어 5 1구좌: https://www.premiummall.co.kr/rental/list-view.html?uid=1511
                // 스마트케어 5 2구좌: https://www.premiummall.co.kr/rental/list-view.html?uid=1513
                // 스마트케어 5 3구좌: https://www.premiummall.co.kr/rental/list-view.html?uid=1514
                // 스마트케어 5 4구좌: https://www.premiummall.co.kr/rental/list-view.html?uid=1515
                if (planName.includes("4더블") || (slotCount === 2 && planName.includes("4"))) {
                    redirectUrl = "https://www.premiummall.co.kr/rental/list-view.html?uid=1512";
                } else if (planName.includes("5더블") || (slotCount === 2 && (planName.includes("5") || !planName.includes("4")))) {
                    redirectUrl = "https://www.premiummall.co.kr/rental/list-view.html?uid=1513";
                } else if (slotCount === 1 || planName === "스마트케어 5" || (planName.includes("스마트케어") && planName.includes("5") && !planName.includes("더블") && !planName.includes("트리플") && !planName.includes("쿼드"))) {
                    redirectUrl = "https://www.premiummall.co.kr/rental/list-view.html?uid=1511";
                } else if (slotCount === 3 || planName.includes("5트리플") || planName.includes("트리플")) {
                    redirectUrl = "https://www.premiummall.co.kr/rental/list-view.html?uid=1514";
                } else if (slotCount === 4 || planName.includes("5쿼드") || planName.includes("쿼드")) {
                    redirectUrl = "https://www.premiummall.co.kr/rental/list-view.html?uid=1515";
                } else if (selectedUnit === "1") {
                    redirectUrl = "https://www.premiummall.co.kr/rental/list-view.html?uid=1511";
                } else if (selectedUnit === "2") {
                    redirectUrl = "https://www.premiummall.co.kr/rental/list-view.html?uid=1512";
                } else if (selectedUnit === "3") {
                    redirectUrl = "https://www.premiummall.co.kr/rental/list-view.html?uid=1514";
                } else if (selectedUnit === "4") {
                    redirectUrl = "https://www.premiummall.co.kr/rental/list-view.html?uid=1515";
                } else {
                    redirectUrl = "https://www.premiummall.co.kr/rental/list-view.html?uid=1511";
                }
            }

            if (redirectUrl) {
                window.open(redirectUrl, "_blank");
                onClose();
            } else {
                alert("상품 정보가 올바르지 않습니다.");
            }
            return;
        }

        // Validation for name & phone
        if (!formData.name.trim()) {
            alert("성함을 입력해주세요.");
            return;
        }
        if (!formData.phone.trim()) {
            alert("연락처를 입력해주세요.");
            return;
        }

        // Validation for Birthdate (only for 스마트케어)
        if (isSmartCare && formData.birthdate.length !== 8) {
            alert("생년월일은 8자리 숫자로 입력해주세요 (예: 19800101)");
            return;
        }

        // Validation for preferredTime
        if (!formData.preferredTime) {
            alert("통화가능 시간을 선택해주세요.");
            return;
        }

        const result = await submitApplication();
        if (!result.ok) {
            alert(result.message);
        }
    };

    const handleMpSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        clearMpErrors();

        const focusAndScroll = (el: HTMLElement | null) => {
            if (!el) return;
            el.focus({ preventScroll: true });
            const dialog = mpDialogRef.current;
            if (!dialog) return;
            const bounds = dialog.getBoundingClientRect();
            const rect = el.getBoundingClientRect();
            if (rect.top < bounds.top + 12 || rect.bottom > bounds.bottom - 20) {
                el.scrollIntoView({ block: "center" });
            }
        };

        if (!formData.name.trim()) {
            setMpContactError("이름을 입력해 주세요.");
            focusAndScroll(mpNameRef.current);
            return;
        }
        if (!/^010-\d{4}-\d{4}$/.test(formData.phone)) {
            setMpContactError("010으로 시작하는 11자리를 입력해 주세요.");
            focusAndScroll(mpPhoneRef.current);
            return;
        }
        if (!formData.preferredTime) {
            setMpTimeError("통화 가능한 시간을 선택해 주세요.");
            focusAndScroll(mpFirstSlotRef.current);
            return;
        }
        if (!formData.privacyAgreed) {
            setMpConsentError("개인정보 수집·이용 동의가 필요합니다.");
            focusAndScroll(mpConsentRef.current);
            return;
        }

        const unitForSubmit = selectedUnit === "3" ? "3" : "1";
        const result = await submitApplication(unitForSubmit);
        if (!result.ok) {
            setMpSubmitError(result.message);
        }
    };

    const handleClose = () => {
        setFormData({
            name: "",
            phone: "",
            birthdate: "",
            gender: "-",
            zonecode: "",
            address: "",
            addressDetail: "",
            selectedProduct: productType || "",
            preferredTime: "",
            inquiry: "",
            privacyAgreed: false,
        });
        setIsSubmitted(false);
        setMpTermsOpen(false);
        clearMpErrors();
        onClose();
    };

    useEffect(() => {
        if (!isOpen || !isMpTheme) return;
        setMpTermsOpen(false);
        clearMpErrors();
        const nextUnit = initialUnit === "3" ? "3" : "1";
        setSelectedUnit(nextUnit);
        setIsSubmitted(false);
        setFormData(prev => ({
            ...prev,
            name: "",
            phone: "",
            preferredTime: "",
            privacyAgreed: false,
            selectedProduct: productType || "happy450",
        }));
        const raf = requestAnimationFrame(() => {
            if (mpDialogRef.current) mpDialogRef.current.scrollTop = 0;
            mpDismissRef.current?.focus({ preventScroll: true });
        });
        return () => cancelAnimationFrame(raf);
    }, [isOpen, isMpTheme, initialUnit, productType]);

    useEffect(() => {
        if (isOpen && isMpTheme && isSubmitted) {
            if (mpDialogRef.current) mpDialogRef.current.scrollTop = 0;
            mpDoneRef.current?.focus({ preventScroll: true });
        }
    }, [isOpen, isMpTheme, isSubmitted]);

    useEffect(() => {
        if (!isOpen || variant !== "drawer") return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [isOpen, variant, onClose]);

    if (!isOpen) return null;

    const currentProd = formData.selectedProduct || productType;
    const isSmartCareCurrent = SMARTCARE_PRODUCT_TYPES.includes(currentProd);
    const activeCareProducts = (careProducts && careProducts.length > 0)
        ? careProducts.filter(cp => cp.productType !== "standard" && !cp.name.includes("더해피450"))
        : [
            { _id: "sc4_2", name: "스마트케어 4더블", slotCount: 2 },
            { _id: "sc5_1", name: "스마트케어 5", slotCount: 1 },
            { _id: "sc5_2", name: "스마트케어 5더블", slotCount: 2 },
            { _id: "sc5_3", name: "스마트케어 5트리플", slotCount: 3 },
            { _id: "sc5_4", name: "스마트케어 5쿼드", slotCount: 4 },
        ];
    const selectedPlanObj = activeCareProducts.find(cp => cp._id === selectedPlanId);

    if (isMpTheme) {
        const mpUnit = selectedUnit === "3" ? "3" : "1";
        return (
            <div
                className="mpInquiryOverlay"
                role="dialog"
                aria-modal="true"
                aria-labelledby={isSubmitted ? "mp-receiptTitle" : "mp-formHeading"}
                aria-describedby={isSubmitted ? "mp-summary mp-receiptNote" : "mp-privacyNotice"}
                onClick={handleClose}
            >
                <aside
                    ref={mpDialogRef}
                    className="mpInquiry"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="drawer">
                        <div className="head">
                            <span className="productMark">
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5l8-3Z" fill="currentColor" stroke="none" />
                                    <path d="m8.4 11.7 2.6 2.6 4.7-5.1" stroke="#0c1d3d" strokeWidth="2.1" />
                                </svg>
                                더 해피 450 ONE
                            </span>
                            <button
                                ref={mpDismissRef}
                                type="button"
                                className="mpDismiss"
                                aria-label="상담창 닫기"
                                onClick={handleClose}
                            >
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="m5 5 14 14m0-14L5 19" />
                                </svg>
                            </button>
                        </div>

                        {!isSubmitted ? (
                            <div id="mp-formArea">
                                <div className="formIntro">
                                    <h2 id="mp-formHeading">
                                        밀리패스 <em>간편 상담 신청</em>
                                    </h2>
                                    <p className="formsub">
                                        <svg viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zm13 1h1.5a3 3 0 0 1 0 6h-1.8M8 6c2-2-2-2 0-4m4 4c2-2-2-2 0-4M2 21h18" />
                                        </svg>
                                        상담 완료 시 <b>커피 쿠폰</b>을 드려요.
                                    </p>
                                </div>

                                <form id="mp-request" autoComplete="off" noValidate onSubmit={handleMpSubmit}>
                                    <fieldset>
                                        <legend>관심 구좌</legend>
                                        <div className="unitOptions">
                                            <button
                                                type="button"
                                                aria-pressed={mpUnit === "1"}
                                                onClick={() => setSelectedUnit("1")}
                                            >
                                                <b>1구좌</b>
                                                <span>기본형</span>
                                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                                    <path d="m5 12 4.4 4.5L19 7" />
                                                </svg>
                                            </button>
                                            <button
                                                type="button"
                                                aria-pressed={mpUnit === "3"}
                                                onClick={() => setSelectedUnit("3")}
                                            >
                                                <b>3구좌</b>
                                                <span>가족형</span>
                                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                                    <path d="m5 12 4.4 4.5L19 7" />
                                                </svg>
                                            </button>
                                        </div>
                                    </fieldset>

                                    <div className="fieldGroup">
                                        <div className="fields">
                                            <label htmlFor="mp-fullName">
                                                이름
                                                <input
                                                    ref={mpNameRef}
                                                    id="mp-fullName"
                                                    name="name"
                                                    type="text"
                                                    placeholder="홍길동"
                                                    maxLength={25}
                                                    enterKeyHint="next"
                                                    value={formData.name}
                                                    aria-invalid={mpContactError && !formData.name.trim() ? "true" : undefined}
                                                    aria-describedby={mpContactError && !formData.name.trim() ? "mp-contactError" : undefined}
                                                    onChange={(e) => {
                                                        handleChange(e);
                                                        if (mpContactError || mpSubmitError) clearMpErrors();
                                                    }}
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                                                            e.preventDefault();
                                                            mpPhoneRef.current?.focus();
                                                        }
                                                    }}
                                                    required
                                                />
                                            </label>
                                            <label htmlFor="mp-tel">
                                                휴대폰 번호
                                                <input
                                                    ref={mpPhoneRef}
                                                    id="mp-tel"
                                                    name="phone"
                                                    type="tel"
                                                    inputMode="numeric"
                                                    maxLength={13}
                                                    placeholder="010-0000-0000"
                                                    enterKeyHint="done"
                                                    value={formData.phone}
                                                    aria-invalid={mpContactError && formData.name.trim() && !/^010-\d{4}-\d{4}$/.test(formData.phone) ? "true" : undefined}
                                                    aria-describedby={mpContactError && formData.name.trim() && !/^010-\d{4}-\d{4}$/.test(formData.phone) ? "mp-contactError" : undefined}
                                                    onChange={(e) => {
                                                        handlePhoneChange(e);
                                                        if (mpContactError || mpSubmitError) clearMpErrors();
                                                    }}
                                                    required
                                                />
                                            </label>
                                        </div>
                                        <p className="fieldError" id="mp-contactError" role="alert">
                                            {mpContactError}
                                        </p>
                                    </div>

                                    <fieldset>
                                        <legend>
                                            통화 가능한 시간 <small>평일</small>
                                        </legend>
                                        <div className="mpSlots">
                                            {TIME_SLOTS.map((slot, idx) => (
                                                <button
                                                    key={slot}
                                                    ref={idx === 0 ? mpFirstSlotRef : undefined}
                                                    type="button"
                                                    aria-pressed={formData.preferredTime === slot}
                                                    aria-invalid={idx === 0 && mpTimeError ? "true" : undefined}
                                                    aria-describedby={idx === 0 && mpTimeError ? "mp-timeError" : undefined}
                                                    onClick={() => {
                                                        setFormData(prev => ({ ...prev, preferredTime: slot }));
                                                        if (mpTimeError || mpSubmitError) clearMpErrors();
                                                    }}
                                                >
                                                    {slot}
                                                </button>
                                            ))}
                                        </div>
                                        <p className="fieldError" id="mp-timeError" role="alert">
                                            {mpTimeError}
                                        </p>
                                    </fieldset>

                                    {gifts.length > 0 && (
                                        <fieldset>
                                            <legend>
                                                사은품 선택 <small>{gifts.length === 1 ? "자동 선택됨" : "택 1"}</small>
                                            </legend>
                                            <div className={`mpGifts ${gifts.length === 1 ? "single" : ""}`}>
                                                {gifts.map((g) => {
                                                    const isSel = activeGift?._id === g._id;
                                                    const thumb = g.resolvedThumbnailUrl || g.thumbnailUrl;
                                                    return (
                                                        <button
                                                            key={g._id}
                                                            type="button"
                                                            className="mpGiftBtn"
                                                            aria-pressed={isSel}
                                                            onClick={() => {
                                                                setInternalGiftId(g._id);
                                                                onSelectGiftId?.(g._id);
                                                            }}
                                                        >
                                                            {thumb && <img src={thumb} alt={g.name} />}
                                                            <span>{g.name}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            {activeGift?.notice && (
                                                <p className="mpGiftNotice">※ {activeGift.notice}</p>
                                            )}
                                        </fieldset>
                                    )}

                                    <div className="accept">
                                        <label htmlFor="mp-consent">
                                            <input
                                                ref={mpConsentRef}
                                                type="checkbox"
                                                id="mp-consent"
                                                name="privacyAgreed"
                                                className="mpConsent"
                                                checked={formData.privacyAgreed}
                                                aria-invalid={mpConsentError ? "true" : undefined}
                                                aria-describedby={mpConsentError ? "mp-consentError" : undefined}
                                                onChange={(e) => {
                                                    handleChange(e);
                                                    if (mpConsentError || mpSubmitError) clearMpErrors();
                                                }}
                                                required
                                            />
                                            <span>
                                                개인정보 수집·이용 동의 <b>(필수)</b>
                                            </span>
                                        </label>
                                        <button
                                            type="button"
                                            className="mpTermsToggle"
                                            aria-controls="mp-privacy"
                                            aria-expanded={mpTermsOpen}
                                            onClick={() => {
                                                const next = !mpTermsOpen;
                                                setMpTermsOpen(next);
                                                if (next) {
                                                    requestAnimationFrame(() => {
                                                        mpPrivacyRef.current?.scrollIntoView({ block: "nearest" });
                                                    });
                                                }
                                            }}
                                        >
                                            {mpTermsOpen ? "접기" : "보기"}
                                        </button>
                                    </div>
                                    <p className="fieldError" id="mp-consentError" role="alert">
                                        {mpConsentError}
                                    </p>

                                    <div id="mp-privacy" ref={mpPrivacyRef} className="mpPrivacy" hidden={!mpTermsOpen}>
                                        ㈜소노스테이션은 더 해피 450 ONE의 상품 소개·상담 접수 및 계약 체결을 위해 성명, 연락처를 수집·이용합니다. 수집일부터 30일 또는 목적 달성 시까지 보관합니다. 위탁업체는 라이프앤조이, ㈜한국특수정보인증원, 한국보험금융㈜, ㈜효성ITX입니다. 동의를 거부할 수 있으며 거부 시 상담 신청이 제한됩니다.
                                    </div>

                                    <div id="mp-error" className="fieldError" role="alert">
                                        {mpSubmitError}
                                    </div>

                                    <button className="apply" type="submit" disabled={isSubmitting}>
                                        <svg viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="m7 3 3 5-2.4 2a13 13 0 0 0 6.4 6.4l2-2.4 5 3-.8 3.2c-.5 2.8-8.2-.4-12.8-5S.1 3.9 3.8 3.3L7 3Z" />
                                        </svg>
                                        {isSubmitting ? "신청 접수 중..." : "상담 신청하기"}
                                    </button>
                                    <p id="mp-privacyNotice" className="note">
                                        <svg viewBox="0 0 24 24" aria-hidden="true">
                                            <rect x="4" y="10" width="16" height="12" rx="3" />
                                            <path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2" />
                                        </svg>
                                        입력하신 정보는 상담 접수 목적으로만 안전하게 이용됩니다.
                                    </p>
                                </form>
                            </div>
                        ) : (
                            <div id="mp-receipt" className="mpReceipt">
                                <div className="confirmMark">
                                    <svg viewBox="0 0 24 24" aria-hidden="true">
                                        <path d="m5 12 4.4 4.5L19 7" />
                                    </svg>
                                </div>
                                <h2 id="mp-receiptTitle">
                                    상담 신청이 <em>완료되었습니다</em>
                                </h2>
                                <p id="mp-summary" className="mpSummary" role="status">
                                    {mpUnit}구좌 · 평일 {formData.preferredTime}
                                    {activeGift ? ` · ${activeGift.name}` : ""}
                                </p>
                                <p id="mp-receiptNote" className="mpReceiptNote">
                                    선택하신 통화 가능 시간에 전문 플래너가
                                    <br />
                                    순차적으로 연락드리겠습니다.
                                </p>
                                <button ref={mpDoneRef} type="button" className="apply" onClick={handleClose}>
                                    확인
                                </button>
                            </div>
                        )}
                    </div>
                </aside>
            </div>
        );
    }

    if (variant === "drawer") {
        return (
            <div
                className="fixed inset-0 z-[9999] bg-[#0b1220]/50 backdrop-blur-[3px] flex justify-end animate-drawer-fade"
                role="dialog"
                aria-modal="true"
                aria-label={
                    isMilipassEvent
                        ? "밀리패스 전용 빠른 상담 신청"
                        : productType === "happy450"
                          ? "더 해피 450 ONE 빠른 상담 신청"
                          : "스마트케어 빠른 상담 신청"
                }
                onClick={handleClose}
            >
                <aside
                    className="relative h-full w-full max-w-[min(540px,100%)] bg-[#f3f6fa] shadow-[-12px_0_60px_rgba(17,28,51,0.24)] border-l border-[#111c33]/10 flex flex-col overflow-hidden animate-drawer-slide text-[#111c33]"
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Topbar */}
                    <div className="h-[62px] px-5 flex items-center justify-between bg-[#f9fbfe]/95 backdrop-blur-md border-b border-[#111c33]/10 shrink-0 z-10">
                        <div className="flex items-center gap-2.5 font-extrabold text-[15px] text-[#111c33]">
                            <span className="w-7 h-7 rounded-lg bg-[#111c33] text-white grid place-items-center text-xs font-black shrink-0">
                                S
                            </span>
                            <span>
                                {isPremiumMallMode
                                    ? "프리미엄몰 접수"
                                    : isMilipassEvent
                                      ? "밀리패스 전용 빠른 상담 신청"
                                      : productType === "happy450"
                                        ? "더 해피 450 ONE 빠른 상담 신청"
                                        : "스마트케어 빠른 상담 신청"}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={handleClose}
                            className="inline-flex items-center gap-1.5 border border-[#111c33]/15 bg-white text-[#111c33] rounded-full px-3.5 py-1.5 text-xs font-bold hover:bg-[#e7edf5] hover:border-[#1e3a6d] transition-colors cursor-pointer"
                        >
                            닫기 ✕
                        </button>
                    </div>

                    {/* Scrollable Body */}
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3.5 no-scrollbar">
                        {/* Hero Card */}
                        {isMilipassEvent ? (
                            <div className="rounded-[18px] overflow-hidden shadow-lg border border-[#0b4f78]/30 bg-[#073654]">
                                <img
                                    src="/images/happy450-pass/milipass-consult-banner.png"
                                    alt="소노호텔앤리조트·오션월드 다 누리고 만기 시 100% 환급, 상담 완료하면 메가커피 쿠폰 전원 증정"
                                    className="w-full h-auto block"
                                />
                            </div>
                        ) : productType === "happy450" ? (
                            <div className="rounded-[18px] bg-gradient-to-br from-[#111c33] via-[#182642] to-[#1e3a6d] text-white p-5 shadow-lg">
                                <span className="inline-block px-2.5 py-1 rounded-full bg-[#6899de]/20 border border-[#6899de]/40 text-[#9bc0f5] text-[11px] font-extrabold tracking-tight mb-2.5">
                                    1분 간편 접수 · 전문 플래너 안내
                                </span>
                                <h2 className="text-[19px] sm:text-[21px] font-extrabold leading-snug tracking-tight mb-1.5">
                                    소노호텔앤리조트 · GC헬스케어 혜택과<br />만기 100% 환급을 한 번에
                                </h2>
                                <p className="text-xs sm:text-[13px] text-[#c7d5ea] leading-relaxed">
                                    간단한 정보만 남겨주시면, 더 해피 450 ONE 상품 혜택과
                                    구좌별 납입 조건을 친절하게 안내해 드립니다.
                                </p>
                            </div>
                        ) : (
                            <div className="rounded-[18px] bg-gradient-to-br from-[#111c33] via-[#182642] to-[#1e3a6d] text-white p-5 shadow-lg">
                                <span className="inline-block px-2.5 py-1 rounded-full bg-[#6899de]/20 border border-[#6899de]/40 text-[#9bc0f5] text-[11px] font-extrabold tracking-tight mb-2.5">
                                    1분 간편 접수 · 전문 플래너 안내
                                </span>
                                <h2 className="text-[19px] sm:text-[21px] font-extrabold leading-snug tracking-tight mb-1.5">
                                    원하는 가전과 상조 혜택을<br />한 번에 상담받아 보세요.
                                </h2>
                                <p className="text-xs sm:text-[13px] text-[#c7d5ea] leading-relaxed">
                                    간단한 정보만 남겨주시면, 원하시는 가전제품 지원 조건과
                                    구좌별 납입 혜택을 친절하게 안내해 드립니다.
                                </p>
                            </div>
                        )}

                        {isSubmitted ? (
                            <div className="rounded-[18px] bg-[#f9fbfe] border border-[#cfd8e6] p-7 text-center space-y-4 shadow-sm" role="status">
                                <div className="w-14 h-14 rounded-full bg-[#e7edf5] text-[#1e3a6d] mx-auto grid place-items-center text-2xl font-black">
                                    ✓
                                </div>
                                <h3 className="text-lg font-extrabold text-[#111c33]">상담 신청이 완료되었습니다!</h3>
                                <p className="text-xs sm:text-[13px] text-[#526077] leading-relaxed">
                                    남겨주신 연락처로 전문 플래너가 순차적으로 연락드리겠습니다.
                                </p>
                                <div className="rounded-xl bg-[#f3f6fa] border border-[#cfd8e6] p-3.5 text-left text-xs leading-7 text-[#111c33]">
                                    <div><strong>신청상품:</strong> {selectedPlanObj ? `${selectedPlanObj.name} (${selectedPlanObj.slotCount}구좌)` : `${selectedUnit}구좌`}</div>
                                    {selectedAppliance && <div><strong>선택가전:</strong> {selectedAppliance}</div>}
                                    {activeGift && <div><strong>선택 사은품:</strong> 🎁 {activeGift.name}</div>}
                                    <div><strong>연락처:</strong> {formData.phone}</div>
                                    <div><strong>통화가능 시간:</strong> {formData.preferredTime}</div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleClose}
                                    className="w-full h-11 rounded-xl bg-[#111c33] hover:bg-[#1e3a6d] text-white text-sm font-extrabold transition-colors cursor-pointer"
                                >
                                    확인
                                </button>
                            </div>
                        ) : (
                            <form id="inquiry-drawer-form" onSubmit={handleSubmit} className="rounded-[18px] bg-[#f9fbfe] border border-[#cfd8e6] p-4 sm:p-5 space-y-4 shadow-sm break-keep">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-[#111c33] mb-1.5">
                                            성함 <span className="text-[#2563eb] font-extrabold">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            name="name"
                                            value={formData.name}
                                            onChange={handleChange}
                                            className="w-full rounded-[11px] border-[1.5px] border-[#cfd8e6] bg-white px-3.5 py-2.5 text-sm font-medium text-[#111c33] placeholder:text-[#8f9db3] focus:border-[#1e3a6d] focus:ring-2 focus:ring-[#6899de]/20 outline-none transition-all"
                                            placeholder="홍길동"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-[#111c33] mb-1.5">
                                            연락처 <span className="text-[#2563eb] font-extrabold">*</span>
                                        </label>
                                        <input
                                            type="tel"
                                            name="phone"
                                            value={formData.phone}
                                            onChange={handlePhoneChange}
                                            inputMode="numeric"
                                            className="w-full rounded-[11px] border-[1.5px] border-[#cfd8e6] bg-white px-3.5 py-2.5 text-sm font-medium text-[#111c33] placeholder:text-[#8f9db3] focus:border-[#1e3a6d] focus:ring-2 focus:ring-[#6899de]/20 outline-none transition-all"
                                            placeholder="010-1234-5678"
                                            required
                                        />
                                    </div>
                                </div>

                                {isSmartCareCurrent && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold text-[#111c33] mb-1.5">
                                                생년월일 (8자리) <span className="text-[#2563eb] font-extrabold">*</span>
                                            </label>
                                            <input
                                                type="tel"
                                                name="birthdate"
                                                value={formData.birthdate}
                                                onChange={handleBirthdateChange}
                                                inputMode="numeric"
                                                maxLength={8}
                                                className="w-full rounded-[11px] border-[1.5px] border-[#cfd8e6] bg-white px-3.5 py-2.5 text-sm font-medium text-[#111c33] placeholder:text-[#8f9db3] focus:border-[#1e3a6d] focus:ring-2 focus:ring-[#6899de]/20 outline-none transition-all"
                                                placeholder="19800101"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-[#111c33] mb-1.5">
                                                성별 <span className="text-[#2563eb] font-extrabold">*</span>
                                            </label>
                                            <div className="grid grid-cols-2 gap-2">
                                                {["남", "여"].map((g) => {
                                                    const active = formData.gender === (g === "남" ? "남성" : "여성");
                                                    return (
                                                        <button
                                                            key={g}
                                                            type="button"
                                                            onClick={() => setFormData(prev => ({ ...prev, gender: g === "남" ? "남성" : "여성" }))}
                                                            className={`py-2.5 rounded-[11px] border-[1.5px] text-sm font-bold transition-all cursor-pointer ${
                                                                active
                                                                    ? "bg-[#e7edf5] border-[#1e3a6d] text-[#111c33] shadow-[0_0_0_1px_#1e3a6d_inset]"
                                                                    : "bg-white border-[#cfd8e6] text-[#526077] hover:border-[#6899de]"
                                                            }`}
                                                        >
                                                            {g}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <span className="block text-xs font-bold text-[#111c33] mb-1.5">
                                        통화가능 시간 <span className="text-[#2563eb] font-extrabold">*</span>
                                    </span>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                        {TIME_SLOTS.map((slot) => {
                                            const active = formData.preferredTime === slot;
                                            return (
                                                <button
                                                    key={slot}
                                                    type="button"
                                                    onClick={() => setFormData(prev => ({ ...prev, preferredTime: slot }))}
                                                    className={`py-2 px-2.5 rounded-[9px] border text-xs font-bold transition-all cursor-pointer ${
                                                        active
                                                            ? "bg-[#111c33] border-[#111c33] text-white shadow-sm"
                                                            : "bg-white border-[#cfd8e6] text-[#111c33] hover:border-[#6899de]"
                                                    }`}
                                                >
                                                    {slot}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {["happy450", "더 해피 450", "더 해피 450 ONE"].includes(formData.selectedProduct || productType) && (
                                    <div>
                                        <span className="block text-xs font-bold text-[#111c33] mb-1.5">
                                            가입 구좌 선택 <span className="text-[#2563eb] font-extrabold">*</span>
                                        </span>
                                        <div className="grid grid-cols-3 gap-1.5">
                                            {["1", "2", "3"].map((u) => {
                                                const active = selectedUnit === u;
                                                return (
                                                    <button
                                                        key={u}
                                                        type="button"
                                                        onClick={() => setSelectedUnit(u)}
                                                        className={`py-2.5 px-2 rounded-[11px] border-[1.5px] text-xs font-bold transition-all cursor-pointer ${
                                                            active
                                                                ? "bg-[#e7edf5] border-[#1e3a6d] text-[#111c33] shadow-[0_0_0_1px_#1e3a6d_inset]"
                                                                : "bg-white border-[#cfd8e6] text-[#526077] hover:border-[#6899de]"
                                                        }`}
                                                    >
                                                        {u}구좌
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {isSmartCareCurrent && (
                                    <div className="space-y-3.5">
                                        <div>
                                            <span className="block text-xs font-bold text-[#111c33] mb-1.5">가입 상품 선택</span>
                                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                                {activeCareProducts.map((cp) => {
                                                    const active = selectedPlanId === cp._id;
                                                    return (
                                                        <button
                                                            key={cp._id}
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedPlanId(cp._id);
                                                                setSelectedUnit(cp.slotCount.toString());
                                                                setSelectedAppliance(isPremiumMallMode ? "" : "상담 시 결정");
                                                                if (productListRef.current) {
                                                                    productListRef.current.scrollTop = 0;
                                                                }
                                                            }}
                                                            className={`py-2.5 px-2 rounded-[11px] border-[1.5px] transition-all flex flex-col items-center justify-center cursor-pointer ${
                                                                active
                                                                    ? "bg-[#e7edf5] border-[#1e3a6d] text-[#111c33] shadow-[0_0_0_1px_#1e3a6d_inset]"
                                                                    : "bg-white border-[#cfd8e6] text-[#526077] hover:border-[#6899de]"
                                                            }`}
                                                        >
                                                            <span className={`text-[10px] font-bold mb-0.5 ${active ? "text-[#1e3a6d]" : "text-[#7a889e]"}`}>{cp.name}</span>
                                                            <span className="text-xs font-black text-[#111c33]">{cp.slotCount}구좌</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {!isPremiumMallMode && (
                                            <div>
                                                <span className="block text-xs font-bold text-[#111c33] mb-1.5">가전제품 선택</span>
                                                <div
                                                    ref={productListRef}
                                                    className="flex flex-col h-[200px] sm:h-[240px] overflow-y-auto border-[1.5px] border-[#cfd8e6] bg-white rounded-[12px] divide-y divide-[#e7edf5] no-scrollbar"
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedAppliance("상담 시 결정")}
                                                        className={`w-full py-2.5 px-3.5 text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer ${
                                                            selectedAppliance === "상담 시 결정"
                                                                ? "bg-[#e7edf5] text-[#111c33] font-extrabold"
                                                                : "bg-white text-[#334155] hover:bg-[#f3f6fa]"
                                                        }`}
                                                    >
                                                        <span>상담 시 결정</span>
                                                        {selectedAppliance === "상담 시 결정" && (
                                                            <span className="text-[#1e3a6d] text-xs shrink-0 font-extrabold ml-2">✓ 선택됨</span>
                                                        )}
                                                    </button>
                                                    {allAppliances
                                                        .filter(item => {
                                                            return selectedPlanId
                                                                ? (item.careProductId === selectedPlanId ||
                                                                   (!item.careProductId && (item.slotCount || 4).toString() === selectedUnit))
                                                                : (item.slotCount || 4).toString() === selectedUnit;
                                                        })
                                                        .map((item, idx) => {
                                                            const displayLabel = formatApplianceText(item.brand, item.name, item.model);
                                                            const applianceValue = formatApplianceText(item.brand, item.name, item.model);
                                                            const active = selectedAppliance === applianceValue;
                                                            return (
                                                                <button
                                                                    key={idx}
                                                                    type="button"
                                                                    onClick={() => setSelectedAppliance(applianceValue)}
                                                                    className={`w-full py-2.5 px-3.5 text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer ${
                                                                        active
                                                                            ? "bg-[#e7edf5] text-[#111c33] font-extrabold"
                                                                            : "bg-white text-[#334155] hover:bg-[#f3f6fa]"
                                                                    }`}
                                                                >
                                                                    <span className="truncate">{displayLabel}</span>
                                                                    {active && (
                                                                        <span className="text-[#1e3a6d] text-xs shrink-0 font-extrabold ml-2">✓ 선택됨</span>
                                                                    )}
                                                                </button>
                                                            );
                                                        })}
                                                </div>
                                                {selectedAppliance && selectedAppliance !== "상담 시 결정" && (
                                                    <div className="mt-2 p-3 bg-[#e7edf5] border border-[#6899de]/50 rounded-[11px]">
                                                        <span className="text-[11px] font-bold text-[#1e3a6d] block mb-0.5">선택하신 제품</span>
                                                        <div className="font-bold text-[#111c33] text-xs break-keep leading-snug">{selectedAppliance}</div>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {!isPremiumMallMode && (
                                            <div>
                                                <label className="block text-xs font-bold text-[#111c33] mb-1.5">주소</label>
                                                <div className="flex gap-2 mb-2">
                                                    <input
                                                        type="text"
                                                        value={formData.zonecode}
                                                        readOnly
                                                        inputMode="numeric"
                                                        className="flex-1 rounded-[11px] border-[1.5px] border-[#cfd8e6] bg-white px-3.5 py-2.5 text-sm text-[#111c33] placeholder:text-[#8f9db3] outline-none"
                                                        placeholder="우편번호"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={openAddressSearch}
                                                        className="bg-[#111c33] hover:bg-[#1e3a6d] text-white text-xs font-bold px-4 rounded-[11px] transition-colors shrink-0 cursor-pointer"
                                                    >
                                                        주소 검색
                                                    </button>
                                                </div>
                                                <input
                                                    type="text"
                                                    value={formData.address}
                                                    readOnly
                                                    className="w-full rounded-[11px] border-[1.5px] border-[#cfd8e6] bg-white px-3.5 py-2.5 text-sm text-[#111c33] placeholder:text-[#8f9db3] outline-none mb-2"
                                                    placeholder="기본 주소"
                                                />
                                                <input
                                                    type="text"
                                                    name="addressDetail"
                                                    value={formData.addressDetail}
                                                    onChange={handleChange}
                                                    className="w-full rounded-[11px] border-[1.5px] border-[#cfd8e6] bg-white px-3.5 py-2.5 text-sm text-[#111c33] placeholder:text-[#8f9db3] focus:border-[#1e3a6d] focus:ring-2 focus:ring-[#6899de]/20 outline-none transition-all"
                                                    placeholder="상세 주소"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}

                                {gifts.length > 0 && (
                                    <div className="space-y-2">
                                        <span className="block text-xs font-bold text-[#111c33]">
                                            🎁 사은품 선택{" "}
                                            <span className="font-medium text-[#1e3a6d]">
                                                ({gifts.length === 1 ? "자동 선택됨" : "원하시는 사은품을 선택하세요"})
                                            </span>
                                        </span>
                                        <div className={`grid gap-2 ${gifts.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                                            {gifts.map((g) => {
                                                const isSel = activeGift?._id === g._id;
                                                const thumb = g.resolvedThumbnailUrl || g.thumbnailUrl;
                                                return (
                                                    <button
                                                        key={g._id}
                                                        type="button"
                                                        onClick={() => {
                                                            setInternalGiftId(g._id);
                                                            onSelectGiftId?.(g._id);
                                                        }}
                                                        className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition cursor-pointer ${
                                                            isSel
                                                                ? "border-[#6899de] bg-[#eef4fc] ring-1 ring-[#6899de]"
                                                                : "border-[#cfd8e6] bg-white hover:border-[#6899de]"
                                                        }`}
                                                    >
                                                        {thumb && (
                                                            <img
                                                                src={thumb}
                                                                alt={g.name}
                                                                className="w-11 h-11 rounded-lg object-cover shrink-0 bg-[#e7edf5]"
                                                            />
                                                        )}
                                                        <div className="min-w-0 flex-1">
                                                            <div className="text-xs font-bold text-[#111c33] line-clamp-2">
                                                                {g.name}
                                                            </div>
                                                            {isSel && (
                                                                <span className="text-[10px] font-extrabold text-[#1e3a6d]">
                                                                    ✓ 선택됨
                                                                </span>
                                                            )}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {activeGift?.notice && (
                                            <p className="text-[11px] text-[#334155] bg-[#eef4fc] border border-[#cfd8e6] rounded-lg p-2 whitespace-pre-line">
                                                ※ {activeGift.notice}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {!isPremiumMallMode && (
                                    <div className="rounded-xl bg-[#f3f6fa] border border-[#cfd8e6] p-3.5 space-y-2.5">
                                        <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-[#111c33]">
                                            <input
                                                type="checkbox"
                                                checked={formData.privacyAgreed}
                                                onChange={handleChange}
                                                name="privacyAgreed"
                                                className="w-4 h-4 rounded accent-[#1e3a6d] cursor-pointer"
                                                required
                                            />
                                            <span>개인정보 수집 및 이용 동의 <span className="text-[#2563eb]">(필수)</span></span>
                                        </label>
                                        <div className="text-[11px] text-[#526077] leading-relaxed max-h-[110px] overflow-y-auto pr-1 space-y-1">
                                            <p className="font-bold text-[#111c33]">
                                                [{isMilipassEvent || productType === "happy450" ? "더해피450 one" : "스마트케어"} 상품 가입을 위한 개인정보 수집, 이용 및 위탁 안내]
                                            </p>
                                            <p>
                                                ㈜소노스테이션은 {isMilipassEvent || productType === "happy450" ? "더해피450 one" : "스마트케어"} 상품 가입을 위하여 성명, 연락처(이동전화/유선전화)를 수집·이용하며, 수집일로부터 30일 또는 목적 달성 시까지 보관합니다.
                                            </p>
                                            <p>
                                                취급 위탁업체:{" "}
                                                {isMilipassEvent
                                                    ? "라이프앤조이, (주)한국특수정보인증원, 한국보험금융(주), (주)효성ITX"
                                                    : `라이프앤조이, ${partnerName || "파트너사"}, (주)효성ITX`}{" "}
                                                (상품 소개, 상담접수, 계약체결)
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </form>
                        )}
                    </div>

                    {/* Sticky Footbar */}
                    {!isSubmitted && (
                        <div className="px-5 py-3 bg-[#f9fbfe]/95 backdrop-blur-md border-t border-[#111c33]/10 shrink-0">
                            <button
                                type="submit"
                                form="inquiry-drawer-form"
                                disabled={isSubmitting}
                                className="w-full h-12 rounded-xl bg-[#111c33] hover:bg-[#1e3a6d] text-white text-[15px] font-extrabold shadow-lg transition-all disabled:opacity-50 cursor-pointer"
                            >
                                {isSubmitting
                                    ? "신청 접수 중..."
                                    : isPremiumMallMode
                                      ? "프리미엄몰 접수 바로가기"
                                      : isMilipassEvent
                                        ? "상담 신청하고 커피 쿠폰 받기"
                                        : "상담 신청하기"}
                            </button>
                        </div>
                    )}
                </aside>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-sono-dark/60 backdrop-blur-sm" onClick={handleClose} />

            <div className="relative bg-white rounded-none shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto animate-slide-up no-scrollbar">
                <div className="sticky top-0 bg-white/80 backdrop-blur-md px-4 sm:px-6 md:px-8 py-3.5 sm:py-5 flex items-center justify-between border-b border-gray-100 z-10">
                    <h2 className="text-xl md:text-2xl font-bold text-sono-dark tracking-tight">
                        {isPremiumMallMode ? "프리미엄몰 접수" : "상담 신청"}
                    </h2>
                    <button onClick={handleClose} className="p-2 hover:bg-[#f2f4f6] rounded-none transition-colors">
                        <svg className="w-6 h-6 text-[#adb5bd]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {isSubmitted ? (
                    <div className="p-6 sm:p-10 md:p-12 text-center break-keep break-words">
                        <div className="w-16 md:w-20 h-16 md:h-20 rounded-none bg-[#00d084]/10 mx-auto mb-8 flex items-center justify-center text-[#00d084]">
                            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <h3 className="text-xl md:text-2xl font-bold text-sono-dark mb-4">신청이 완료되었습니다!</h3>
                        <p className="text-[#6b7684] font-medium mb-10 leading-relaxed text-sm md:text-base">곧 담당 플래너가 연락드리겠습니다.</p>
                        <button onClick={handleClose} className="bg-[#0c2340] hover:bg-[#0a1f38] text-white w-full py-4 rounded-none font-bold transition-colors shadow-lg">확인</button>
                    </div>
                ) : (showProductSelect && !formData.selectedProduct) ? (
                    <div className="p-6 md:p-8 min-h-[400px] flex flex-col justify-center">
                        <h3 className="text-2xl font-bold text-center mb-8 text-sono-dark">
                            상담받으실 상품을<br />선택해주세요
                        </h3>
                        <div className="grid grid-cols-1 gap-4">
                            <button
                                type="button"
                                onClick={() => {
                                    setFormData(prev => ({ ...prev, selectedProduct: "happy450" }));
                                    setSelectedUnit("1");
                                }}
                                className="group p-8 rounded-none bg-[#f2f4f6] hover:bg-sono-primary hover:text-white transition-all text-left relative overflow-hidden border-2 border-transparent hover:border-sono-primary/10 hover:shadow-xl hover:shadow-sono-primary/20"
                            >
                                <div className="relative z-10 flex items-center justify-between">
                                    <div>
                                        <span className="block text-sm font-bold text-[#8b95a1] mb-2 group-hover:text-white/80">여행, 웨딩, 칠순 등 라이프 서비스</span>
                                        <span className="block text-2xl font-bold text-sono-dark group-hover:text-white">더 해피 450 ONE</span>
                                    </div>
                                    <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                                    </div>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setFormData(prev => ({ ...prev, selectedProduct: "smartcare" }));
                                    setSelectedUnit("4");
                                }}
                                className="group p-8 rounded-none bg-[#f2f4f6] hover:bg-sono-primary hover:text-white transition-all text-left relative overflow-hidden border-2 border-transparent hover:border-sono-primary/10 hover:shadow-xl hover:shadow-sono-primary/20"
                            >
                                <div className="relative z-10 flex items-center justify-between">
                                    <div>
                                        <span className="block text-sm font-bold text-[#8b95a1] mb-2 group-hover:text-white/80">최신 가전제품 100% 지원 혜택</span>
                                        <span className="block text-2xl font-bold text-sono-dark group-hover:text-white">스마트케어</span>
                                    </div>
                                    <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                                    </div>
                                </div>
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-6 break-keep break-words min-w-0">
                        {isPremiumMallMode && (
                            <div className="text-center space-y-4 mb-4">
                                <img 
                                    src="https://res.cloudinary.com/dfkntvpmv/image/upload/v1781675975/logo_ewkbpd.png" 
                                    alt="Promotional Logo" 
                                    className="mx-auto max-w-[200px] h-auto"
                                />
                                <div className="bg-sono-primary/5 py-4 px-6 rounded-none border border-sono-primary/10">
                                    <p className="text-sono-dark font-black text-lg break-keep">
                                        본 상품은 <span className="text-sono-primary">&lt;프리미엄몰&gt;</span>을 통해서 접수 가능합니다.
                                    </p>
                                </div>
                            </div>
                        )}

                        {showProductSelect && (
                            <div>
                                <label className="input-label !text-[#4e5968] !font-bold mb-3 block">상품 선택</label>
                                <div className="grid grid-cols-2 gap-3">
                                    {[
                                        { value: "happy450", label: "더 해피 450 ONE" },
                                        { value: "smartcare", label: "스마트케어" },
                                    ].map((opt) => (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => {
                                                setFormData(prev => ({ ...prev, selectedProduct: opt.value }));
                                                if (opt.value === "happy450") setSelectedUnit("1");
                                                else if (opt.value === "smartcare") setSelectedUnit("4");
                                            }}
                                            className={`py-3 rounded-none font-bold text-sm transition-all border-none ${formData.selectedProduct === opt.value ? "bg-sono-primary text-white shadow-lg shadow-sono-primary/20" : "bg-[#f2f4f6] text-[#6b7684] hover:bg-gray-200"}`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {!isPremiumMallMode && (
                            <div className="grid md:grid-cols-2 gap-3.5 sm:gap-6 min-w-0">
                                <div>
                                    <label className="input-label !text-[#4e5968] !font-bold mb-2 block">성함 <span className="text-sono-primary">*</span></label>
                                    <input type="text" name="name" value={formData.name} onChange={handleChange} className="input-field !bg-[#f9fafb] !border-none !rounded-none !py-3 sm:!py-4" placeholder="홍길동" required />
                                </div>
                                <div>
                                    <label className="input-label !text-[#4e5968] !font-bold mb-2 block">연락처 <span className="text-sono-primary">*</span></label>
                                    <input type="tel" name="phone" value={formData.phone} onChange={handlePhoneChange} inputMode="numeric" className="input-field !bg-[#f9fafb] !border-none !rounded-none !py-3 sm:!py-4" placeholder="010-1234-5678" required />
                                </div>
                                {SMARTCARE_PRODUCT_TYPES.includes(formData.selectedProduct || productType) && (
                                    <>
                                        <div>
                                            <label className="input-label !text-[#4e5968] !font-bold mb-2 block">생년월일 (8자리) <span className="text-sono-primary">*</span></label>
                                            <input type="tel" name="birthdate" value={formData.birthdate} onChange={handleBirthdateChange} inputMode="numeric" maxLength={8} className="input-field !bg-[#f9fafb] !border-none !rounded-none !py-3 sm:!py-4" placeholder="19800101" required />
                                        </div>
                                        <div>
                                            <label className="input-label !text-[#4e5968] !font-bold mb-2 block">성별 <span className="text-sono-primary">*</span></label>
                                            <div className="flex bg-[#f9fafb] p-1 rounded-none h-[56px]">
                                                {["남", "여"].map((g) => (
                                                    <button
                                                        key={g}
                                                        type="button"
                                                        onClick={() => setFormData(prev => ({ ...prev, gender: g === "남" ? "남성" : "여성" }))}
                                                        className={`flex-1 rounded-none text-sm font-bold transition-all ${formData.gender === (g === "남" ? "남성" : "여성") ? "bg-white text-sono-primary shadow-sm" : "text-gray-400"}`}
                                                    >
                                                        {g}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </>
                                )}
                                <div className="col-span-1 md:col-span-2">
                                    <label className="input-label !text-[#4e5968] !font-bold mb-2 block">통화가능 시간 <span className="text-sono-primary">*</span></label>
                                    <select
                                        name="preferredTime"
                                        value={formData.preferredTime}
                                        onChange={handleChange}
                                        className="input-field !bg-[#f9fafb] !border-none !rounded-none !py-3 sm:!py-4 w-full cursor-pointer text-[#4e5968] font-medium"
                                        required
                                    >
                                        <option value="">통화가능 시간을 선택해주세요</option>
                                        <option value="10:00~11:00">10:00~11:00</option>
                                        <option value="11:00~12:00">11:00~12:00</option>
                                        <option value="14:00~15:00">14:00~15:00</option>
                                        <option value="15:00~16:00">15:00~16:00</option>
                                        <option value="16:00~17:00">16:00~17:00</option>
                                        <option value="17:00~18:00">17:00~18:00</option>
                                    </select>
                                </div>
                            </div>
                        )}

                        {SMARTCARE_PRODUCT_TYPES.includes(formData.selectedProduct || productType) && (
                            <div className="space-y-4 animate-fade-in">
                                <div>
                                    <label className="input-label !text-[#4e5968] !font-bold mb-3 block">가입 상품 선택</label>
                                    <div className="flex bg-[#f2f4f6] border border-gray-300 p-1 rounded-none flex-wrap gap-1">
                                        {((careProducts && careProducts.length > 0) 
                                            ? careProducts.filter(cp => cp.productType !== "standard" && !cp.name.includes("더해피450"))
                                            : [
                                                { _id: "sc4_2", name: "스마트케어 4더블", slotCount: 2 },
                                                { _id: "sc5_1", name: "스마트케어 5", slotCount: 1 },
                                                { _id: "sc5_2", name: "스마트케어 5더블", slotCount: 2 },
                                                { _id: "sc5_3", name: "스마트케어 5트리플", slotCount: 3 },
                                                { _id: "sc5_4", name: "스마트케어 5쿼드", slotCount: 4 },
                                            ]
                                        ).map((cp) => (
                                            <button
                                                key={cp._id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedPlanId(cp._id);
                                                    setSelectedUnit(cp.slotCount.toString());
                                                    setSelectedAppliance(isPremiumMallMode ? "" : "상담 시 결정");
                                                    if (productListRef.current) {
                                                        productListRef.current.scrollTop = 0;
                                                    }
                                                }}
                                                className={`flex-1 min-w-[80px] py-2 md:py-3 rounded-none transition-all flex flex-col items-center justify-center ${selectedPlanId === cp._id ? "bg-[#0c2340] text-white shadow-md font-bold" : "bg-white text-[#4e5968] hover:bg-gray-50"}`}
                                            >
                                                <span className={`text-[9px] font-bold mb-0.5 ${selectedPlanId === cp._id ? "text-white/80" : "text-gray-400"}`}>{cp.name}</span>
                                                <span className={`text-sm font-black ${selectedPlanId === cp._id ? "text-white" : "text-sono-dark"}`}>{cp.slotCount}구좌</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                        {!isPremiumMallMode && (
                                    <div>
                                        <label className="input-label !text-[#4e5968] !font-bold mb-3 block">가전제품 선택</label>
                                        <div
                                            ref={productListRef}
                                            className="flex flex-col h-[240px] sm:h-[340px] overflow-y-auto border border-gray-300 bg-white rounded-none divide-y divide-gray-200 no-scrollbar min-w-0"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => setSelectedAppliance("상담 시 결정")}
                                                className={`w-full py-2.5 px-4 text-xs font-bold transition-all text-left flex items-center justify-between ${
                                                    selectedAppliance === "상담 시 결정"
                                                        ? "bg-[#fff3cd] text-[#0c2340] font-extrabold"
                                                        : "bg-white text-gray-700 hover:bg-gray-50"
                                                }`}
                                            >
                                                <span>상담 시 결정</span>
                                                {selectedAppliance === "상담 시 결정" && (
                                                    <span className="text-[#0c2340] text-xs shrink-0 font-bold ml-2">✓ 선택됨</span>
                                                )}
                                            </button>
                                            {allAppliances
                                                .filter(item => {
                                                    return selectedPlanId 
                                                        ? (item.careProductId === selectedPlanId || 
                                                           (!item.careProductId && (item.slotCount || 4).toString() === selectedUnit))
                                                        : (item.slotCount || 4).toString() === selectedUnit;
                                                })
                                                .map((item, idx) => {
                                                    const displayLabel = formatApplianceText(item.brand, item.name, item.model);
                                                    const applianceValue = formatApplianceText(item.brand, item.name, item.model);

                                                    return (
                                                        <button
                                                            key={idx}
                                                            type="button"
                                                            onClick={() => setSelectedAppliance(applianceValue)}
                                                            className={`w-full py-2.5 px-4 text-xs font-bold transition-all text-left flex items-center justify-between ${
                                                                selectedAppliance === applianceValue
                                                                    ? "bg-[#fff3cd] text-[#0c2340] font-extrabold"
                                                                    : "bg-white text-gray-700 hover:bg-gray-50"
                                                            }`}
                                                        >
                                                            <span className="truncate">{displayLabel}</span>
                                                            {selectedAppliance === applianceValue && (
                                                                <span className="text-[#0c2340] text-xs shrink-0 font-bold ml-2">✓ 선택됨</span>
                                                            )}
                                                        </button>
                                                    )
                                                })
                                            }
                                        </div>
                                        {selectedAppliance && selectedAppliance !== "상담 시 결정" && (
                                            <div className="mt-3 p-4 bg-[#fff3cd] border border-[#d69e2e] rounded-none shadow-sm animate-fade-in">
                                                <span className="text-xs font-bold text-[#0c2340] block mb-1">선택하신 제품</span>
                                                <div className="font-bold text-sono-dark text-sm break-keep leading-snug">{selectedAppliance}</div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {["happy450", "더 해피 450", "더 해피 450 ONE"].includes(formData.selectedProduct || productType) && (
                            <div className="space-y-4 animate-fade-in">
                                <div>
                                    <label className="input-label !text-[#4e5968] !font-bold mb-3 block">가입 구좌 선택</label>
                                    <div className="flex bg-[#f2f4f6] border border-gray-300 p-1 rounded-none gap-1">
                                        {["1", "2", "3"].map((u) => (
                                            <button
                                                key={u}
                                                type="button"
                                                onClick={() => setSelectedUnit(u)}
                                                className={`flex-1 py-2.5 rounded-none text-sm font-bold transition-all ${selectedUnit === u ? "bg-[#0c2340] text-white shadow-md font-bold" : "bg-white text-[#4e5968] hover:bg-gray-50"}`}
                                            >
                                                {u}구좌
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {SMARTCARE_PRODUCT_TYPES.includes(formData.selectedProduct || productType) && !isPremiumMallMode && (
                            <div>
                                <label className="input-label !text-[#4e5968] !font-bold mb-2 block">주소</label>
                                <div className="flex gap-2 mb-2">
                                    <input type="text" value={formData.zonecode} readOnly inputMode="numeric" className="input-field !bg-[#f9fafb] !border-none !rounded-none !py-3 sm:!py-4 flex-1" placeholder="우편번호" />
                                    <button type="button" onClick={openAddressSearch} className="bg-[#0c2340] hover:bg-[#0a1f38] text-white font-bold px-6 rounded-none transition-colors">검색</button>
                                </div>
                                <input type="text" value={formData.address} readOnly className="input-field !bg-[#f9fafb] !border-none !rounded-none !py-3 sm:!py-4 mb-2" placeholder="기본 주소" />
                                <input type="text" name="addressDetail" value={formData.addressDetail} onChange={handleChange} className="input-field !bg-[#f9fafb] !border-none !rounded-none !py-3 sm:!py-4" placeholder="상세 주소" />
                            </div>
                        )}

                        {gifts.length > 0 && (
                            <div className="space-y-2">
                                <label className="input-label !text-[#4e5968] !font-bold block">
                                    🎁 사은품 선택{" "}
                                    <span className="text-xs font-medium text-[#8a5d3b]">
                                        ({gifts.length === 1 ? "자동 선택됨" : "원하시는 사은품을 선택하세요"})
                                    </span>
                                </label>
                                <div
                                    className={`grid gap-2 ${
                                        gifts.length === 1 ? "grid-cols-1" : "grid-cols-2"
                                    }`}
                                >
                                    {gifts.map((g) => {
                                        const isSel = activeGift?._id === g._id;
                                        const thumb = g.resolvedThumbnailUrl || g.thumbnailUrl;
                                        return (
                                            <button
                                                key={g._id}
                                                type="button"
                                                onClick={() => {
                                                    setInternalGiftId(g._id);
                                                    onSelectGiftId?.(g._id);
                                                }}
                                                className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition ${
                                                    isSel
                                                        ? "border-[#b98a6a] bg-[#fdf7ef] ring-1 ring-[#b98a6a]"
                                                        : "border-gray-200 bg-white hover:border-gray-300"
                                                }`}
                                            >
                                                {thumb && (
                                                    <img
                                                        src={thumb}
                                                        alt={g.name}
                                                        className="w-11 h-11 rounded object-cover shrink-0 bg-gray-100"
                                                    />
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-xs font-bold text-[#2b2119] line-clamp-2">
                                                        {g.name}
                                                    </div>
                                                    {isSel && (
                                                        <span className="text-[10px] font-bold text-[#8a5d3b]">
                                                            ✓ 선택됨
                                                        </span>
                                                    )}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                                {activeGift?.notice && (
                                    <p className="text-[11px] text-[#6b503d] bg-[#fdf7ef] border border-[#e5d7c4] rounded p-2 whitespace-pre-line">
                                        ※ {activeGift.notice}
                                    </p>
                                )}
                            </div>
                        )}

                        {!isPremiumMallMode && (
                            <div className="space-y-4">
                                <div className="bg-[#f9fafb] border border-gray-100 rounded-none p-4 text-[11px] text-[#8b95a1] leading-relaxed max-h-[160px] overflow-y-auto no-scrollbar">
                                    {(() => {
                                        const currentProd = formData.selectedProduct || productType;
                                        const isSmartCare = SMARTCARE_PRODUCT_TYPES.includes(currentProd);
                                        const displayProductName = isSmartCare ? "스마트케어" : "더해피450 one";
                                        const displayPurpose = isSmartCare ? "스마트케어 상품 소개, 계약상담, 계약체결" : "더해피450 one 상품 소개, 계약상담, 계약체결";
                                        const displayWorkContent = isSmartCare ? "스마트케어" : "더해피450 one";
                                        
                                        return (
                                            <>
                                                <p className="font-bold text-[#4e5968] mb-2">[{displayProductName} 상품 가입을 위한 개인정보 수집, 이용 및 위탁 안내]</p>
                                                <p className="mb-4">㈜소노스테이션은 {displayProductName} 상품 가입을 위하여 회원님의 개인정보를 아래와 같이 수집, 이용 및 위탁하고자 합니다.</p>
                                                
                                                <p className="font-bold text-[#6b7684] mb-1">1. 개인정보 수집 및 이용 동의 (필수사항)</p>
                                                <ul className="space-y-0.5 mb-4 list-none pl-0">
                                                    <li>▷ 수집, 이용하는 자 : ㈜소노스테이션</li>
                                                    <li>▷ 수집, 이용하려는 개인정보 항목: 성명, 연락처(이동전화 | 유선전화)</li>
                                                    <li>▷ 개인정보 수집, 이용 및 위탁 목적 : {displayPurpose}</li>
                                                    <li>▷ 개인정보 보유 기간 : 개인정보 수집 및 이용 동의일로부터 30일 또는 수집/이용 목적 달성 시까지</li>
                                                </ul>
                                                
                                                <p className="mb-4">* 고객님은 위의 개인정보 수집, 이용 및 위탁 대한 동의를 거부하실 수 있습니다. 그러나 동의를 거부할 경우 상품 가입 등 서비스 제공에 제한을 받을 수 있습니다.</p>
                                                
                                                <p className="font-bold text-[#6b7684] mb-1">2. 개인정보 취급업무 위탁 안내</p>
                                                <ul className="space-y-0.5 list-none pl-0">
                                                    <li>
                                                        ▷ 취급을 위탁받는 자(수탁업체) :{" "}
                                                        {isMilipassEvent
                                                            ? "라이프앤조이, (주)한국특수정보인증원, 한국보험금융(주), (주)효성ITX"
                                                            : `라이프앤조이, ${partnerName || "파트너사"}, (주)효성ITX`}
                                                    </li>
                                                    <li>▷ 업무내용 : {displayWorkContent} 상품 소개, 상담접수, 계약체결</li>
                                                </ul>
                                            </>
                                        );
                                    })()}
                                </div>

                                <div className="bg-[#f2f4f6] rounded-none p-6">
                                    <label className="flex items-center gap-3 cursor-pointer">
                                        <input type="checkbox" checked={formData.privacyAgreed} onChange={handleChange} name="privacyAgreed" className="w-5 h-5 rounded-none border-gray-300 text-sono-primary focus:ring-sono-primary" required />
                                        <span className="text-sm font-bold text-[#4e5968]">개인정보 활용 동의 <span className="text-sono-primary">(필수)</span></span>
                                    </label>
                                </div>
                            </div>
                        )}

                        <button 
                            type="submit" 
                            disabled={isSubmitting} 
                            className="bg-[#0c2340] hover:bg-[#0a1f38] text-white w-full py-3 sm:py-4.5 text-base sm:text-xl font-bold transition-colors disabled:opacity-50 !rounded-none shadow-xl shadow-[#0c2340]/10"
                        >
                            {isSubmitting ? "데이터 저장 중..." : (isPremiumMallMode ? "프리미엄몰 접수 바로가기" : "상담 신청하기")}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
