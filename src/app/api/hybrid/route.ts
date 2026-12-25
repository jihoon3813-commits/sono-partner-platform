import { NextResponse } from "next/server";

const SONO_ORIGIN = "https://www.sonoimready.com";
const DEFAULT_SCRIPT_PATH = "/assets/scripts/conversion-services.js";

// https://www.sonoimready.com/submain/sc/chgServMain 의 전환서비스 카테고리 slug 매핑
const CATEGORY_SLUG_MAP: Record<string, string> = {
    "여행": "travel",
    "크루즈": "cruise",
    "골프": "golf",
    "교육/어학연수": "edu",
    "웨딩": "wedding",
    "쇼핑": "shopping",
    "리빙": "living",
    "장지": "funeral",
    "쉼케어": "funeral",
    travel: "travel",
    cruise: "cruise",
    golf: "golf",
    edu: "edu",
    wedding: "wedding",
    shopping: "shopping",
    living: "living",
    funeral: "funeral",
};

const CATEGORY_ALIAS_MAP: Record<string, string> = {
    "쉼케어": "장지",
    travel: "여행",
    cruise: "크루즈",
    golf: "골프",
    edu: "교육/어학연수",
    wedding: "웨딩",
    shopping: "쇼핑",
    living: "리빙",
    funeral: "장지",
};

interface SonoConversionProduct {
    category?: string;
    title?: string;
    description?: string;
    promotion?: string;
    conversion?: boolean;
    readycash?: boolean;
    price?: string | number;
    always?: boolean;
    start?: string;
    end?: string;
    image?: string;
    href?: string;
}

const REQUEST_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Referer": `${SONO_ORIGIN}/submain/sc/chgServMain`,
    "Accept": "text/html,application/javascript,application/json,*/*",
};

function toAbsoluteSonoUrl(path?: string): string {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    return `${SONO_ORIGIN}${path.startsWith("/") ? "" : "/"}${path}`;
}

function formatPrice(raw?: string | number): string {
    if (raw === undefined || raw === null || raw === "") return "가격 문의";
    const str = String(raw).trim();
    const cleaned = str.replace(/[,\s~]/g, "");
    if (/^\d+$/.test(cleaned)) {
        return `${Number(cleaned).toLocaleString("ko-KR")}원~`;
    }
    return str.endsWith("원") || str.endsWith("원~") ? str : `${str}`;
}

function getTodayKst(): string {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
}

function extractConversionProducts(scriptSource: string): SonoConversionProduct[] {
    const marker = "const conversionProducts =";
    const markerIdx = scriptSource.indexOf(marker);
    if (markerIdx === -1) {
        throw new Error("conversionProducts array not found in script");
    }
    const startIdx = scriptSource.indexOf("[", markerIdx);
    const endIdx = scriptSource.indexOf("];", startIdx);
    if (startIdx === -1 || endIdx === -1) {
        throw new Error("Invalid conversionProducts array boundaries");
    }
    const jsonText = scriptSource.slice(startIdx, endIdx + 1);
    const parsed = JSON.parse(jsonText);
    return Array.isArray(parsed) ? parsed : [];
}

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const requestedCategory = (searchParams.get("category") || "크루즈").trim();
        const slug = CATEGORY_SLUG_MAP[requestedCategory];
        const listPageUrl = slug
            ? `${SONO_ORIGIN}/front/sc/chgServList/${slug}`
            : `${SONO_ORIGIN}/front/sc/chgServList`;

        const pageRes = await fetch(listPageUrl, {
            method: "GET",
            cache: "no-store",
            headers: REQUEST_HEADERS,
        });

        if (!pageRes.ok) {
            return NextResponse.json(
                { success: false, message: `Failed to fetch Sono list page (${pageRes.status})` },
                { status: 502 }
            );
        }

        const html = await pageRes.text();
        const scriptMatch = html.match(/\/assets\/scripts\/conversion-services\.js(?:\?[^"'\s<>]*)?/);
        const scriptPath = scriptMatch ? scriptMatch[0] : DEFAULT_SCRIPT_PATH;
        const pageCategoryMatch = html.match(/data-category="([^"]+)"/);
        const targetCategory =
            pageCategoryMatch?.[1]?.trim() ||
            CATEGORY_ALIAS_MAP[requestedCategory] ||
            requestedCategory;

        const scriptRes = await fetch(toAbsoluteSonoUrl(scriptPath), {
            method: "GET",
            cache: "no-store",
            headers: REQUEST_HEADERS,
        });

        if (!scriptRes.ok) {
            return NextResponse.json(
                { success: false, message: `Failed to fetch Sono conversion script (${scriptRes.status})` },
                { status: 502 }
            );
        }

        const scriptText = await scriptRes.text();
        const products = extractConversionProducts(scriptText);
        const filtered = targetCategory
            ? products.filter((item) => item.category === targetCategory)
            : products;

        const todayKst = getTodayKst();

        const mappedItems = filtered.map((item) => {
            let period = "상시";
            if (item.always) {
                period = "상시";
            } else if (item.start || item.end) {
                if (item.start && item.end) period = `${item.start} ~ ${item.end}`;
                else if (item.start) period = `${item.start} ~`;
                else if (item.end) period = `~ ${item.end}`;
            }

            let status = "접수중";
            if (item.always) {
                status = "접수중";
            } else if (item.end && item.end < todayKst) {
                status = "접수마감";
            } else if (item.start && item.start > todayKst) {
                status = "대기";
            }

            const tags: string[] = [];
            if (item.promotion === "P" || item.promotion === "N" || item.promotion === "NEW") tags.push("신규");
            if (item.promotion === "R" || item.promotion === "RECOMMEND") tags.push("추천");
            if (item.promotion === "E" || item.promotion === "EVENT") tags.push("이벤트");
            if (item.conversion) tags.push("전환");
            if (item.readycash) tags.push("레디캐시");
            if (tags.length === 0) tags.push("전환", "레디캐시");

            return {
                name: item.title || "전환 상품",
                desc: item.description || "",
                price: formatPrice(item.price),
                period,
                tags,
                img: toAbsoluteSonoUrl(item.image),
                status,
                link: toAbsoluteSonoUrl(item.href) || listPageUrl,
            };
        });

        return NextResponse.json({
            success: true,
            category: targetCategory,
            sourceUrl: listPageUrl,
            items: mappedItems,
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Unknown error";
        console.error("Hybrid products fetch API error:", error);
        return NextResponse.json({ success: false, error: message }, { status: 500 });
    }
}
