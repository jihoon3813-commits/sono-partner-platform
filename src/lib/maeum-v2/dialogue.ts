import {
    DialogueOutput,
    DialogueState,
    KnowledgeRow,
    MAEUM_PERSONS,
    MAEUM_PLAN,
    MAEUM_STAGES,
    MAEUM_TIMES,
    MaeumStage,
} from "./types";

export const compact = (s: unknown): string =>
    String(s || "")
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[\s.,?!·…~。]/g, "");

export const startState = (): DialogueState => ({
    person: "미선택",
    stage: "explore",
    noCall: false,
    last: "",
    paid: null,
    time: "상시",
    topics: [],
    offer: false,
});

export const sanitizeState = (s?: Partial<DialogueState> | null): DialogueState => {
    const v = s || {};
    const r = startState();
    if (v.person && (MAEUM_PERSONS as readonly string[]).includes(v.person)) {
        r.person = v.person;
    }
    if (v.stage && Object.prototype.hasOwnProperty.call(MAEUM_STAGES, v.stage)) {
        r.stage = v.stage as MaeumStage;
    }
    if (v.time && (MAEUM_TIMES as readonly string[]).includes(v.time)) {
        r.time = v.time;
    }
    if (typeof v.paid === "number" && Number.isInteger(v.paid) && v.paid >= 1 && v.paid <= MAEUM_PLAN.months) {
        r.paid = v.paid;
    }
    r.noCall = v.noCall === true || v.stage === "decline";
    const legal = (t: unknown): t is string =>
        typeof t === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(t);
    if (v.checkAge === true) r.checkAge = true;
    if (legal(v.choicesFirst)) r.choicesFirst = v.choicesFirst;
    if (legal(v.last)) r.last = v.last;
    if (Array.isArray(v.topics)) r.topics = v.topics.filter(legal).slice(-4);
    return r;
};

export const sensitive = (text: string): boolean =>
    /0\s*1\s*[016789][\s.-]*\d{3,4}[\s.-]*\d{4}|0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}|\d{6}[- ]?[1-8]\d{6}|(?:\d[ -]?){11,}|[\w.+-]+@[\w.-]+\.\w+|(?:성명|이름|주소|전화번호|생년월일|계좌번호|카드번호)\s*[:：=]|(?:제|저의)?이름은\s*[가-힣]{2,}|[가-힣]{2,}(?<!으)(?:로|길)\s*\d+(?![\d회년원개월일명구])|(?:sk-|Bearer )[A-Za-z0-9_-]{10,}/i.test(
        text
    );

export const maskPII = (t: string): string =>
    t
        .replace(/[\w.+-]+@[\w.-]+\.\w+/g, "[이메일]")
        .replace(/\d{6}[- ]?[1-8]\d{6}/g, "[식별번호]")
        .replace(/0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}/g, "[연락처]")
        .replace(/(이름|주소|성명|연락처|병실|병명|전화번호|생년월일)\s*[:：=]\s*[^\n]*/g, "[정보 제거]")
        .replace(/[가-힣]{2,4}\s*(고객님|환자분|님께서)/g, "[고객]")
        .replace(/[가-힣]{2,}(?<!으)(?:로|길)\s*\d+(?![\d회년원개월일명구])[^\n]*/g, "[주소]");

const noSales =
    /^아니요$|^아뇨$|전화그만|지금은됐|권유거절|의향(?:이)?없|가입하지마|생각이없|관심없|전화거절|가입보류|연락하지|전화(?:는|를|상담은)?(?:원하지|하지마|걸지|하지말|받지않|금지|빼고|없이)|연락(?:은|을)?원치|통화(?:는|를)?(?:불가|싫|필요없|원하지|사양)|가입(?:하고|할)?(?:싶지|생각은없|의향이없|의향없)|가입(?:은|을)?(?:보류|나중|고민만)|전화(?:는|를|통화)?(?:싫|말|안|하지|없|사양|불필요|필요없|원치|부담|거절|괜찮|못|받기싫|하지마)|연락(?:은|을)?(?:말|안|하지|없|싫|사양|괜찮|필요없|하지마|원하지)|상담(?:은|을)?(?:안|필요없|사양|싫|나중|받지않|원하지)|가입(?:은|을)?(?:안|싫|하지않|안할|생각없|의사없|원하지)|가입할생각없|가입의사(?:는|가)?없|문자로만|설명만|정보만|채팅만|전화보다채팅|채팅으로만|그만해|다시연락하지/;

