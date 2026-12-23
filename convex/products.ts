import { query, mutation, action, internalMutation, internalAction } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { v } from "convex/values";

function determineCategory(modelName: string, model: string, categoryCode: string, caName: string): string {
    const cleanName = modelName.toLowerCase().replace(/\s/g, "");
    const rawModel = model.toUpperCase().replace(/\s/g, "");
    const cleanCa = caName.toLowerCase();

    // 0. 애플 브랜드 판별 (애플 제품은 TV/디지털로 분류)
    const isApple = cleanName.includes("애플") || cleanName.includes("apple") || cleanName.includes("ipad") || cleanName.includes("아이패드") || cleanName.includes("macbook") || cleanName.includes("맥북") || cleanName.includes("아이맥") || cleanName.includes("imac") || cleanName.includes("에어팟") || cleanName.includes("airpods") || cleanName.includes("iphone") || cleanName.includes("아이폰");
    if (isApple) {
        return "TV/디지털";
    }

    // 타 카테고리 오인식 방지용 키워드 정의
    const isWashing = cleanName.includes("세탁기") || cleanName.includes("건조기") || cleanName.includes("워시타워") || cleanName.includes("스타일러") || cleanName.includes("에어드레서") || cleanName.includes("의류건조");
    const isAircon = cleanName.includes("에어컨") || cleanName.includes("시스템에어컨") || cleanName.includes("창문형에어컨") || cleanName.includes("휘센") || cleanName.includes("에어로") || cleanName.includes("풍클래식") || cleanCa.includes("에어컨");
    const isFridge = cleanName.includes("냉장고") || cleanName.includes("김치냉장고") || cleanName.includes("냉동고") || cleanName.includes("냉장전용고") || cleanName.includes("냉동전용고") || cleanName.includes("와인셀러") || cleanName.includes("쇼케이스") || cleanCa.includes("냉장고");
    const isKitchen = cleanName.includes("인덕션") || cleanName.includes("정수기") || cleanName.includes("식기세척기") || cleanName.includes("식세기") || cleanName.includes("오븐") || cleanName.includes("전자레인지") || cleanName.includes("전기레인지") || cleanName.includes("쿡탑") || cleanName.includes("밥솥") || cleanName.includes("에어프라이어") || cleanName.includes("큐커") || cleanName.includes("음식물") || cleanName.includes("커피머신") || cleanName.includes("멀티쿠커") || cleanName.includes("블렌더");
    const isBeautyHealth = cleanName.includes("안마") || cleanName.includes("마사지") || cleanName.includes("뷰티") || cleanName.includes("프라엘") || cleanName.includes("이온수") || cleanName.includes("비데") || cleanName.includes("헤어드라이") || cleanName.includes("메디큐브") || cleanName.includes("의료기기") || cleanName.includes("헬스케어로봇") || cleanName.includes("세라젬") || cleanName.includes("바디프랜드") || cleanCa.includes("안마") || cleanCa.includes("뷰티");
    const isFurniture = (cleanName.includes("침대") || cleanName.includes("매트리스") || cleanName.includes("프레임") || 
        cleanName.includes("소파") || cleanName.includes("식탁") || cleanName.includes("테이블") || 
        cleanName.includes("서랍장") || (cleanName.includes("의자") && !cleanName.includes("안마")) || cleanName.includes("가구") || 
        cleanName.includes("장롱") || cleanName.includes("러그") || cleanName.includes("침구") || 
        cleanName.includes("이불") || cleanName.includes("소노시즌") || cleanName.includes("어드밴스") || cleanName.includes("아츠아크") || cleanCa.includes("침대") || cleanCa.includes("소파") || cleanCa.includes("가구")) && !isBeautyHealth;
    const isLaptopTablet = cleanName.includes("노트북") || cleanName.includes("그램") || cleanName.includes("맥북") || cleanName.includes("갤럭시북") || cleanName.includes("아이패드") || cleanName.includes("ipad") || cleanName.includes("태블릿") || cleanName.includes("갤럭시탭") || cleanName.includes("컴퓨터") || cleanName.includes("pc") || cleanName.includes("블룸즈베리");
    if (isLaptopTablet) {
        return "TV/디지털";
    }

    // 1. ca_name 기준 매핑 (가장 정확한 대분류)
    if (cleanCa.includes("tv") || cleanCa.includes("티비") || cleanCa.includes("텔레비전") || cleanCa.includes("방송")) {
        if (!isLaptopTablet && !isFurniture && !isWashing) {
            return "TV/디지털";
        }
    }
    if (cleanCa.includes("냉장고") || cleanCa.includes("김치냉장고") || cleanCa.includes("냉동고") || cleanCa.includes("와인")) {
        return "냉장가전";
    }
    if (cleanCa.includes("에어컨") || cleanCa.includes("시스템에어컨") || cleanCa.includes("냉난방기")) {
        return "에어컨/에어케어";
    }
    if (cleanCa.includes("세탁기") || cleanCa.includes("건조기") || cleanCa.includes("스타일러") || cleanCa.includes("의류건조") || cleanCa.includes("워시타워") || cleanCa.includes("에어드레서")) {
        return "세탁가전";
    }
    if (cleanCa.includes("정수기") || cleanCa.includes("식기세척기") || cleanCa.includes("인덕션") || cleanCa.includes("전기레인지") || cleanCa.includes("오븐") || cleanCa.includes("식세기") || cleanCa.includes("쿡탑")) {
        return "주방가전";
    }
    if (cleanCa.includes("안마") || cleanCa.includes("뷰티") || cleanCa.includes("마사지") || cleanCa.includes("프라엘") || cleanCa.includes("비데") || cleanCa.includes("이온수")) {
        return "건강/뷰티";
    }
    if (cleanCa.includes("침대") || cleanCa.includes("매트리스") || cleanCa.includes("소파") || cleanCa.includes("가구") || cleanCa.includes("테이블") || cleanCa.includes("의자") || cleanCa.includes("소노시즌")) {
        return "가구/침대";
    }
    if (cleanCa.includes("청소기") || cleanCa.includes("공기청정기") || cleanCa.includes("가습기") || cleanCa.includes("제습기") || cleanCa.includes("로봇청소기")) {
        return "생활가전";
    }

    // 2. 건강/뷰티 키워드 매핑
    if (isBeautyHealth) {
        return "건강/뷰티";
    }

    // 3. 가구/침대 키워드 매핑
    if (isFurniture) {
        return "가구/침대";
    }

    // 4. 세탁가전 키워드 매핑
    if (isWashing || rawModel.startsWith("WF") || rawModel.startsWith("DV") || rawModel.startsWith("RD") || 
        rawModel.startsWith("W20") || rawModel.startsWith("F2") || rawModel.startsWith("W1") || rawModel.startsWith("FG")) {
        return "세탁가전";
    }

    // 5. 에어컨/에어케어 키워드 매핑
    if (isAircon || rawModel.startsWith("FQ") || rawModel.startsWith("AF")) {
        return "에어컨/에어케어";
    }

    // 6. TV/디지털 키워드 매핑 (노트북/태블릿 오인식 방지 포함)
    const hasTvModelPrefix = rawModel.startsWith("KU") || rawModel.startsWith("KQ") || rawModel.startsWith("QN") || rawModel.startsWith("UN") || rawModel.startsWith("OLED") || rawModel.startsWith("QNED");
    const hasTvNameKeyword = cleanName.includes("tv") || cleanName.includes("oled") || cleanName.includes("qled") || cleanName.includes("uhd") || cleanName.includes("나노셀") || cleanName.includes("모니터") || cleanName.includes("스탠바이미");
    const isTvByInches = cleanName.includes("인치") && !isLaptopTablet;
    const isTvByModelNumber = rawModel.match(/^[0-9]/) && !isLaptopTablet && !isFurniture && !isWashing && !isFridge && !isKitchen && !isBeautyHealth;

    if (hasTvModelPrefix || hasTvNameKeyword || isTvByInches || isTvByModelNumber) {
        if (!isLaptopTablet && !isFurniture && !isWashing && !isFridge && !isKitchen && !isBeautyHealth) {
            return "TV/디지털";
        }
    }

    // 7. 냉장가전 키워드 매핑
    if (isFridge || rawModel.startsWith("RF") || rawModel.startsWith("RS") || rawModel.startsWith("RQ") || rawModel.startsWith("RH") || rawModel.startsWith("M8") || rawModel.startsWith("J8")) {
        return "냉장가전";
    }

    // 8. 주방가전 키워드 매핑
    if (isKitchen) {
        return "주방가전";
    }

    // 9. 생활가전 키워드 매핑
    if (cleanName.includes("청소기") || cleanName.includes("공기청정기") || cleanName.includes("가습기") || cleanName.includes("제습기") || 
        cleanName.includes("코드제로") || cleanName.includes("로보락") || cleanName.includes("청소") || cleanName.includes("로봇청소기") || 
        cleanName.includes("선풍기") || cleanName.includes("써큘레이터") || cleanName.includes("온수매트") ||
        cleanName.includes("스팀다리미") || cleanName.includes("스티머") || cleanName.includes("공기살균기") ||
        cleanName.includes("보일러") || cleanName.includes("hom-bot")) {
        return "생활가전";
    }

    // 10. 카테고리 코드 기반 매핑
    if (categoryCode.startsWith("008002")) return "냉장가전";
    if (categoryCode.startsWith("008003")) return "주방가전";
    if (categoryCode.startsWith("008004")) return "생활가전";
    if (categoryCode.startsWith("008005")) return "TV/디지털";

    return "기타가전";
}

