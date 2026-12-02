export const DEFAULT_SPREADSHEET_ID = "1RbI3ODRrSlYWWex22cgOw_NUfnM9vWba7fUdKeUwtug";
export const PRE_SEP_CANCEL_SHEET_NAME = "~26.09 가입건 중 해약건";
export const COMBINED_SHEET_NAME = "결합품목 가입요청";
export const DEFAULT_RECRUITER_NAME = "김지훈";

export interface ChannelMappingRule {
    partnerId?: string;
    partnerName?: string;
    excelChannelName?: string;
    memo?: string;
}

/**
 * 전화번호를 본사 구글 시트 규칙(010-####-0000)에 맞게 마스킹합니다.
 */
export function maskPhoneForSheet(rawPhone?: string): string {
    const trimmed = String(rawPhone || "").trim();
    if (!trimmed) return "";

    // 이미 마스킹된 형식 (010-####-1234, 010-****-1234 등)
    const maskedMatch = trimmed.match(/^(0\d{1,2})\s*[-.]?\s*[#*]{3,4}\s*[-.]?\s*(\d{4})$/);
    if (maskedMatch) {
        return `${maskedMatch[1]}-####-${maskedMatch[2]}`;
    }

    const digits = trimmed.replace(/[^0-9]/g, "");
    if (digits.length === 11) {
        return `${digits.slice(0, 3)}-####-${digits.slice(7)}`;
    }
    if (digits.length === 10) {
        if (digits.startsWith("02")) {
            return `02-####-${digits.slice(6)}`;
        }
        return `${digits.slice(0, 3)}-####-${digits.slice(6)}`;
    }
    if (digits.length >= 8) {
        const prefix = digits.startsWith("02") ? "02" : digits.slice(0, 3);
        const last4 = digits.slice(-4);
        return `${prefix}-####-${last4}`;
    }
    return trimmed;
}

/**
 * 시트 등록 전 마스킹 형식(010-####-0000 등) 유효성 검사
 */
export function isValidMaskedPhone(phone?: string): boolean {
    if (!phone) return false;
    return /^0\d{1,2}-####-\d{4}$/.test(phone.trim());
}

/**
 * 마스킹 여부와 무관하게 (앞자리 + 뒤 4자리) 비교 키 추출
 */
export function extractPhoneMatchParts(phone?: string): {
    prefix: string;
    last4: string;
    fullDigits: string;
    isMasked: boolean;
} | null {
    const raw = String(phone || "").trim();
    if (!raw) return null;

    const isMasked = /[#*]/.test(raw);
    if (isMasked) {
        const m = raw.match(/(0\d{1,2})\D*[#*]+\D*(\d{4})/);
        if (m) {
            return { prefix: m[1], last4: m[2], fullDigits: "", isMasked: true };
        }
        const digits = raw.replace(/[^0-9]/g, "");
        if (digits.length >= 6) {
            const prefix = digits.startsWith("02") ? "02" : digits.slice(0, 3);
            return { prefix, last4: digits.slice(-4), fullDigits: "", isMasked: true };
        }
        return null;
    }

    const digits = raw.replace(/[^0-9]/g, "");
    if (digits.length < 8) return null;
    const prefix = digits.startsWith("02") ? "02" : digits.slice(0, 3);
    const last4 = digits.slice(-4);
    return { prefix, last4, fullDigits: digits, isMasked: false };
}

/**
 * DB 전체 전화번호(010-1234-5678)와 시트 마스킹 전화번호(010-####-5678) 매칭
 */
export function phonesMatch(phoneA?: string, phoneB?: string): boolean {
    const a = extractPhoneMatchParts(phoneA);
    const b = extractPhoneMatchParts(phoneB);
    if (!a || !b) return false;

    if (!a.isMasked && !b.isMasked && a.fullDigits && b.fullDigits) {
        return a.fullDigits === b.fullDigits;
    }
    return a.prefix === b.prefix && a.last4 === b.last4;
}

/**
 * 시트 날짜 문자열 정규화 ("2026- 10- 28" -> "2026-10-28")
 */
export function normalizeSheetDate(raw?: string | number | null): string {
    if (raw === undefined || raw === null) return "";
    const str = String(raw).trim();
    if (!str) return "";

    // Excel/Sheets serial date
    const num = Number(str);
    if (!Number.isNaN(num) && num > 30000 && num < 60000) {
        const d = new Date((num - 25569) * 86400 * 1000);
        return d.toISOString().slice(0, 10);
    }

    // "2026- 10- 28", "2026. 11. 2", "2026/11/02"
    const cleaned = str.replace(/\s+/g, "");
    const m = cleaned.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    if (m) {
        return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    }

    // "26.12.02"
    const shortM = cleaned.match(/^(\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    if (shortM) {
        return `20${shortM[1]}-${shortM[2].padStart(2, "0")}-${shortM[3].padStart(2, "0")}`;
    }

    return str;
}

/**
 * KST 현재 날짜 (YYYY-MM-DD)
 */
export function getKSTToday(): string {
    const now = new Date();
    const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    return kst.toISOString().slice(0, 10);
}

/**
 * 구글 시트 등록 대상 상품 여부 판별 (더 해피 450 ONE만 대상, 스마트케어/마음든든 제외)
 */
export function isHappy450ForSheet(productType?: string): boolean {
    const pt = String(productType || "").toLowerCase().trim();
    if (!pt) return false;
    if (
        pt.includes("smart") ||
        pt.includes("스마트") ||
        pt.includes("결합") ||
        pt.includes("maeum") ||
        pt.includes("마음든든")
    ) {
        return false;
    }
    return pt.includes("450") || pt.includes("해피") || pt.includes("happy");
}

/**
 * 상품 유형에 따라 일반상조 시트 vs 결합품목 시트 판정
 */
export function resolveSheetProductKind(
    productType?: string,
    products?: string
): "general" | "combined" {
    const pt = String(productType || "").toLowerCase().trim();
    if (pt.includes("smart") || pt.includes("스마트") || pt.includes("결합")) {
        return "combined";
    }
    if (pt.includes("450") || pt.includes("해피") || pt.includes("happy")) {
        return "general";
    }
    if (products && String(products).trim() !== "" && String(products).trim() !== "-") {
        return "combined";
    }
    return "general";
}

/**
 * 신청일 기준 대상 시트명 계산 (예: "26.12월 일반상조" 또는 "결합품목 가입요청")
 */
export function resolveTargetSheetName(
    options: {
        productType?: string;
        products?: string;
        applicationDate?: string;
    },
    availableSheetTitles?: string[]
): { sheetName: string; kind: "general" | "combined" } {
    const kind = resolveSheetProductKind(options.productType, options.products);
    if (kind === "combined") {
        if (availableSheetTitles && availableSheetTitles.length > 0) {
            const matched = availableSheetTitles.find((t) =>
                t.replace(/\s+/g, "").includes("결합품목")
            );
            if (matched) return { sheetName: matched, kind };
        }
        return { sheetName: COMBINED_SHEET_NAME, kind };
    }

    const refDate = normalizeSheetDate(options.applicationDate) || getKSTToday();
    const m = refDate.match(/^(\d{4})-(\d{2})/);
    const yy = m ? m[1].slice(-2) : getKSTToday().slice(2, 4);
    const mm = m ? m[2] : getKSTToday().slice(5, 7);
    const desired = `${yy}.${mm}월 일반상조`;

    if (availableSheetTitles && availableSheetTitles.length > 0) {
        const exact = availableSheetTitles.find(
            (t) => t.replace(/\s+/g, "") === desired.replace(/\s+/g, "")
        );
        if (exact) return { sheetName: exact, kind };

        // 해당 월 시트가 없으면 일반상조 월별 시트 중 최신 시트 선택
        const monthlySheets = availableSheetTitles
            .filter((t) => /^\d{2}\.\d{2}월\s*일반상조/.test(t.trim()))
            .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
        if (monthlySheets.length > 0) {
            return { sheetName: monthlySheets[0], kind };
        }
    }

    return { sheetName: desired, kind };
}

/**
 * 파트너 정보 및 채널 매핑 규칙으로 구글 시트 채널명 결정
 */
export function resolveSalesChannel(
    app: { partnerId?: string; partnerName?: string },
    channelMappings?: ChannelMappingRule[]
): string {
    const partnerId = String(app.partnerId || "").trim();
    const partnerName = String(app.partnerName || "").trim();

    if (Array.isArray(channelMappings) && channelMappings.length > 0) {
        const matched = channelMappings.find((m) => {
            if (!m) return false;
            const mId = String(m.partnerId || "").trim().toLowerCase();
            const mName = String(m.partnerName || "").trim().toLowerCase();
            const pId = partnerId.toLowerCase();
            const pName = partnerName.toLowerCase();
            return (
                (mId && (mId === pId || pId.includes(mId))) ||
                (mName && (mName === pName || pName.includes(mName)))
            );
        });
        if (matched?.excelChannelName) {
            return matched.excelChannelName;
        }
    }

    const lowerId = partnerId.toLowerCase();
    if (
        lowerId === "dlwodyd007" ||
        partnerName.includes("직영") ||
        partnerName.includes("이재용")
    ) {
        return "라이프앤조이_직영";
    }
    if (
        lowerId === "neora" ||
        partnerName.includes("베스트원") ||
        partnerName.includes("프리미엄") ||
        partnerName.includes("니오라")
    ) {
        return "라이프앤조이_프리미엄몰";
    }
    if (lowerId === "deaee" || partnerName.includes("딜애")) {
        return "라이프앤조이_딜애";
    }
    if (partnerName) {
        return partnerName.startsWith("라이프앤조이_")
            ? partnerName
            : `라이프앤조이_${partnerName.replace(/\s+/g, "")}`;
    }
    return "라이프앤조이_직영";
}

/**
 * 파트너 정보 및 채널 매핑 규칙(memo = 영업인)으로 구글 시트 R열 영업인 결정
 */
export function resolveSalesPerson(
    app: { partnerId?: string; partnerName?: string },
    channelMappings?: ChannelMappingRule[]
): string {
    const partnerId = String(app.partnerId || "").trim();
    const partnerName = String(app.partnerName || "").trim();

    if (Array.isArray(channelMappings) && channelMappings.length > 0) {
        const matched = channelMappings.find((m) => {
            if (!m) return false;
            const mId = String(m.partnerId || "").trim().toLowerCase();
            const mName = String(m.partnerName || "").trim().toLowerCase();
            const pId = partnerId.toLowerCase();
            const pName = partnerName.toLowerCase();
            return (
                (mId && (mId === pId || pId.includes(mId))) ||
                (mName && (mName === pName || pName.includes(mName)))
            );
        });
        if (matched?.memo && matched.memo.trim() !== "") {
            return matched.memo.trim();
        }
    }
    return "";
}

/**
 * 구좌 수 문자열에서 숫자만 추출 (예: "3구좌" -> "3")
 */
export function extractSlotCountNumber(planType?: string): string {
    const raw = String(planType || "").trim();
    const m = raw.match(/\d+/);
    return m ? m[0] : "1";
}

/**
 * 시트 탭이 동기화 대상인지 판별 및 유형 분류
 */
export function classifySheetTab(
    title: string
): "pre_sep_cancel" | "monthly_general" | "combined" | "other" {
    const compact = title.replace(/\s+/g, "");
    if (compact.includes("26.09") && compact.includes("해약")) {
        return "pre_sep_cancel";
    }
    if (compact.includes("결합품목") || compact.includes("결합")) {
        return "combined";
    }
    if (/^\d{2}\.\d{2}월일반상조/.test(compact)) {
        return "monthly_general";
    }
    return "other";
}