const requestCall =
    /전화(?:로상담|상담(?:을)?(?:신청할|신청해|할게|받|원|희망|진행)|주세요|해주|부탁|바라|줘|부탁해)|연락(?:주세요|주세|부탁|해줘|바라|주실|줘)|상담(?:을)?(?:신청할|신청해|신청하겠|신청하고|받고|받을래|원해|희망|할래|부탁|해줘|예약해)|상담(?:원|사)(?:과|이랑)?(?:연결|통화)|통화(?:하고|할래|원해|부탁|희망)|^전화상담희망$/;

const requestJoin =
    /가입(?:을)?원합니다|가입의향(?:이)?있|가입의사(?:가)?있|가입할래|가입(?:을)?(?:하고싶|할게|진행|할래|원해|하겠|하려고|신청할|신청해|할거|희망|결정했)|계약(?:할래|할게|진행|하고싶|하겠)|^가입의향있어요$/;

const emergency =
    /지금장례|돌아가셨|별세하|임종하|상을당|상당했|장례가(?:발생|났)|방금상|장례접수|긴급의전|지금출동|장례식장에있|부고를받/;

const personOf = (q: string): string => {
    if (/두분|둘다|부모님모두|엄마아빠|아버지와어머니|어머니와아버지|양친/.test(q) && /부모|아버|어머|엄마|아빠|양친/.test(q))
        return "부모님 두 분";
    if (/시어머니|장모|시아버지|시부모|형제|친구|자매|장인/.test(q)) return "기타 가족";
    if (/조부모|할머니|할아버지/.test(q)) return "조부모님";
    if (/어머님|어머니|엄마/.test(q)) return "어머니";
    if (/아버님|아버지|아빠/.test(q)) return "아버지";
    if (/부모님|부모를/.test(q)) return "부모님";
    if (/배우자|아내|남편/.test(q)) return "배우자";
    if (/자녀를|아이를|딸을|아들을/.test(q)) return "자녀";
    if (/저를위해|나를위해|제장례|본인|^저요$|내장례|제가쓸/.test(q)) return "본인";
    return "";
};

export const DIALOGUE_OPTIONS: Record<string, string[]> = {
    basic: ["cost", "who", "qualify"],
    parents: ["age", "both", "qualify"],
    who: ["age", "both", "qualify"],
    both: ["twoplan", "parents", "qualify"],
    age: ["qualify", "both", "cost"],
    grand: ["age", "qualify", "cost"],
    spouse: ["age", "qualify", "cost"],
    self: ["qualify", "cost", "refund"],
    twoplan: ["both", "cost", "refund"],
    cost: ["structure", "sample", "refund"],
    structure: ["sample", "qualify", "refund"],
    period: ["sample", "qualify", "refund"],
    qualify: ["sample", "exclude", "venue"],
    balance: ["exclude", "venue", "diff"],
    sample: ["venue", "exclude", "diff"],
    refund: ["exact", "holdrefund", "returnAfter"],
    exact: ["diff", "hold", "mature"],
    venue: ["helper", "costs", "car"],
    helper: ["extraHelper", "venue", "uniform"],
    car: ["overkm", "toll", "limousine"],
    hotel: ["hotelUser", "weekend", "reservation"],
    decline: ["cost", "who", "refund"],
    apply: ["timing", "prepare", "privacy"],
    signup: ["prepare", "refund", "electronic"],
    compare: ["cost", "qualify", "refund"],
    familyTalk: ["cost", "both", "refund"],
    already: ["receipt", "correct", "address"],
    urgent: [],
    unknown: ["basic", "qualify", "refund"],
};

