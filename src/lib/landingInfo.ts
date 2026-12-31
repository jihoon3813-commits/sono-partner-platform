import { recordedMaeumAd } from "./maeumInstagram";

export interface LandingContext {
    landingKey: string;
    landingUrl: string;
}

export interface ResolvedLandingInfo {
    key: string;
    label: string;
    shortLabel: string;
    description: string;
    tone: "amber" | "blue" | "teal" | "navy" | "purple" | "green" | "gray";
    url: string;
    isInferred: boolean;
}

const LANDING_META: Record<
    string,
    {
        label: string;
        shortLabel: string;
        description: string;
        tone: ResolvedLandingInfo["tone"];
    }
> = {
    "happy450-pass": {
        label: "더해피450 밀리패스",
        shortLabel: "밀리패스",
        description: "밀리패스 전용 더 해피 450 ONE 신규 랜딩",
        tone: "amber",
    },
    "happy450-pass2": {
        label: "더해피450 밀리패스(기존)",
        shortLabel: "밀리패스2",
        description: "밀리패스 전용 더 해피 450 ONE 기존 랜딩",
        tone: "amber",
    },
    "happy450-new": {
        label: "더해피450 NEW",
        shortLabel: "450 NEW",
        description: "더 해피 450 ONE 신규 랜딩",
        tone: "blue",
    },
    "happy450-mili-new": {
        label: "더해피450 밀리 NEW",
        shortLabel: "밀리 NEW",
        description: "군장병 전용 더 해피 450 ONE 신규 랜딩",
        tone: "teal",
    },
    "happy450-mili": {
        label: "더해피450 밀리",
        shortLabel: "450 밀리",
        description: "군장병 전용 더 해피 450 ONE 랜딩",
        tone: "teal",
    },
    happy450: {
        label: "더해피450 기본",
        shortLabel: "450 기본",
        description: "더 해피 450 ONE 기본 랜딩",
        tone: "navy",
    },
    smartcare: {
        label: "스마트케어",
        shortLabel: "스마트케어",
        description: "스마트케어 가전결합 랜딩",
        tone: "purple",
    },
    "maeum-mili": {
        label: "마음든든 밀리",
        shortLabel: "마음 밀리",
        description: "마음든든 군장병 전용 랜딩",
        tone: "green",
    },
    "maeum-ad": {
        label: "마음든든 (광고)",
        shortLabel: "마음 광고",
        description: "마음든든 광고 랜딩",
        tone: "green",
    },
    maeum: {
        label: "마음든든",
        shortLabel: "마음든든",
        description: "마음든든 기본 랜딩",
        tone: "green",
    },
    "partner-inquiry": {
        label: "파트너 상담폼",
        shortLabel: "파트너폼",
        description: "파트너 전용 빠른 상담 접수 페이지",
        tone: "navy",
    },
    direct: {
        label: "직접 등록",
        shortLabel: "직접등록",
        description: "어드민/파트너 직접 등록",
        tone: "gray",
    },
};

export function inferLandingKeyFromPath(pathname?: string): string {
    const path = (pathname || "").toLowerCase();
    if (!path) return "";
    if (path.includes("happy450-pass2")) return "happy450-pass2";
    if (path.includes("happy450-pass")) return "happy450-pass";
    if (path.includes("happy450-new")) return "happy450-new";
    if (path.includes("happy450-mili-new")) return "happy450-mili-new";
    if (path.includes("happy450-mili")) return "happy450-mili";
    if (path.includes("happy450")) return "happy450";
    if (path.includes("smartcare")) return "smartcare";
    if (path.includes("maeum-mili")) return "maeum-mili";
    if (path.includes("maeum-ad")) return "maeum-ad";
    if (path.includes("maeum")) return "maeum";
    if (path.includes("/inquiry")) return "partner-inquiry";
    return "";
}

