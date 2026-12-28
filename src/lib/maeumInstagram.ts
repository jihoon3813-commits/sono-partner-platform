// Shared by the landing, the customer list and the admin statistics tab.
// Each ad has one CRM path and a fixed analytics-only variant. Never store a raw query or click ID.
const landing = "/products/maeum";
const campaign = "utm_source=instagram&utm_medium=paid_social&utm_campaign=maeum5_lpv";
export const maeumAds = [
    { id: "01_mother", label: "01 모녀" },
    { id: "02_calc36", label: "02 잔금 계산기" },
    { id: "03_timing", label: "03 면제 기간" },
    { id: "04_service", label: "04 의전 비용" },
    { id: "05_family", label: "05 부모님 두 분" },
].map(ad => ({ ...ad, path: landing + "?" + campaign + "&utm_content=" + ad.id }));

export function maeumSource(pathname: string, search: string) {
    if (pathname.replace(/\/$/, "") !== landing) return undefined;
    const params = new URLSearchParams(search);
    const values = new URLSearchParams(campaign);
    for (const [key, value] of values) {
        if (params.getAll(key).length !== 1 || params.get(key) !== value) return undefined;
    }
    const ids = params.getAll("utm_content");
    return ids.length === 1 ? maeumAds.find(ad => ad.id === ids[0]) : undefined;
}

export function currentMaeumSource() {
    if (typeof window === "undefined") return undefined;
    return maeumSource(window.location.pathname, window.location.search);
}

// A tagged link alone is also opened by link scanners and ad previews.
// Keep uncertain views separate, and never send a click ID or external referrer.
export function maeumViewPath(ad: typeof maeumAds[number], ua: string, referrer: string, search: string) {
    if (/meta-external|facebookexternalhit|facebot|facebookcatalog|crawler|spider|headlesschrome|\bbot\b|[a-z]+bot\b/i.test(ua)) return null;
    let fromInstagram = false;
    try {
        const ref = new URL(referrer);
        fromInstagram = ref.protocol === "https:" && /(^|\.)instagram\.com$/i.test(ref.hostname);
    } catch { /* Direct and privacy-preserving browsers can omit this. */ }
    const fromApp = /\bInstagram\b|FBAN\/Instagram/i.test(ua);
    const click = new URLSearchParams(search).get("fbclid")?.trim();
    return fromApp || fromInstagram || click ? ad.path + "&visit=ig" : ad.path;
}

export type MaeumRecord = {
    _id?: string;
    applicationNo?: string;
    partnerId?: string;
    productType?: string;
    landingUrl?: string;
    contractData?: unknown;
    createdAt?: string;
    status?: string;
};

export function recordedMaeumAd(record: MaeumRecord) {
    const saved = record.landingUrl;
    if (saved) return maeumAds.find(ad => ad.path === saved);
    const id = (record.contractData as { maeumInstagramAd?: unknown } | null)?.maeumInstagramAd;
    return id ? maeumAds.find(ad => ad.id === id) : undefined;
}

// Use the same active membership states as the admin overview. A signature,
// successful submission, or pending debit by itself is not an enrolment.
const joined = new Set(["정상가입", "1회출금", "배송완료", "정산예정", "정산완료"]);
const kst = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" });
type PathCount = { path: string; pv: number; uv: number };
export function maeumResults(
    paths: readonly PathCount[], records: readonly MaeumRecord[],
    start: string, end: string, partner: string,
) {
    const rows = maeumAds.map(ad => {
        const other = paths.find(row => row.path === ad.path);
        const hit = paths.find(row => row.path === ad.path + "&visit=ig");
        return { ...ad, pv: hit?.pv ?? 0, uv: hit?.uv ?? 0, unverified: other?.pv ?? 0, leads: 0,
            direct: 0, converted: 0, active: 0 };
    });
    const seen = new Set<string>();
    for (const record of records) {
        if (partner && record.partnerId !== partner) continue;
        if (record.productType?.replace(/\s/g, "") !== "마음든든5") continue;
        const ad = recordedMaeumAd(record);
        if (!ad || !record.createdAt) continue;
        const date = new Date(record.createdAt);
        if (!Number.isFinite(date.getTime())) continue;
        const day = kst.format(date);
        if ((start && day < start) || (end && day > end)) continue;
        const key = record._id || record.applicationNo;
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const row = rows.find(r => r.id === ad.id)!;
        const viaLead = record.landingUrl === ad.path;
        if (viaLead) row.leads++;
        else row.direct++;
        if (joined.has(record.status || "")) {
            row.active++;
            if (viaLead) row.converted++;
        }
    }
    return rows;
}