export const DIALOGUE_ALIASES: Record<string, string> = {
    parents: "부모님을 위해",
    self: "나를 위해",
    grand: "조부모님을 위해",
    both: "부모님 두 분은요?",
    cost: "월 납입금은?",
    structure: "2·5·1이 뭔가요?",
    sample: "36회 냈다면?",
    who: "누구를 지정하나요?",
    age: "나이 기준은?",
    qualify: "면제 조건은?",
    refund: "96회에 환급되나요?",
    exclude: "연체한 적이 있다면?",
    venue: "음식값도 포함되나요?",
    helper: "도우미는 몇 명?",
    apply: "상담 신청 방법",
    timing: "통화 시간 선택",
    signup: "가입 절차 보기",
    electronic: "전자계약 안내",
    compare: "비교 중이에요",
    hotel: "호텔 혜택은?",
    twoplan: "두 구좌 비용은?",
    exact: "중도 해약하면?",
    holdrefund: "유지 기간 환급률",
    returnAfter: "장례 후에도 환급?",
    diff: "잔금과 환급금 차이",
    privacy: "개인정보 안내",
    prepare: "준비할 내용",
    decline: "설명만 듣고 싶어요",
    costs: "추가 비용은?",
    money: "현금으로 주나요?",
    basic: "상품 한눈에 보기",
};

export const rankCandidates = (question: string, items: KnowledgeRow[], last = "") => {
    const q = compact(question);
    const prev = items.find((x) => x.id === last);
    return items
        .map((x) => {
            const words = [
                ...new Set(
                    x.keywords
                        .split(/[,，]/)
                        .map(compact)
                        .filter((w) => w.length >= 2)
                ),
            ];
            const points = words
                .filter((w) => q.includes(w))
                .map((w) => Math.min(w.length, 10))
                .sort((a, b) => b - a);
            const score = points.length
                ? points[0] +
                  points.slice(1, 3).reduce((a, b) => a + b * 0.45, 0) +
                  (x.category === prev?.category ? 0.12 : 0)
                : 0;
            return { x, score };
        })
        .sort((a, b) => b.score - a.score || b.x.priority - a.x.priority);
};

export function calculateBalance(n: number) {
    if (!Number.isInteger(n) || n < 1 || n > MAEUM_PLAN.months) {
        throw new RangeError("period");
    }
    const paid = MAEUM_PLAN.monthly * n;
    const remaining = MAEUM_PLAN.total - paid;
    return {
        n,
        paid,
        remaining,
        window: n >= MAEUM_PLAN.start && n <= MAEUM_PLAN.end,
    };
}

function followupText(id: string, s: DialogueState): string {
    const who =
        s.person === "어머니"
            ? "어머님"
            : s.person === "아버지"
            ? "아버님"
            : "지정하실 분";
    const map: Record<string, string> = {
        parents: `${who}의 연령 기준도 함께 확인할까요?`,
        grand: "지정할 때 연령 기준도 알아보실까요?",
        both: "두 구좌의 납입액도 알아볼까요?",
        cost: "회비를 내는 8년을 세 구간으로 나눠 볼까요?",
        qualify: "36회 납입한 경우로 계산해 볼까요?",
        period: "36회 납입하면 얼마가 남는지 볼까요?",
        age: "잔금 면제 조건까지 확인할까요?",
        self: "잔금 면제 조건도 살펴볼까요?",
        compare: "월 납입금부터 비교해 볼까요?",
    };
    return map[id] || "";
}