export function getCurrentLandingContext(explicitLandingKey?: string): LandingContext {
    const pathname = typeof window !== "undefined" ? window.location.pathname : "";
    const landingKey = (explicitLandingKey || "").trim() || inferLandingKeyFromPath(pathname);
    return {
        landingKey,
        landingUrl: pathname,
    };
}

export function resolveLandingInfo(app: {
    landingKey?: string;
    landingUrl?: string;
    productType?: string;
    accessPath?: string;
    contractData?: unknown;
}): ResolvedLandingInfo {
    const ad = recordedMaeumAd(app);
    if (ad) return {
        key: "maeum", label: "마음든든 5 · 인스타그램 " + ad.label,
        shortLabel: "인스타 " + ad.id.slice(0, 2),
        description: "인스타그램 광고 · " + ad.label + (app.landingUrl ? " · 상담 신청" : " · 직접 전자계약"),
        tone: "teal", url: "/products/maeum", isInferred: false,
    };
    const explicitKey = (app.landingKey || "").trim();
    const url = (app.landingUrl || "").trim();
    const inferredFromUrl = inferLandingKeyFromPath(url);
    const key = explicitKey || inferredFromUrl;

    if (key && LANDING_META[key]) {
        const meta = LANDING_META[key];
        return {
            key,
            label: meta.label,
            shortLabel: meta.shortLabel,
            description: meta.description,
            tone: meta.tone,
            url,
            isInferred: false,
        };
    }

    if (app.accessPath !== "H") {
        return {
            key: "direct",
            ...LANDING_META.direct,
            url,
            isInferred: !explicitKey,
        };
    }

    const pt = (app.productType || "").toLowerCase();
    if (pt.includes("밀리")) {
        return {
            key: "happy450-mili",
            label: "더해피450 밀리 (기존)",
            shortLabel: "450 밀리",
            description: "기존 접수 건 (상품명 기준 추정)",
            tone: "teal",
            url,
            isInferred: true,
        };
    }
    if (pt.includes("450")) {
        return {
            key: "happy450",
            label: "더해피450 (기존)",
            shortLabel: "더해피450",
            description: "기존 접수 건 (상품명 기준 추정)",
            tone: "navy",
            url,
            isInferred: true,
        };
    }
    if (pt.includes("스마트")) {
        return {
            key: "smartcare",
            label: "스마트케어 (기존)",
            shortLabel: "스마트케어",
            description: "기존 접수 건 (상품명 기준 추정)",
            tone: "purple",
            url,
            isInferred: true,
        };
    }
    if (pt.includes("마음든든") || pt.includes("maeum")) {
        return {
            key: "maeum",
            label: "마음든든 (기존)",
            shortLabel: "마음든든",
            description: "기존 접수 건 (상품명 기준 추정)",
            tone: "green",
            url,
            isInferred: true,
        };
    }

    return {
        key: "homepage",
        label: "홈페이지 유입 (기존)",
        shortLabel: "홈페이지",
        description: "랜딩 정보 도입 이전 홈페이지 유입 건",
        tone: "gray",
        url,
        isInferred: true,
    };
}

export const LANDING_FILTER_OPTIONS: Array<{ value: string; label: string }> = [
    { value: "all", label: "전체 랜딩" },
    { value: "happy450-pass", label: "더해피450 밀리패스" },
    { value: "happy450-pass2", label: "더해피450 밀리패스(기존)" },
    { value: "happy450-new", label: "더해피450 NEW" },
    { value: "happy450-mili", label: "더해피450 밀리" },
    { value: "happy450-mili-new", label: "더해피450 밀리 NEW" },
    { value: "happy450", label: "더해피450 기본" },
    { value: "smartcare", label: "스마트케어" },
    { value: "maeum-mili", label: "마음든든 밀리" },
    { value: "maeum", label: "마음든든" },
    { value: "partner-inquiry", label: "파트너 상담폼" },
    { value: "direct", label: "직접 등록" },
];