// 모든 상품 조회 (클라이언트 호환성을 위해 인자 제거)
function escapeRegex(str: string) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function cleanBrandDeduplication(rawProdName: string, brandName: string): string {
    if (!rawProdName) return "";
    let str = rawProdName.trim();
    const brand = (brandName || "").trim();

    // 1. [LG] LG전자 ... / [삼성] 삼성전자 ... / [애플] Apple ... 등 브랜드명 및 자회사/대소문자 중복 처리
    const match = str.match(/^\[([^\]]+)\]\s*(.*)/);
    if (match) {
        const tag = match[1].trim();
        let rest = match[2].trim();

        const synonyms: Record<string, string[]> = {
            "삼성": ["삼성", "삼성전자", "SAMSUNG"],
            "LG": ["LG", "LG전자", "엘지전자", "엘지"],
            "애플": ["애플", "Apple", "APPLE"],
            "쿠쿠": ["쿠쿠", "CUCKOO"],
            "에스테오": ["에스테오", "ESTEO"],
            "세라젬": ["세라젬", "CERAGEM"],
            "바디프랜드": ["바디프랜드", "BODYFRIEND"],
            "브람스": ["브람스", "BRAMS"],
            "드리미": ["드리미", "DREAME"],
            "로보락": ["로보락", "ROBOROCK"],
            "소노시즌": ["소노시즌", "SONOSEASON"],
            "아츠아크": ["아츠아크", "ARTSARK"],
            "블룸즈베리": ["블룸즈베리", "BLOOMSBURY"],
            "위닉스": ["위닉스", "WINIX"]
        };

        const checkList = Array.from(new Set([tag, `${tag}전자`, ...(synonyms[tag] || [])]))
            .sort((a, b) => b.length - a.length);

        for (const word of checkList) {
            const regex = new RegExp(`^${escapeRegex(word)}\\s*`, 'i');
            if (regex.test(rest)) {
                rest = rest.replace(regex, '');
                break;
            }
        }
        return `[${tag}] ${rest}`;
    }

    // 2. [태그]가 없는 경우: 브랜드명이 맨 앞에 붙어있으면 [브랜드] 태그 처리
    if (brand && brand !== "기타") {
        const regex = new RegExp(`^${escapeRegex(brand)}\\s*`, 'i');
        if (regex.test(str)) {
            str = str.replace(regex, '');
        }
        return `[${brand}] ${str}`;
    }

    return str;
}

function buildBestExistingMap(existingProducts: any[]) {
    const map = new Map<string, { isBest: boolean; order?: number; hasGift?: boolean; isVisible?: boolean; promotionId?: any }>();
    for (const p of existingProducts) {
        if (p.isBest) {
            const info = {
                isBest: true,
                order: p.order,
                hasGift: p.hasGift,
                isVisible: p.isVisible,
                promotionId: p.promotionId,
            };
            const cleanName = cleanBrandDeduplication(p.name, p.brand).trim().toLowerCase();
            const modelKey = p.model && p.model !== "모델명 없음" ? p.model.trim().toLowerCase() : "";

            if (modelKey) {
                map.set(`model:${modelKey}`, info);
            }
            if (cleanName) {
                map.set(`name:${cleanName}`, info);
            }
        }
    }
    return map;
}

function getPreservedBestInfo(
    p: { model: string; name: string; brand: string },
    bestMap: Map<string, { isBest: boolean; order?: number; hasGift?: boolean; isVisible?: boolean; promotionId?: any }>
) {
    const cleanName = cleanBrandDeduplication(p.name, p.brand).trim().toLowerCase();
    const modelKey = p.model && p.model !== "모델명 없음" ? p.model.trim().toLowerCase() : "";

    return (modelKey ? bestMap.get(`model:${modelKey}`) : undefined) || bestMap.get(`name:${cleanName}`);
}