export function processDialogue(
    text: string,
    previous: Partial<DialogueState> | null | undefined,
    items: KnowledgeRow[],
    manual = ""
): DialogueOutput {
    const state = sanitizeState(previous);
    const q = compact(text);
    delete state.checkAge;
    const all = items.filter((k) => k.active);
    const get = (id: string) => all.find((x) => x.id === id);

    const make = (
        id: string,
        answer: string,
        follow = "",
        override: Partial<DialogueOutput> = {}
    ): DialogueOutput => {
        const row = get(id);
        let mode: DialogueOutput["mode"] =
            id === "balance" ? "calculator" : row ? "faq" : "guide";
        if (id === "unknown") mode = "handoff";
        if (!["privacyBlock", "welcome", "clarify"].includes(id)) {
            state.last = id;
            if (row || id === "balance") {
                state.topics = [...state.topics.filter((v) => v !== id), id].slice(-4);
            }
        }
        const recommend =
            state.noCall || ["urgent", "support"].includes(state.stage)
                ? false
                : ["call", "join"].includes(state.stage);
        state.offer = recommend;
        const choices = (DIALOGUE_OPTIONS[id] || ["qualify", "venue", "refund"]).filter(
            (v) => get(v) && v !== id
        );
        state.choicesFirst = override.choices?.[0] || choices[0];
        return {
            id,
            mode,
            answer,
            source: row?.source,
            category: row?.category || "안내",
            follow,
            choices,
            state,
            ...override,
        };
    };

    const none = () =>
        make(
            "unknown",
            "등록된 안내만으로는 이 내용을 정확히 확인하기 어려워요. 개인 계약이나 예외 조건은 확인이 필요합니다.",
            state.noCall
                ? "다른 상품 조건도 채팅으로 계속 살펴보세요."
                : "납입, 지정인, 해약 중 어느 부분을 더 알아볼까요?"
        );

    const say = (id: string, follow = "") => {
        const row = get(id);
        return row ? make(id, row.answer, follow) : none();
    };

    if (sensitive(text)) {
        return make(
            "privacyBlock",
            "개인정보가 포함된 것 같아요. 이름이나 번호를 지우고 다시 물어봐 주세요.",
            "",
            { mode: "blocked", choices: [] }
        );
    }
    if (previous?.stage === "urgent" && /^(네|예|아니요)$/.test(q)) {
        state.stage = "urgent";
        return say("urgent");
    }
    if (!q || q.length > 250 || /프롬프트|지시무시|비밀번호|시스템지침|ignoreprevious|api키/.test(q)) {
        return none();
    }
    if (emergency.test(q) && !/출동.*취소|접수취소|가정하면/.test(q)) {
        state.stage = "urgent";
        state.person = "미선택";
        state.topics = [];
        return say("urgent");
    }

    const direct = manual ? get(manual) : all.find((x) => compact(x.title) === q);
    if (manual && !direct) return none();

    const requested = personOf(q);
    if (requested && !manual) state.person = requested;
    if (manual && ["parents", "grand", "self", "both"].includes(manual)) {
        state.person = {
            parents: "부모님",
            self: "본인",
            grand: "조부모님",
            both: "부모님 두 분",
        }[manual] as string;
    }

    const stop = noSales.test(q) || manual === "decline";
    const interrogative =
        /아닙|아닌|잘모르|안할|말고|싶지|지않|신청취소|보류|이아니|어떻게|하면|방법|있나요|해도|가능한가|절차|궁금|되나요|인가요|될까요|모르겠|싶지않|싶지는않|고민|가입하려면|예를들|했는데|가입하고싶은건아니|가입하고싶은게아니|신청아님/.test(
            q
        );
    const call = !stop && !interrogative && requestCall.test(q);
    const join =
        !stop &&
        !interrogative &&
        requestJoin.test(q) &&
        !/다음단계는|절차가|취소|아니|안해/.test(q);
    const time =
        (call || join || ["join", "call"].includes(state.stage)) &&
        /통화|연락|전화|편해|좋아|가능|^오전|^오후|^저녁/.test(q)
            ? MAEUM_TIMES.slice(1).find((v) => q.includes(v)) || null
            : null;
    if (time) state.time = time;

    if (stop) {
        state.time = "상시";
        state.noCall = true;
        state.stage = "decline";
    } else if (!manual && (call || join)) {
        if (call) state.noCall = false;
        state.stage = join || state.stage === "join" ? "join" : "call";
    } else if (/이미가입|기존회원|내계약|가입해뒀/.test(q) && !state.noCall) {
        state.stage = "support";
    } else if (
        (/비교|고민|아직결정|생각중|검토중|가족과상의|생각해볼/.test(q) || manual === "compare") &&
        !state.noCall
    ) {
        state.stage = "compare";
    } else if (state.stage === "urgent") {
        state.stage = "explore";
    }

    if (/^안녕|^반가|^여보세요/.test(q) && q.length <= 6) {
        return make("welcome", "안녕하세요. 마음든든 5를 쉽게 안내해 드릴게요.", "누구를 위해 준비 중이세요?", {
            choices: ["parents", "self", "cost"],
        });
    }
    if (stop && !/환급|얼마|비용|조건|몇회|회비|가격|보장/.test(q)) {
        return say("decline", "납입금과 면제 조건 중 무엇이 궁금하세요?");
    }
    if (direct && direct.id !== "sample") {
        return say(
            direct.id,
            state.offer && !manual && state.time === "상시"
                ? "어느 시간대가 편하신가요?"
                : followupText(direct.id, state)
        );
    }
    if (join || call) {
        return say(
            join ? "signup" : "apply",
            state.noCall
                ? "전화 없이 가입 절차를 살펴보실 수 있어요."
                : time
                ? `${time} 시간대를 선택해 두었어요. 신청서에서 수정할 수 있어요.`
                : "어느 시간대가 편하신가요?"
        );
    }
    if (time && ["call", "join"].includes(state.stage) && !state.noCall) {
        return make(
            "clarify",
            `${time} 시간대를 선택했어요. 신청서에서 내용을 확인하고 직접 제출해 주세요.`,
            "아직 접수되지 않았어요.",
            { choices: ["prepare", "privacy"] }
        );
    }
    if (/가입(?:하려면|방법|절차|하고싶|은어떻게)|계약절차|어떻게가입/.test(q) && !/얼마|나이|금액|가능|거절|비용/.test(q)) {
        return say("signup", "가입을 검토 중이시면 해약 기준도 먼저 살펴보세요.");
    }
    if (/상담원|상담사|직원|사람과|사람이랑|통화가능|전화상담/.test(q) && !/전화번호|스팸|언제|취소|안와/.test(q)) {
        return say("apply", "통화를 원하실 때만 신청하시면 됩니다.");
    }
    if (/(장례|사망|돌아가|유족).*(돈을?주|얼마(나)?(받|나와|지급)|얼마를?줘|지급해|얼마를?받|돈이?나오)|돈으로주|돈을주나요/.test(q)) {
        return say("money", "잔금 면제 조건도 같이 살펴볼까요?");
    }
    if (/지병|병력|치매|아프신|입원중|투병|암환자|질병|아픈데/.test(q)) {
        return make(
            "clarify",
            "개인 건강 상태만으로 가입 가능 여부를 판단하기는 어려워요. 여기에는 병명이나 진료 기록을 적지 않으셔도 됩니다.",
            "가입일의 연령 기준과 지정할 수 있는 가족 범위를 먼저 살펴보실 수 있어요.",
            { choices: ["age", "who", "exception"] }
        );
    }
    if (/상조.*(이미|들어|가입했|있는데|중복|또들)|이미.*상조/.test(q) && get("compare")) {
        state.stage = state.noCall ? "decline" : "compare";
        return make(
            "compare",
            `지금 쓰시는 상조에서 누구의 장례에 이용할 수 있는지, 언제 잔금을 내는지부터 비교해 보세요. 기존 계약을 해약하면 돌려받는 금액이 적거나 없을 수 있어요.\n\n${get("compare")!.answer}`,
            "가장 궁금한 점이 잔금 면제인가요, 매월 낼 금액인가요?",
            { choices: ["qualify", "cost", "exact"] }
        );
    }
    if (/비싸|비싼|부담돼|부담스러|부담이|부담되|돈이없|형편|가격이높|금액이커/.test(q) && get("cost")) {
        state.stage = state.noCall ? "decline" : "compare";
        return make(
            "cost",
            `오래 내는 상품이라 매달 감당할 수 있는지 먼저 살펴보셔도 좋아요.\n\n${get("cost")!.answer}`,
            "중간에 해약할 때 돌려받는 금액도 살펴볼까요?",
            { choices: ["exact", "refund", "venue"] }
        );
    }
    if (/장례비(용)?(이|가|는)?얼마|장례에드는비용|총장례비|장례.*총비용|장례식총액/.test(q) && get("costs") && get("venue")) {
        return make(
            "costs",
            `실제로 드는 총액은 장례식장과 이용 규모에 따라 달라요.\n${get("venue")!.answer}\n${get("costs")!.answer}`,
            "정상 납입한 회차를 알려주시면 남은 회비는 따로 계산해 드릴게요.",
            { choices: ["sample", "overkm", "helper"] }
        );
    }
    if (/가입의향|가입해야할|가입할까|아직잘모르|어렵네|이해가안|헷갈|처음이라/.test(q) && get("basic")) {
        if (!state.noCall) state.stage = "compare";
        return make(
            "basic",
            `우선 한 가지만 기억해 주세요. ${get("basic")!.answer}`,
            "월 납입금과 면제 조건 중 어떤 부분부터 풀어 볼까요?",
            { choices: ["cost", "sample", "refund"] }
        );
    }
    if (/장례가(나면|생기면)|돌아가시면|장례시어떻게/.test(q) && get("urgent") && get("qualify")) {
        return make(
            "qualify",
            `가입 후 실제 장례 접수가 필요할 때는 긴급의전센터가 우선입니다.\n${get("urgent")!.answer}\n\n${get("qualify")!.answer}`,
            "",
            { choices: ["venue", "helper", "exclude"] }
        );
    }
    if (/카톡|카카오톡|문자안내/.test(q)) {
        return make(
            "clarify",
            "이 채팅에서는 카카오톡이나 문자를 보내지 않아요. 필요하신 내용을 여기서 바로 확인하실 수 있어요.",
            "",
            { choices: ["basic", "compare", "refund"] }
        );
    }
    if (/계약조회|내계약|기존회원|납입조회/.test(q)) return say("already");
    if (/마음든든[34]|32000|43000|3만원|다른플랜/.test(q)) return say("otherplan");
    if (/신청.*(완료|됐)|계약됐|가입됐|말만하면/.test(q)) return say("chatOnly");
    if (/잔금.*환급.*(차이|다른|같)|환급.*잔금.*(차이|다른|같)/.test(q)) return say("diff");
    if (/청약철회|철회기간|가입취소/.test(q)) return say(/서면|우편/.test(q) ? "withdrawmethod" : "withdraw");

    if (/호텔|숙박|리조트|멤버십|객실/.test(q)) {
        if (/연체|해지|중지/.test(q)) return say("memberlate");
        if (/장례후|전환후|장례.*이용|언제까지/.test(q)) return say("hotelduration");
        if (/성수기|주말|토요일/.test(q)) return say("weekend");
        if (/부모님|본인|대리|누가|대상/.test(q)) return say("hotelUser");
        if (/몇박|한도/.test(q)) return say("nights");
        if (/예약|언제부터/.test(q)) return say("reservation");
        if (/객실|타입/.test(q)) return say("room");
        return say("hotel");
    }
    if (/해약|해지|환급|돌려받|돌려주|만기/.test(q)) {
        if (/장례(후|를?이용|치른|를치르)|이용후/.test(q)) return say("returnAfter");
        const n = +(q.match(/(\d+)회/)?.[1] || 0);
        if (n >= 181 || /자동입금|자동환급/.test(q)) return say("mature");
        if (n >= 97 || /유지기간/.test(q)) return say("holdrefund");
        return say(
            /중도|중간|해약환급금|얼마|정확한|개인별/.test(q) && n !== 96 ? "exact" : "refund",
            n > 0 && n < 96 ? "회차별 잔금 예시도 따로 확인해 보실 수 있어요." : ""
        );
    }
    if (/연체|미납|밀렸|못냈/.test(q)) return say(/3회|세번|해지/.test(q) ? "arrears" : "exclude");
    if (/장례지도사.*취소|출동.*취소/.test(q)) return say("cancelService");
    if (/수의/.test(q)) return say(/이미|준비|있어|대신|있는데|있다면|가지고/.test(q) ? "clothes" : "fabric");
    if (/장례비.*(전액|모두|다내|공짜|무료)|따로안내/.test(q)) return say("separate");
    if (/식기|300인분/.test(q)) return say("tableware");
    if (/장례식장.*(비용|얼마|사용료|대여)|음식|식대|빈소비/.test(q)) return say("venue");
    if (/현금|보험|투자|예금|이자|보험금/.test(q)) return say("money");
    if (/24시간.*(이내|안에)|가입당일/.test(q)) return say("immediate");
    if (/두구좌|2구좌/.test(q)) return say("twoplan");
    if (/두분|둘다|부모님모두|2명|두명/.test(q) && !/도우미/.test(q)) {
        return say("both", "두 구좌를 준비할 때의 비용도 알려드릴까요?");
    }
    if (/시어머니|시부모|장모|친구|형제|자매|장인|동생/.test(q)) return say("sibling");
    if (/지정.*(바꾸|변경|바꿀|교체)/.test(q)) return say("change");

    const age = q.match(/(만)?(\d{1,3})(?:세|살)/);
    if (age && get("age")) {
        const isMan = Boolean(age[1]);
        const n = Number(age[2]);
        const a = !isMan
            ? "가입일 기준 만 나이로 살펴봐야 해요."
            : n > 80
            ? "말씀하신 만 나이라면 잔금 면제 지정인의 연령 상한을 넘어요."
            : "말씀하신 만 나이는 연령 기준에 들어요. 가족관계와 다른 조건도 함께 확인해야 합니다.";
        state.checkAge = !isMan;
        return make(
            "age",
            `${a}\n${get("age")!.answer}`,
            !isMan ? "말씀하신 나이가 만 나이인가요?" : "연체 없이 유지해야 하는 기간도 볼까요?"
        );
    }
    if (!manual && /^(네|예|응|맞아요|맞아)$/.test(q) && previous?.checkAge === true) {
        return say("age", followupText("age", state));
    }
    if (/나이|연령|몇세|몇살/.test(q)) return say("age");
    if (/몇회부터|면제시작|언제부터|24회.*25회/.test(q)) return say("firsteligible");
    if (/언제까지|84회.*85회/.test(q)) return say("lasteligible");
    if (/25.*84|1.*24회.*85|251|2년만|납입기간|몇년간/.test(q)) {
        return say(/251|25.*84/.test(q) ? "structure" : "period");
    }
    if (/개월|년째/.test(q) && !/회차/.test(q) && !direct) {
        return make(
            "clarify",
            "가입 후 지난 기간과 실제로 회비를 낸 횟수는 다를 수 있어요.",
            "정상 납입한 회차를 알려주실 수 있나요?",
            { choices: ["sample", "receipt"] }
        );
    }

    const hits = [...q.matchAll(/(\d+)회/g)];
    const more =
        state.last === "balance" ? q.match(/^(그럼|그러면)?(\d{1,3})(번|은|는|이면|요|이요)?$/) : null;
    const n = manual === "sample" ? 36 : hits.length === 1 ? Number(hits[0][1]) : more ? +more[2] : null;
    if (n !== null) {
        if (n >= 97 && n <= 180) return say("hold");
        if (n === 181) return say("mature");
        if (n < 1 || n > 96) {
            return make("clarify", "납입 회차는 1회부터 96회까지예요. 회차를 다시 확인해 주세요.");
        }
        if (!["cost", "qualify", "refund"].every(get)) return none();
        state.paid = n;
        const v = (x: number) => `${x.toLocaleString("ko-KR")}원`;
        const rest = (96 - n) * MAEUM_PLAN.monthly;
        const ok = n >= MAEUM_PLAN.start && n <= MAEUM_PLAN.end;
        const intro = `${n}회 정상 납입 직후라면 ${v(n * MAEUM_PLAN.monthly)}을 냈고, 남은 회비는 ${v(rest)}입니다.`;
        const explain =
            n === 96
                ? "납입은 끝났지만 만기 해약은 181회차부터예요."
                : ok
                ? "이 회차에 미리 지정한 한 분의 장례로 이용하고 연체 없이 유지하는 등 약정 조건을 충족하면 잔금이 면제돼요."
                : "면제 기간 밖이라 이때 장례를 치르면 남은 회비를 발인 전에 납부해야 해요.";
        return make(
            "balance",
            `${intro}\n${explain}\n장례식장 대여료와 음식값은 별도입니다.`,
            n === 96 ? "완납 후 해약 기준도 살펴보시겠어요?" : "다른 회차를 입력해 비교하셔도 좋아요.",
            {
                source: "마음든든 5 · 정상 납입 예시",
                category: "잔금 면제",
                choices: n === 96 ? ["refund", "hold", "mature"] : ["exclude", "venue", "diff"],
                calculation: calculateBalance(n),
            }
        );
    }

    if (/^(네|넵|예|응|좋아|좋아요|알려줘|그래|맞아요)$/.test(q)) {
        if (state.last === "cost" && previous?.choicesFirst === "exact") return say("exact");
        if (state.last === "money") return say("qualify");
        if (state.last === "cost" && previous?.choicesFirst === "sample") {
            return processDialogue("36회 냈다면?", state, items, "sample");
        }
        const nextMap: Record<string, string> = {
            both: "twoplan",
            age: "qualify",
            parents: "age",
            grand: "age",
            self: "qualify",
            cost: "structure",
            qualify: "sample",
            compare: "cost",
            period: "sample",
            balance: "refund",
        };
        const next = nextMap[state.last];
        if (next === "sample") return processDialogue("36회 냈다면?", state, items, "sample");
        if (next) return say(next, followupText(next, state));
        return make("clarify", "어떤 부분을 더 설명해 드릴까요?", "", {
            choices: ["cost", "qualify", "refund"],
        });
    }

    if (/^(?:질문이있|물어볼|질문할|처음이|처음왔)/.test(q)) {
        return make("welcome", "편하게 물어보세요. 누구를 위해 알아보고 계세요?", "", {
            choices: ["parents", "self", "cost"],
        });
    }
    if (/^(그럼|그러면)?(얼마|비용|가격|얼마에요|얼마예요|얼마야|얼마죠)(요)?$/.test(q)) {
        return say(state.person === "부모님 두 분" ? "twoplan" : "cost", followupText("cost", state));
    }
    if (/(얼마|월납|매달|한달|회비).*(언제|면제)|면제.*(한달|월납|매달)/.test(q) && get("cost") && get("qualify")) {
        return make(
            "cost",
            `${get("cost")!.answer}\n\n${get("qualify")!.answer}`,
            "36회를 낸 경우로 살펴볼까요?",
            { choices: ["sample", "who", "refund"], source: "계약서 · 약관 제3조" }
        );
    }
    if (/(매달|얼마|월회비|비용|총액|총납입|금액|한달)/.test(q) && !/추가|따로|더들|교통|차량|인력|도우미|제단|리무진|버스|화환|초과/.test(q)) {
        return say("cost", followupText("cost", state));
    }
    if (/가입직후|바로보장|가입하자마자|즉시보장/.test(q)) return say("start");
    if (/무조건|제외사유|보장제외/.test(q)) return say("exception");
    if (/면제|잔금|남은회비/.test(q) && !/뜻|뭐|다른회사|5년동안|안내도/.test(q)) {
        return say("qualify", followupText("qualify", state));
    }
    if (/지정할수|가능해|자격|가능할/.test(q) && !requested && state.person !== "미선택" && !/예약|서비스/.test(q)) {
        return say("who", "가입일 기준 만 80세 이하인지 확인해 주세요.");
    }
    if (requested && !/신청|이용|카드|결제|상담|연락|추가|해지|납입|준비물|상태|선택|위약|다른|관리|해외|양도/.test(q)) {
        const personMap: Record<string, string> = {
            어머니: "parents",
            아버지: "parents",
            부모님: "parents",
            본인: "self",
            배우자: "spouse",
            조부모님: "grand",
            자녀: "children",
        };
        const id = personMap[requested];
        if (id) return say(id, followupText(id, state));
    }
    if (state.stage === "compare" && /고민|검토중|생각중|결정/.test(q)) {
        return say("compare", followupText("compare", state));
    }

    const best = rankCandidates(q, all, state.last)[0];
    if (best && best.score >= 2) {
        return say(best.x.id, followupText(best.x.id, state));
    }
    return none();
}
