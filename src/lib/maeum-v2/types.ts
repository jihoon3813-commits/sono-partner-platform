export const MAEUM_PRODUCT = "maeum5" as const;

export const MAEUM_PLAN = Object.freeze({
    product: MAEUM_PRODUCT,
    monthly: 54000,
    months: 96,
    start: 25,
    end: 84,
    total: 5184000,
});

export const MAEUM_CATEGORIES = [
    "상품 이해",
    "지정인",
    "잔금 면제",
    "납입·계약",
    "해약·만기",
    "의전 인력·용품",
    "차량·현장 비용",
    "서비스 이용",
    "멤버십",
    "가입·상담",
] as const;

export type MaeumCategory = typeof MAEUM_CATEGORIES[number];

export const ALLOWLISTED_OPENAI_MODELS = [
    { id: "gpt-4o-mini", label: "gpt-4o-mini (권장 · 빠르고 경제적)" },
    { id: "gpt-4.1-mini", label: "gpt-4.1-mini (균형형)" },
    { id: "gpt-4.1-nano", label: "gpt-4.1-nano (초경량)" },
    { id: "gpt-4o", label: "gpt-4o (고정밀)" },
] as const;

export type MaeumStage =
    | "explore"
    | "compare"
    | "call"
    | "join"
    | "decline"
    | "support"
    | "urgent";

export const MAEUM_STAGES: Record<MaeumStage, string> = {
    explore: "정보 탐색",
    compare: "조건 비교",
    call: "전화 상담 희망",
    join: "가입 의향 표현",
    decline: "전화 권유 사양",
    support: "기존 회원 문의",
    urgent: "긴급 장례 접수",
};

export const MAEUM_PERSONS = [
    "미선택",
    "어머니",
    "아버지",
    "부모님",
    "부모님 두 분",
    "본인",
    "배우자",
    "조부모님",
    "자녀",
    "기타 가족",
] as const;

export const MAEUM_TIMES = ["상시", "오전", "오후", "저녁"] as const;

export interface DialogueState {
    person: string;
    stage: MaeumStage;
    noCall: boolean;
    last: string;
    paid: number | null;
    time: string;
    topics: string[];
    offer: boolean;
    checkAge?: boolean;
    choicesFirst?: string;
}

export interface KnowledgeRow {
    _id?: string;
    id: string;
    logicalId?: string;
    product: string;
    category: string;
    title: string;
    keywords: string;
    answer: string;
    source: string;
    priority: number;
    version: number;
    status: string;
    active: boolean;
    fromSlack?: boolean;
    approvedBy?: string | null;
    approvedAt?: string | null;
    effectiveFrom?: string | null;
    effectiveUntil?: string | null;
}

export interface DialogueOutput {
    id: string;
    mode: "faq" | "calculator" | "guide" | "handoff" | "blocked" | "openai_selected";
    answer: string;
    source?: string;
    category: string;
    follow: string;
    choices: string[];
    state: DialogueState;
    knowledgeId?: string;
    version?: number;
    reason?: string;
    cta?: "emergency" | "review_request" | null;
    calculation?: {
        n: number;
        paid: number;
        remaining: number;
        window: boolean;
    };
    usage?: { input: number; output: number };
}