export const get = query({
    args: {},
    handler: async (ctx) => {
        const all = await ctx.db.query("products").collect();
        const cleaned = all.map(p => ({
            ...p,
            name: cleanBrandDeduplication(p.name, p.brand)
        }));

        // DB에 저장된 product_sort_rules 조회
        const sortRulesSetting = await ctx.db
            .query("settings")
            .withIndex("by_key", (q) => q.eq("key", "product_sort_rules"))
            .unique();

        let rules: { field: string; direction: string }[] = [
            { field: "brand", direction: "asc" },
            { field: "category", direction: "asc" },
            { field: "model", direction: "asc" },
            { field: "name", direction: "asc" },
        ];

        if (sortRulesSetting && sortRulesSetting.value) {
            try {
                const parsed = JSON.parse(sortRulesSetting.value);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    rules = parsed;
                }
            } catch (e) {
                console.error("Failed to parse product_sort_rules", e);
            }
        }
        
        return cleaned.sort((a, b) => {
            // 1. 베스트 상품 최상단 배치
            const aBest = !!a.isBest;
            const bBest = !!b.isBest;
            if (aBest && !bBest) return -1;
            if (!aBest && bBest) return 1;

            // 2. 베스트 상품끼리는 수동 지정 순서(order) 유지
            if (aBest && bBest) {
                if ((a.order ?? 0) !== (b.order ?? 0)) {
                    return (a.order ?? 0) - (b.order ?? 0);
                }
                return (a.name || "").localeCompare(b.name || "", 'ko');
            }

            // 3. 일반 상품: DB에 저장된 1~4순위 정렬 규칙 순차 적용
            for (const rule of rules) {
                let cmp = 0;
                const dir = rule.direction === "asc" ? 1 : -1;

                switch (rule.field) {
                    case "brand":
                        cmp = (a.brand || "").localeCompare(b.brand || "", 'ko');
                        break;
                    case "category":
                        cmp = (a.category || "").localeCompare(b.category || "", 'ko');
                        break;
                    case "model":
                        cmp = (a.model || "").localeCompare(b.model || "", 'ko');
                        break;
                    case "name":
                        cmp = (a.name || "").localeCompare(b.name || "", 'ko');
                        break;
                    case "monthlyPayment":
                        cmp = (a.monthlyPayment ?? 0) - (b.monthlyPayment ?? 0);
                        break;
                    case "order":
                        cmp = (a.order ?? 0) - (b.order ?? 0);
                        break;
                }

                if (cmp !== 0) {
                    return cmp * dir;
                }
            }

            return (a.name || "").localeCompare(b.name || "", 'ko');
        });
    },
});

// 상품 추가 또는 업데이트
export const upsert = mutation({
    args: {
        id: v.optional(v.id("products")),
        brand: v.string(),
        model: v.string(),
        name: v.string(),
        category: v.string(),
        slotCount: v.number(),
        monthlyPayment: v.number(),
        cardDiscountPayment: v.number(),
        image: v.string(),
        isVisible: v.boolean(),
        hasGift: v.boolean(),
        isBest: v.optional(v.boolean()),
        order: v.optional(v.number()),
        promotionId: v.optional(v.union(v.id("promotions"), v.null())),
        careProductId: v.optional(v.union(v.id("careProducts"), v.null())),
    },
    handler: async (ctx, args) => {
        const { id, ...data } = args;
        const now = new Date().toISOString();
        if (id) {
            await ctx.db.patch(id, { ...data, updatedAt: now });
            return id;
        } else {
            return await ctx.db.insert("products", {
                ...data,
                createdAt: now,
                updatedAt: now,
            });
        }
    },
});

// 가시성 토글
export const toggleVisibility = mutation({
    args: { id: v.id("products"), isVisible: v.boolean() },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, { isVisible: args.isVisible, updatedAt: new Date().toISOString() });
    },
});

// 사은품 여부 토글
export const toggleGift = mutation({
    args: { id: v.id("products"), hasGift: v.boolean() },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, { hasGift: args.hasGift, updatedAt: new Date().toISOString() });
    },
});

// 베스트 여부 토글 (기존 목록 순서 및 스크롤 위치 유지)
export const toggleBest = mutation({
    args: { id: v.id("products"), isBest: v.boolean() },
    handler: async (ctx, args) => {
        const product = await ctx.db.get(args.id);
        if (!product) return;

        const now = new Date().toISOString();
        await ctx.db.patch(args.id, { isBest: args.isBest, updatedAt: now });
    },
});

// 순서 업데이트
export const updateOrder = mutation({
    args: { 
        id: v.id("products"), 
        order: v.number() 
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, { 
            order: args.order, 
            updatedAt: new Date().toISOString() 
        });
    },
});

// 여러 제품 순서 일괄 업데이트 (드래그앤드롭 순서 변경)
export const reorderProducts = mutation({
    args: {
        orderedIds: v.array(v.id("products")),
    },
    handler: async (ctx, args) => {
        const now = new Date().toISOString();
        for (let i = 0; i < args.orderedIds.length; i++) {
            await ctx.db.patch(args.orderedIds[i], {
                order: i + 1,
                updatedAt: now,
            });
        }
    },
});

// 프로모션 업데이트
export const updatePromotion = mutation({
    args: { 
        id: v.id("products"), 
        promotionId: v.optional(v.union(v.id("promotions"), v.null())) 
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, { 
            promotionId: args.promotionId, 
            updatedAt: new Date().toISOString() 
        });
    },
});

// 상품 삭제
export const remove = mutation({
    args: { id: v.id("products") },
    handler: async (ctx, args) => {
        await ctx.db.delete(args.id);
    },
});

// 상품 일괄 삭제
export const removeMany = mutation({
    args: { ids: v.array(v.id("products")) },
    handler: async (ctx, args) => {
        for (const id of args.ids) {
            await ctx.db.delete(id);
        }
    },
});

// 구좌별 제휴카드 금액 일괄 설정
export const bulkUpdateCardDiscount = mutation({
    args: {
        updates: v.array(v.object({
            slotCount: v.number(),
            cardDiscountPayment: v.number(),
        })),
    },
    handler: async (ctx, args) => {
        const now = new Date().toISOString();
        const allProducts = await ctx.db.query("products").collect();
        
        for (const update of args.updates) {
            const targets = allProducts.filter(p => p.slotCount === update.slotCount);
            for (const p of targets) {
                await ctx.db.patch(p._id, {
                    cardDiscountPayment: update.cardDiscountPayment,
                    updatedAt: now,
                });
            }
        }
    },
});

// 상품 데이터 초기화 (Seed/Import)
export const seed = mutation({
    args: {
        products: v.array(
            v.object({
                brand: v.string(),
                model: v.string(),
                name: v.string(),
                category: v.string(),
                slotCount: v.number(),
                monthlyPayment: v.number(),
                cardDiscountPayment: v.number(),
                image: v.string(),
                isVisible: v.boolean(),
                hasGift: v.boolean(),
                isBest: v.optional(v.boolean()),
            })
        ),
    },
    handler: async (ctx, args) => {
        const now = new Date().toISOString();
        // 기존 데이터 삭제 
        const existing = await ctx.db.query("products").collect();
        for (const p of existing) {
            await ctx.db.delete(p._id);
        }

        // 새 데이터 추가
        for (const p of args.products) {
            await ctx.db.insert("products", {
                ...p,
                createdAt: now,
                updatedAt: now,
            });
        }
    },
});

