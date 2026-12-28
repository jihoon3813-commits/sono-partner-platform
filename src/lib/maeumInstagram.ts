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

// One summary per page, stored with its existing visit. All values below are fixed
// enums. No field values, external URLs, customer numbers or event sequences.
const areas = {
    hero: "첫 화면", summary: "핵심 조건", structure: "납입·면제 기간", balance: "잔금 계산기",
    service: "의전서비스", refund: "해약환급금", hybrid: "전환서비스", membership: "멤버십",
    faq: "자주 묻는 질문", last: "하단 안내", other: "기타 구간",
};
const stages = {
    idle: "조작 미확인", view: "신청창 열기 전", chat: "채팅 후 신청창 열기 전",
    form: "신청창 열고 입력 전", input: "입력 중", agree: "동의 후 전송 전",
    invalid: "입력 확인 요청", failed: "접수 오류", pending: "전송 결과 미확인",
    contract: "직접 계약창 열기", success: "상담 접수 완료",
};
export type MaeumStage = keyof typeof stages;
type Area = keyof typeof areas;
const refPrefix = "utm://instagram/maeum-v1/";

function currentArea(): Area {
    const middle = window.innerHeight * 0.42;
    const blocks = document.querySelectorAll<HTMLElement>(".mv2-root main > section");
    for (const block of blocks) {
        const box = block.getBoundingClientRect();
        if (box.top > middle || box.bottom <= middle) continue;
        if (block.classList.contains("mv2-hero")) return "hero";
        if (block.classList.contains("mv2-summary")) return "summary";
        if (block.classList.contains("mv2-last")) return "last";
        if (Object.prototype.hasOwnProperty.call(areas, block.id)) return block.id as Area;
    }
    return "other";
}

export function observeMaeumVisit(write: (ref: string) => void) {
    let stage: MaeumStage = "idle";
    let visible = !document.hidden;
    let finished = false;
    let last: Area = "other";
    let frame = 0;
    const refresh = () => { if (!finished) last = currentArea(); };
    const scrolled = () => {
        if (!finished && !frame) frame = window.requestAnimationFrame(() => { frame = 0; refresh(); });
    };
    const finish = (reason: "sent" | "hide" | "leave") => {
        if (finished || !visible) return;
        if (reason !== "leave" && window.innerHeight > 0) refresh();
        finished = true;
        write(refPrefix + [stage, last, reason].join("/"));
    };
    function mark(value: MaeumStage) {
        if (finished) return;
        if (value === "view" && stage !== "idle") return;
        if (value === "chat" && stage !== "idle" && stage !== "view") return;
        stage = value;
        if (value === "success") finish("sent");
    }
    const interact = (e: Event) => { if (e.isTrusted) mark("view"); };
    const change = () => {
        if (document.hidden) finish("hide");
        else { visible = true; refresh(); }
    };
    const leave = () => finish("leave");
    const actions = ["pointerdown", "touchstart", "wheel", "keydown", "click"];
    for (const name of actions) window.addEventListener(name, interact, { passive: true, capture: true });
    document.addEventListener("visibilitychange", change);
    window.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("pagehide", leave);
    refresh();
    return {
        mark,
        stop(recordExit = true) {
            for (const name of actions) window.removeEventListener(name, interact, { capture: true });
            window.removeEventListener("scroll", scrolled);
            window.removeEventListener("pagehide", leave);
            if (frame) window.cancelAnimationFrame(frame);
            document.removeEventListener("visibilitychange", change);
            // A client-side page transition may unmount the component without pagehide.
            // The landing defers this call for one microtask during a React effect replay.
            if (recordExit) leave();
        },
    };
}

type VisitLog = { path?: string; visitorId?: string; referrer?: string; createdAt?: string };
const unfinished: readonly MaeumStage[] = ["view","chat","form","input","agree","invalid","failed"];
type Summary = { stage: MaeumStage; area: Area; hidden: boolean; stamp: string };
function summarizeVisits(rows: Summary[]) {
    const group = (key: keyof typeof stages) => rows.filter(v => v.stage === key).length;
    const left = rows.filter(v => unfinished.includes(v.stage));
    const counts = <K extends string>(labels: Record<K, string>, key: "stage" | "area") =>
        (Object.keys(labels) as K[]).map(id => ({
            label: labels[id], count: left.filter(row => row[key] === id).length,
        })).filter(item => item.count > 0).sort((a, b) => b.count - a.count);
    return {
        observed: rows.length, left: left.length,
        hidden: left.filter(v => v.hidden).length,
        success: group("success"), idle: group("idle"), pending: group("pending"), contracts: group("contract"),
        byStage: counts(stages, "stage"), byArea: counts(areas, "area"),
    };
}
export function maeumDropoffs(logs: readonly VisitLog[]) {
    const visits = maeumAds.map(() => new Map<string, Summary>());
    for (const log of logs) {
        const ad = maeumAds.findIndex(a => log.path === a.path + "&visit=ig");
        if (ad < 0 || !log.visitorId || !log.referrer?.startsWith(refPrefix)) continue;
        const parts = log.referrer.slice(refPrefix.length).split("/");
        const [stage, area, reason] = parts;
        if (parts.length !== 3 || !Object.prototype.hasOwnProperty.call(stages, stage)
            || !Object.prototype.hasOwnProperty.call(areas, area)
            || !["sent", "hide", "leave"].includes(reason) || (stage === "success") !== (reason === "sent")) continue;
        const previous = visits[ad].get(log.visitorId);
        const stamp = log.createdAt || "";
        if (previous && stage !== "success") {
            if (previous.stage === "success") continue;
            if (previous.stage !== "idle" && (stage === "idle" || previous.stamp >= stamp)) continue;
        }
        visits[ad].set(log.visitorId, { stage: stage as MaeumStage, area: area as Area, hidden: reason === "hide", stamp });
    }
    return {
        all: summarizeVisits(visits.flatMap(m => Array.from(m.values()))),
        ads: maeumAds.map((ad, i) => ({ ...ad, ...summarizeVisits(Array.from(visits[i].values())) })),
    };
}