export const syncFromBilligo = action({
    args: {},
    handler: async (ctx) => {
        const url = "https://xn--299ar6vqrd.com/api/v2/models?ca_id=035&filter_seller[]=AP-100045&section=models&list_size=200";
        const res = await fetch(url);
        if (!res.ok) {
            throw new Error(`Failed to fetch from Billigo: ${res.status}`);
        }
        const data = await res.json();
        
        if (!data.Lists || !Array.isArray(data.Lists)) {
            throw new Error("Invalid format from Billigo API");
        }

        const products = data.Lists.map((item: any, i: number) => {
            // Extract brand using regex like [애플]
            const brandMatch = item.model_name.match(/^\[(.*?)\]/);
            const brand = brandMatch ? brandMatch[1] : "기타";
            
            // Map categories based on primary_category_code or keywords in model_name
            const code = item.primary_category_code || "";
            const category = determineCategory(
                item.model_name || "",
                item.model || "",
                code,
                item.ca_name || ""
            );
            
            return {
                brand: brand,
                model: item.model || "모델명 없음",
                name: item.model_name || "상품명 없음",
                category: category,
                slotCount: parseInt(item.goods_add_gcodes) || 4,
                monthlyPayment: parseInt(item.goods_price) || 0,
                cardDiscountPayment: parseInt(item.model_sale_price) || 0,
                image: item.model_thumnail_url || "",
                isVisible: true,
                hasGift: false,
                order: i + 1, // 초기 순서 할당
            };
        });

        await ctx.runMutation(internal.products.replaceProducts, { products });
    }
});

export const replaceProducts = internalMutation({
    args: {
        products: v.array(
            v.object({
                brand: v.string(),
                model: v.string(),
                name: v.string(),
                category: v.string(),
                slotCount: v.number(),
                monthlyPayment: v.number(),
                cardDiscountPayment: v.number(),
                image: v.string(),
                isVisible: v.boolean(),
                hasGift: v.boolean(),
                isBest: v.optional(v.boolean()),
                order: v.optional(v.number()),
            })
        ),
    },
    handler: async (ctx, args) => {
        const now = new Date().toISOString();
        
        // 기존 데이터 삭제 전 베스트 상품 설정 보존 Map 구축
        const existing = await ctx.db.query("products").collect();
        const bestMap = buildBestExistingMap(existing);

        for (const p of existing) {
            await ctx.db.delete(p._id);
        }

        // 새 데이터 추가 (기존 베스트 설정 복원)
        for (const p of args.products) {
            const preservedInfo = getPreservedBestInfo(p, bestMap);
            await ctx.db.insert("products", {
                ...p,
                isBest: preservedInfo ? true : (p.isBest ?? false),
                order: preservedInfo?.order ?? p.order,
                hasGift: preservedInfo?.hasGift ?? p.hasGift,
                isVisible: preservedInfo?.isVisible ?? p.isVisible,
                ...(preservedInfo?.promotionId !== undefined ? { promotionId: preservedInfo.promotionId } : {}),
                createdAt: now,
                updatedAt: now,
            });
        }
    },
});

// Cafe24(anzdream00.cafe24.com) HTML 엔티티 디코딩 및 탭별 상품 파싱 헬퍼
function decodeHtmlEntities(str: string): string {
    let s = str;
    for (let i = 0; i < 2; i++) {
        s = s
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&#x27;/g, "'")
            .replace(/&nbsp;/g, " ")
            .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
    }
    return s;
}

const CAFE24_BRAND_MAP: [string, string][] = [
    ["삼성전자", "삼성"], ["삼성", "삼성"],
    ["LG전자", "LG"], ["LG", "LG"], ["엘지", "LG"],
    ["애플_아이패드", "애플"], ["애플", "애플"], ["Apple", "애플"],
    ["브람스안마의자", "브람스"], ["브람스", "브람스"],
    ["블룸즈베리랩", "블룸즈베리"], ["블룸즈베리", "블룸즈베리"],
    ["SK매직", "SK매직"],
    ["로보락", "로보락"],
    ["다이슨", "다이슨"],
    ["세라젬", "세라젬"],
    ["바디프랜드", "바디프랜드"],
    ["쿠쿠", "쿠쿠"],
    ["로라스타", "로라스타"],
    ["샤크", "샤크"],
    ["제스파", "제스파"],
    ["드리미", "드리미"],
    ["소노시즌", "소노시즌"],
    ["아츠아크", "아츠아크"],
    ["자코모", "자코모"],
    ["풀무원", "풀무원"],
    ["우즈", "우즈"],
    ["노바이러스", "노바이러스"],
    ["유라", "유라"],
    ["경동나비엔", "경동나비엔"],
    ["에스테오", "에스테오"],
    ["DJI", "DJI"],
    ["레노버", "레노버"],
    ["코지마", "코지마"],
    ["위닉스", "위닉스"],
    ["캐리어", "캐리어"],
    ["파세코", "파세코"],
    ["발뮤다", "발뮤다"],
    ["필립스", "필립스"],
    ["미닉스", "미닉스"],
    ["오아", "오아"],
    ["하만카돈", "하만카돈"],
    ["보스", "보스"],
    ["소니", "소니"],
    ["닌텐도", "닌텐도"],
].sort((a, b) => b[0].length - a[0].length) as [string, string][];

function extractBrandAndNameFromCafe24(rawTitle: string): { brand: string; modelName: string } {
    let title = rawTitle.trim();
    const specialPrefixes: string[] = [];
    title = title.replace(/^(★[^★]+★)\s*/g, (_, p) => {
        specialPrefixes.push(p.trim());
        return "";
    });
    title = title.replace(/^\[스마트케어[^\]]*\]\s*/i, "").trim();

    let brand = "기타";
    let cleanTitle = title;

    for (const [prefix, canonical] of CAFE24_BRAND_MAP) {
        if (title.toLowerCase().startsWith(prefix.toLowerCase())) {
            brand = canonical;
            if (prefix === "애플_아이패드") {
                cleanTitle = "아이패드 " + title.slice(prefix.length).trim();
            } else {
                cleanTitle = title.slice(prefix.length).replace(/^[_\s-]+/, "").trim();
            }
            break;
        }
    }

    if (brand === "기타") {
        const firstWord = title.split(/\s+/)[0];
        if (firstWord && firstWord.length <= 10) {
            brand = firstWord;
            cleanTitle = title.slice(firstWord.length).trim();
        }
    }

    const extra = specialPrefixes.length > 0 ? specialPrefixes.join(" ") + " " : "";
    return {
        brand,
        modelName: `[${brand}] ${extra}${cleanTitle}`.replace(/\s+/g, " ").trim(),
    };
}

function normalizeTabKey(raw: string): string {
    return raw.toLowerCase().replace(/\s+/g, "").replace(/스마트케어/g, "");
}

function parseCafe24TabProducts(htmlStr: string, targetTab: string, planName: string) {
    const tabLabels: Record<string, string> = {};
    const tabListMatch = htmlStr.match(/<ul[^>]*class="[^"]*main_product_tab[^"]*"[^>]*>([\s\S]*?)<\/ul>/i);
    if (tabListMatch) {
        const btnRegex = /data-id="([^"]+)"[^>]*>([\s\S]*?)<\/button>/gi;
        let btnMatch: RegExpExecArray | null;
        while ((btnMatch = btnRegex.exec(tabListMatch[1])) !== null) {
            tabLabels[btnMatch[1]] = decodeHtmlEntities(btnMatch[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
        }
    }

    const sections: { id: string; start: number }[] = [];
    const secRegex = /<div[^>]*class="[^"]*tabcontent[^"]*"[^>]*id="(tabContent\d+)"[^>]*>/gi;
    let secMatch: RegExpExecArray | null;
    while ((secMatch = secRegex.exec(htmlStr)) !== null) {
        sections.push({ id: secMatch[1], start: secMatch.index });
    }

    // 1) targetTab이 tabContent ID로 직접 일치하는지 확인
    let matchedSection = targetTab ? sections.find((s) => s.id.toLowerCase() === targetTab.toLowerCase()) : undefined;

    // 2) targetTab이 탭 라벨(예: "5트리플", "4더블", "5싱글")로 일치하는지 확인
    if (!matchedSection && targetTab) {
        const normTarget = normalizeTabKey(targetTab);
        matchedSection = sections.find((s) => {
            const label = normalizeTabKey(tabLabels[s.id] || "");
            return label && (label === normTarget || (normTarget === "5" && label === "5싱글"));
        });
    }

    // 3) targetTab이 없으면 plan.name 기준으로 자동 매칭
    if (!matchedSection) {
        const normPlan = normalizeTabKey(planName);
        matchedSection = sections.find((s) => {
            const label = normalizeTabKey(tabLabels[s.id] || "");
            if (!label) return false;
            if (normPlan === "5" && label === "5싱글") return true;
            return label === normPlan;
        });
    }

    if (!matchedSection) {
        return { matchedTabId: "", matchedTabLabel: "", items: [] as any[] };
    }

    const secIndex = sections.findIndex((s) => s.id === matchedSection!.id);
    const chunkStart = matchedSection.start;
    const chunkEnd = secIndex + 1 < sections.length ? sections[secIndex + 1].start : htmlStr.length;
    const chunk = htmlStr.slice(chunkStart, chunkEnd);

    const cardStarts: number[] = [];
    const cardRegex = /<li[^>]*id="anchorBoxId_\d+"[^>]*>/gi;
    let cMatch: RegExpExecArray | null;
    while ((cMatch = cardRegex.exec(chunk)) !== null) {
        cardStarts.push(cMatch.index);
    }

    const items: any[] = [];
    for (let j = 0; j < cardStarts.length; j++) {
        const cStart = cardStarts[j];
        const cEnd = j + 1 < cardStarts.length ? cardStarts[j + 1] : chunk.length;
        const card = chunk.slice(cStart, cEnd);

        const imgMatch = card.match(/<img[^>]*src=["']((?:https?:)?\/\/[^"']*cafe24img\.com[^"']*web\/product\/[^"']+)["']/i);
        let image = imgMatch ? imgMatch[1] : "";
        if (image.startsWith("//")) image = "https:" + image;

        const nameDiv = card.match(/<div class="name">([\s\S]*?)<\/div>/i);
        const rawTitle = nameDiv ? decodeHtmlEntities(nameDiv[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()) : "";

        const specMatch = card.match(/class="[^"]*spec"[^>]*>([\s\S]*?)<\/ul>/i);
        let model = "모델명 없음";
        if (specMatch) {
            const liMatch = specMatch[1].match(/<li[^>]*>([\s\S]*?)<\/li>/i);
            if (liMatch) {
                const parsedModel = decodeHtmlEntities(liMatch[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
                if (parsedModel) model = parsedModel;
            }
        }

        if (!rawTitle && !image) continue;
        const { modelName } = extractBrandAndNameFromCafe24(rawTitle);

        items.push({
            model_name: modelName,
            model,
            ca_name: "",
            primary_category_code: "",
            model_thumnail_url: image,
        });
    }

    return {
        matchedTabId: matchedSection.id,
        matchedTabLabel: tabLabels[matchedSection.id] || matchedSection.id,
        items,
    };
}

// 상품(플랜)별 제품 동기화 액션
export const syncProductsForPlan = action({
    args: {
        planId: v.id("careProducts"),
    },
    handler: async (ctx, args) => {
        // 1. plan 정보 조회
        const plan = await ctx.runQuery(api.careProducts.getById, { id: args.planId });
        if (!plan) {
            throw new Error("상품 정보가 존재하지 않습니다.");
        }
        if (!plan.syncUrl) {
            throw new Error("동기화 URL이 등록되지 않은 상품입니다.");
        }
        
        // 2. URL 수집 및 다중 URL 분리 처리
        const rawSyncUrl = plan.syncUrl || "";
        const syncUrls = rawSyncUrl.split(/[\n,]+/).map(u => u.trim()).filter(Boolean);

        if (syncUrls.length === 0) {
            throw new Error("동기화 URL이 등록되지 않은 상품입니다.");
        }

        console.log(`Fetching ${syncUrls.length} syncUrl(s) for plan:`, plan.name);

        let combinedLists: any[] = [];
        let errorMessages: string[] = [];

        const requestHeaders = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7"
        };

        const cafe24HtmlCache = new Map<string, string>();

        for (let idx = 0; idx < syncUrls.length; idx++) {
            const rawUrl = syncUrls[idx];
            
            // Candidate URL 목록 생성 (사용자가 웹페이지 주소나 bizinno.kr 등을 입력한 경우 API 엔드포인트 자동 변환)
            const trimmedUrl = rawUrl.trim();

            // 0-A) Cafe24(anzdream00.cafe24.com) 메인 탭 HTML 직접 파싱 지원
            if (trimmedUrl.includes("anzdream00.cafe24.com")) {
                try {
                    const parsed = new URL(trimmedUrl);
                    const basePageUrl = `${parsed.origin}/`;
                    const targetTab =
                        parsed.searchParams.get("tab") ||
                        (parsed.hash ? parsed.hash.replace(/^#/, "") : "") ||
                        "";

                    let html = cafe24HtmlCache.get(basePageUrl);
                    if (!html) {
                        console.log(`[Cafe24 Fetch] Fetching ${basePageUrl}`);
                        const res = await fetch(basePageUrl, {
                            headers: {
                                "User-Agent": requestHeaders["User-Agent"],
                                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                                "Accept-Language": requestHeaders["Accept-Language"],
                            },
                        });
                        if (!res.ok) {
                            throw new Error(`HTTP ${res.status} 응답`);
                        }
                        html = await res.text();
                        if (res.url.includes("veritas-hub.cafe24.com/challenge") || html.includes("veritas-hub.cafe24.com/challenge")) {
                            throw new Error("클라우드 서버(해외 IP)에서 Cafe24 보안 확인 페이지가 반환되어 자동 동기화가 제한됩니다. 국내 환경에서 scripts/sync_cafe24_products.js를 실행하거나 비즈이노 복구 후 자동 동기화를 이용해주세요.");
                        }
                        cafe24HtmlCache.set(basePageUrl, html);
                    }

                    const { matchedTabId, matchedTabLabel, items } = parseCafe24TabProducts(html, targetTab, plan.name);
                    if (items.length > 0) {
                        combinedLists.push(...items);
                        console.log(`[Cafe24] Successfully parsed ${items.length} products from ${matchedTabId} (${matchedTabLabel})`);
                        continue;
                    } else {
                        errorMessages.push(`URL ${idx + 1} (${rawUrl}): 일치하는 탭(${targetTab || plan.name})에서 상품을 찾지 못했습니다.`);
                        continue;
                    }
                } catch (err: any) {
                    const msg = err.message || String(err);
                    console.error("[Cafe24 Fetch Failed]", err);
                    errorMessages.push(`URL ${idx + 1} (${rawUrl}): ${msg}`);
                    continue;
                }
            }

            // 0-B) bizinno.kr 전용 Supabase REST API 직접 연동 (차후 복구 시 그대로 재사용 가능)
            if (trimmedUrl.includes("bizinno.kr") || trimmedUrl.includes("tvtpvecnjyjnvjhbozks.supabase.co")) {
                const supabaseUrl = "https://tvtpvecnjyjnvjhbozks.supabase.co";
                const apiKey = "sb_publishable_bgd5nh-qDblE3CfK6SbJXw_brkDvmXC";
                
                const queryStr = trimmedUrl.includes("?") ? trimmedUrl.split("?")[1] : "";
                const params = new URLSearchParams(queryStr);
                const accountsParam = params.get("accounts");
                const targetSlotCount = accountsParam ? Number(accountsParam) : plan.slotCount;

                try {
                    console.log(`[Bizinno Supabase Fetch] URL ${idx + 1}/${syncUrls.length}: fetching slotCount ${targetSlotCount}`);
                    const res = await fetch(`${supabaseUrl}/rest/v1/products?select=*&order=노출_순위.asc.nullslast`, {
                        headers: {
                            "apikey": apiKey,
                            "Authorization": `Bearer ${apiKey}`
                        }
                    });

                    if (res.ok) {
                        const rawList = await res.json();
                        if (Array.isArray(rawList)) {
                            // 공개 여부가 true(공개)이고 해당 구좌수에 일치하는 제품만 정확하게 필터링
                            const filtered = rawList.filter(p => {
                                const matchSlot = p["구좌수"] === targetSlotCount || p.slotCount === targetSlotCount || p.accounts === targetSlotCount;
                                const isPublic = p["공개_여부"] === true || p.isPublic === true || p.isVisible === true || p["공개_여부"] === "Y" || p["공개_여부"] === undefined;
                                return matchSlot && isPublic;
                            });
                            
                            const bizinnoProducts = filtered.map(p => {
                                const brandName = p["브랜드"] || p.brand || "기타";
                                const rawProdName = p["제품명"] || p.name || p.model_name || "상품명 없음";
                                const formattedName = rawProdName.startsWith("[") ? rawProdName : `[${brandName}] ${rawProdName}`;
                                
                                return {
                                    model_name: formattedName,
                                    model: p["모델명"] || p.model || "모델명 없음",
                                    ca_name: p["카테고리"] || p.category || "",
                                    primary_category_code: "",
                                    model_thumnail_url: p["메인_썸네일(목록용)"] || p.image || ""
                                };
                            });

                            if (bizinnoProducts.length > 0) {
                                combinedLists.push(...bizinnoProducts);
                                console.log(`[Bizinno Supabase] Successfully fetched ${bizinnoProducts.length} public products for accounts=${targetSlotCount}`);
                                continue;
                            }
                        }
                    }
                } catch (err: any) {
                    console.error("[Bizinno Supabase Fetch Failed]", err);
                }
            }

            // Candidate URL 목록 생성 (일반 타사 API 서버 또는 릴레이 서버)
            const candidates: string[] = [];

            // 1) dasonin / 다소닌 API 서버(xn--299ar6vqrd.com) 지원
            if (trimmedUrl.includes("xn--299ar6vqrd.com") || trimmedUrl.includes("dasonin")) {
                const queryStr = trimmedUrl.includes("?") ? trimmedUrl.split("?")[1] : "";
                const params = new URLSearchParams(queryStr);
                if (!params.has("section")) params.set("section", "models");
                if (!params.has("list_size")) params.set("list_size", "200");
                candidates.push(`https://xn--299ar6vqrd.com/api/v2/models?${params.toString()}`);
            }

            // 2) model/list.php URL ➔ api/v2/models 변환
            if (trimmedUrl.includes("model/list.php")) {
                let apiU = trimmedUrl.replace("model/list.php", "api/v2/models");
                if (!apiU.includes("section=models")) {
                    apiU += (apiU.includes("?") ? "&" : "?") + "section=models&list_size=200";
                }
                candidates.push(apiU);
            } else if (!trimmedUrl.includes("api/v2/models") && !trimmedUrl.includes(".json")) {
                // 3) 메인 웹페이지 주소 (예: https://domain.com/?accounts=2) ➔ api/v2/models 변환
                const queryStr = trimmedUrl.includes("?") ? trimmedUrl.split("?")[1] : "";
                const baseUrl = trimmedUrl.split("?")[0].replace(/\/$/, "");
                let apiU = `${baseUrl}/api/v2/models`;
                if (queryStr) {
                    apiU += `?${queryStr}` + (queryStr.includes("section=models") ? "" : "&section=models&list_size=200");
                } else {
                    apiU += "?section=models&list_size=200";
                }
                candidates.push(apiU);
            }

            candidates.push(trimmedUrl);
            const uniqueCandidates = Array.from(new Set(candidates));

            let success = false;
            let lastError = "";

            for (const candUrl of uniqueCandidates) {
                try {
                    console.log(`[URL ${idx + 1}/${syncUrls.length}] Trying:`, candUrl);
                    const res = await fetch(candUrl, { headers: requestHeaders });
                    
                    if (!res.ok) {
                        lastError = `HTTP ${res.status} 응답`;
                        continue;
                    }

                    const contentType = res.headers.get("content-type") || "";
                    const bodyText = await res.text();

                    if (!bodyText.trim().startsWith("{") && !bodyText.trim().startsWith("[")) {
                        lastError = `JSON API가 아닌 HTML 웹페이지 응답 (Content-Type: ${contentType})`;
                        continue;
                    }

                    const data = JSON.parse(bodyText);
                    if (data.Lists && Array.isArray(data.Lists)) {
                        combinedLists.push(...data.Lists);
                        success = true;
                        console.log(`[URL ${idx + 1}/${syncUrls.length}] Success from ${candUrl}: ${data.Lists.length} products`);
                        break;
                    } else if (Array.isArray(data)) {
                        combinedLists.push(...data);
                        success = true;
                        console.log(`[URL ${idx + 1}/${syncUrls.length}] Success from ${candUrl}: ${data.length} products`);
                        break;
                    } else {
                        lastError = `응답에 제품 목록(Lists) 배열이 없습니다.`;
                    }
                } catch (err: any) {
                    lastError = err.message || String(err);
                }
            }

            if (!success) {
                errorMessages.push(`URL ${idx + 1} (${rawUrl}): ${lastError}`);
            }
        }

        if (combinedLists.length === 0) {
            throw new Error(`동기화 실패: 등록된 URL에서 유효한 제품 데이터를 가져올 수 없습니다.\n${errorMessages.join("\n")}`);
        }

        // 중복 모델 제거 (페이지/URL 간 동일 제품 중복 방지)
        const seenKeys = new Set<string>();
        const uniqueCombinedLists: any[] = [];
        for (const item of combinedLists) {
            const key = `${item.model || ''}_${item.model_name || ''}`;
            if (!seenKeys.has(key)) {
                seenKeys.add(key);
                uniqueCombinedLists.push(item);
            }
        }

        // 3. 제품 데이터 파싱 및 통합
        const slotCount = plan.slotCount;

        // 제휴카드 요금 기본값 가져오기
        const existingProducts = await ctx.runQuery(api.products.get);
        const defaultCardDiscount = (plan as any).cardDiscountPayment !== undefined && (plan as any).cardDiscountPayment !== null
            ? Math.max(0, plan.monthlyPayment - ((plan as any).cardDiscountPayment || 0))
            : (existingProducts.find(p => p.slotCount === slotCount && p.cardDiscountPayment)?.cardDiscountPayment || 0);

        const products = uniqueCombinedLists.map((item: any, i: number) => {
            const rawName = item.model_name || "상품명 없음";
            const brandMatch = rawName.match(/^\[(.*?)\]/);
            const brand = brandMatch ? brandMatch[1] : "기타";
            const cleanedName = cleanBrandDeduplication(rawName, brand);
            
            // 카테고리 판별 로직
            const code = item.primary_category_code || "";
            const category = determineCategory(
                cleanedName,
                item.model || "",
                code,
                item.ca_name || ""
            );
            
            return {
                brand: brand,
                model: item.model || "모델명 없음",
                name: cleanedName,
                category: category,
                slotCount: slotCount,
                monthlyPayment: plan.monthlyPayment, // 플랜에 지정된 월납입금 대입
                cardDiscountPayment: defaultCardDiscount, // 기존 제휴카드 할인 가격 적용
                image: item.model_thumnail_url || "",
                isVisible: true,
                hasGift: false,
                careProductId: args.planId, // 해당 플랜 ID 주입
                order: i + 1,
            };
        });
        
        // 4. Mutation 실행하여 특정 플랜 데이터만 교체
        await ctx.runMutation(internal.products.replaceProductsForPlan, { 
            planId: args.planId, 
            products 
        });
    }
});

// 특정 구좌에 대한 제품 데이터 교체 internal mutation
export const replaceProductsForSlot = internalMutation({
    args: {
        slotCount: v.number(),
        products: v.array(
            v.object({
                brand: v.string(),
                model: v.string(),
                name: v.string(),
                category: v.string(),
                slotCount: v.number(),
                monthlyPayment: v.number(),
                cardDiscountPayment: v.number(),
                image: v.string(),
                isVisible: v.boolean(),
                hasGift: v.boolean(),
                isBest: v.optional(v.boolean()),
                order: v.optional(v.number()),
            })
        ),
    },
    handler: async (ctx, args) => {
        const now = new Date().toISOString();
        
        // 해당 구좌수의 기존 제품들만 조회 및 베스트 상품 설정 보존 Map 구축
        const existing = await ctx.db
            .query("products")
            .withIndex("by_slotCount", q => q.eq("slotCount", args.slotCount))
            .collect();
        const bestMap = buildBestExistingMap(existing);
            
        for (const p of existing) {
            await ctx.db.delete(p._id);
        }
        
        // 새 제품 입력 (기존 베스트 설정 복원)
        for (const p of args.products) {
            const preservedInfo = getPreservedBestInfo(p, bestMap);
            await ctx.db.insert("products", {
                ...p,
                isBest: preservedInfo ? true : (p.isBest ?? false),
                order: preservedInfo?.order ?? p.order,
                hasGift: preservedInfo?.hasGift ?? p.hasGift,
                isVisible: preservedInfo?.isVisible ?? p.isVisible,
                ...(preservedInfo?.promotionId !== undefined ? { promotionId: preservedInfo.promotionId } : {}),
                createdAt: now,
                updatedAt: now,
            });
        }
    }
});

// 특정 스마트케어 상품(플랜)에 대한 제품 데이터 교체 internal mutation
export const replaceProductsForPlan = internalMutation({
    args: {
        planId: v.id("careProducts"),
        products: v.array(
            v.object({
                brand: v.string(),
                model: v.string(),
                name: v.string(),
                category: v.string(),
                slotCount: v.number(),
                monthlyPayment: v.number(),
                cardDiscountPayment: v.number(),
                image: v.string(),
                isVisible: v.boolean(),
                hasGift: v.boolean(),
                isBest: v.optional(v.boolean()),
                careProductId: v.optional(v.union(v.id("careProducts"), v.null())),
                order: v.optional(v.number()),
            })
        ),
    },
    handler: async (ctx, args) => {
        const now = new Date().toISOString();
        
        // 해당 플랜의 기존 제품들만 조회 및 베스트 상품 설정 보존 Map 구축
        const existing = await ctx.db
            .query("products")
            .withIndex("by_careProductId", q => q.eq("careProductId", args.planId))
            .collect();
        const bestMap = buildBestExistingMap(existing);
            
        for (const p of existing) {
            await ctx.db.delete(p._id);
        }
        
        // 새 제품 입력 (기존 베스트 설정 복원)
        for (const p of args.products) {
            const preservedInfo = getPreservedBestInfo(p, bestMap);
            await ctx.db.insert("products", {
                ...p,
                isBest: preservedInfo ? true : (p.isBest ?? false),
                order: preservedInfo?.order ?? p.order,
                hasGift: preservedInfo?.hasGift ?? p.hasGift,
                isVisible: preservedInfo?.isVisible ?? p.isVisible,
                ...(preservedInfo?.promotionId !== undefined ? { promotionId: preservedInfo.promotionId } : {}),
                createdAt: now,
                updatedAt: now,
            });
        }

        // 해당 플랜의 최근 동기화 시각(lastSyncedAt) 업데이트
        await ctx.db.patch(args.planId, {
            lastSyncedAt: now,
            updatedAt: now,
        });
    }
});

// 자동 업데이트 Cron 전용 internal action (분단위 시각 대조)
export const runAutoUpdateCron = internalAction({
    args: { targetTime: v.optional(v.string()) },
    handler: async (ctx, args) => {
        const careProducts: any[] = await ctx.runQuery(api.careProducts.get);
        
        // 현재 한국 시각 KST (UTC + 9) HH:mm 계산
        const now = new Date();
        const kstDate = new Date(now.getTime() + (9 * 60 * 60 * 1000));
        const kstHours = String(kstDate.getUTCHours()).padStart(2, '0');
        const kstMinutes = String(kstDate.getUTCMinutes()).padStart(2, '0');
        const currentKstTime = `${kstHours}:${kstMinutes}`;

        const checkTime = args.targetTime || currentKstTime;

        const activePlans = careProducts.filter(p => {
            if (!p.autoUpdate || !p.syncUrl) return false;
            const sched = p.autoUpdateSchedule || "00:00";
            if (sched === "both") {
                return checkTime === "00:00" || checkTime === "12:00";
            }
            return sched === checkTime;
        });

        if (activePlans.length > 0) {
            console.log(`[Auto-Update Cron] Executing for ${activePlans.length} plan(s) at KST ${checkTime}`);
            for (const plan of activePlans) {
                try {
                    await ctx.runAction(api.products.syncProductsForPlan, { planId: plan._id });
                    console.log(`[Auto-Update Cron] Successfully synced plan: ${plan.name}`);
                } catch (err: any) {
                    console.error(`[Auto-Update Cron Error] Plan ${plan.name} (${plan._id}):`, err);
                }
            }
        }
    }
});

// 기존 DB 전체 제품명 브랜드 중복 일괄 정리 mutation
export const cleanupDatabaseProductNames = mutation({
    args: {},
    handler: async (ctx) => {
        const products = await ctx.db.query("products").collect();
        let updatedCount = 0;
        for (const p of products) {
            const cleaned = cleanBrandDeduplication(p.name, p.brand);
            if (cleaned !== p.name) {
                await ctx.db.patch(p._id, { name: cleaned, updatedAt: new Date().toISOString() });
                updatedCount++;
            }
        }
        return { total: products.length, updated: updatedCount };
    }
});

// 외부(국내 환경 스크립트 등)에서 파싱한 제품 목록을 특정 플랜에 반영하는 mutation
export const applyParsedProductsForPlan = mutation({
    args: {
        planId: v.id("careProducts"),
        items: v.array(
            v.object({
                model_name: v.string(),
                model: v.string(),
                model_thumnail_url: v.string(),
                ca_name: v.optional(v.string()),
                primary_category_code: v.optional(v.string()),
            })
        ),
    },
    handler: async (ctx, args) => {
        const plan = await ctx.db.get(args.planId);
        if (!plan) {
            throw new Error("상품 정보가 존재하지 않습니다.");
        }
        if (args.items.length === 0) {
            throw new Error("반영할 제품 데이터가 비어 있습니다.");
        }

        const seenKeys = new Set<string>();
        const uniqueItems: typeof args.items = [];
        for (const item of args.items) {
            const key = `${item.model || ""}_${item.model_name || ""}`;
            if (!seenKeys.has(key)) {
                seenKeys.add(key);
                uniqueItems.push(item);
            }
        }

        const slotCount = plan.slotCount;
        const discountAmount = (plan as any).cardDiscountPayment || 0;
        const defaultCardDiscount =
            (plan as any).cardDiscountPayment !== undefined && (plan as any).cardDiscountPayment !== null
                ? Math.max(0, plan.monthlyPayment - discountAmount)
                : 0;

        const now = new Date().toISOString();
        const existing = await ctx.db
            .query("products")
            .withIndex("by_careProductId", (q) => q.eq("careProductId", args.planId))
            .collect();
        const bestMap = buildBestExistingMap(existing);

        for (const p of existing) {
            await ctx.db.delete(p._id);
        }

        let inserted = 0;
        for (let i = 0; i < uniqueItems.length; i++) {
            const item = uniqueItems[i];
            const rawName = item.model_name || "상품명 없음";
            const brandMatch = rawName.match(/^\[(.*?)\]/);
            const brand = brandMatch ? brandMatch[1] : "기타";
            const cleanedName = cleanBrandDeduplication(rawName, brand);
            const category = determineCategory(
                cleanedName,
                item.model || "",
                item.primary_category_code || "",
                item.ca_name || ""
            );

            const preservedInfo = getPreservedBestInfo(
                { model: item.model || "모델명 없음", name: cleanedName, brand },
                bestMap
            );

            await ctx.db.insert("products", {
                brand,
                model: item.model || "모델명 없음",
                name: cleanedName,
                category,
                slotCount,
                monthlyPayment: plan.monthlyPayment,
                cardDiscountPayment: defaultCardDiscount,
                image: item.model_thumnail_url || "",
                isVisible: preservedInfo?.isVisible ?? true,
                hasGift: preservedInfo?.hasGift ?? false,
                isBest: preservedInfo ? true : false,
                careProductId: args.planId,
                order: preservedInfo?.order ?? i + 1,
                ...(preservedInfo?.promotionId !== undefined ? { promotionId: preservedInfo.promotionId } : {}),
                createdAt: now,
                updatedAt: now,
            });
            inserted++;
        }

        await ctx.db.patch(args.planId, {
            lastSyncedAt: now,
            updatedAt: now,
        });

        return { planName: plan.name, inserted, preservedBest: existing.filter((p) => p.isBest).length };
    },
});

// 기존 노트북 카테고리 재분류 마이그레이션 mutation
export const reclassifyLaptops = mutation({
    args: {},
    handler: async (ctx) => {
        const allProducts = await ctx.db.query("products").collect();
        let count = 0;
        const now = new Date().toISOString();
        for (const p of allProducts) {
            const cleanName = p.name.toLowerCase().replace(/\s/g, "");
            const isLaptopTablet = cleanName.includes("노트북") || cleanName.includes("그램") || cleanName.includes("맥북") || cleanName.includes("갤럭시북") || cleanName.includes("아이패드") || cleanName.includes("ipad") || cleanName.includes("태블릿") || cleanName.includes("갤럭시탭") || cleanName.includes("컴퓨터") || cleanName.includes("pc");
            if (isLaptopTablet && p.category !== "TV/디지털") {
                await ctx.db.patch(p._id, { category: "TV/디지털", updatedAt: now });
                count++;
            }
        }
        return count;
    }
});
