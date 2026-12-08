import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { nowKST } from "./utils";
// Force sync after npm install convex

export const getAllPartners = query({
    handler: async (ctx) => {
        return await ctx.db.query("partners").collect();
    },
});

export const getPartnerById = query({
    args: { partnerId: v.string() },
    handler: async (ctx, args) => {
        let p = await ctx.db
            .query("partners")
            .withIndex("by_partnerId", (q) => q.eq("partnerId", args.partnerId))
            .unique();
        if (!p) {
            p = await ctx.db
                .query("partners")
                .withIndex("by_loginId", (q) => q.eq("loginId", args.partnerId))
                .unique();
        }
        if (!p) {
            p = await ctx.db
                .query("partners")
                .withIndex("by_customUrl", (q) => q.eq("customUrl", args.partnerId))
                .unique();
        }
        return p;
    },
});

export const getPartnerByLoginId = query({
    args: { loginId: v.string() },
    handler: async (ctx, args) => {
        let partner = await ctx.db
            .query("partners")
            .withIndex("by_loginId", (q) => q.eq("loginId", args.loginId))
            .unique();
        if (!partner) {
            partner = await ctx.db
                .query("partners")
                .withIndex("by_partnerId", (q) => q.eq("partnerId", args.loginId))
                .unique();
        }
        if (!partner) {
            partner = await ctx.db
                .query("partners")
                .withIndex("by_customUrl", (q) => q.eq("customUrl", args.loginId))
                .unique();
        }
        return partner;
    },
});

export const getPartnerByCustomUrl = query({
    args: { customUrl: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("partners")
            .withIndex("by_customUrl", (q) => q.eq("customUrl", args.customUrl))
            .unique();
    },
});

export const searchPartners = query({
    args: { query: v.string() },
    handler: async (ctx, args) => {
        if (!args.query) return [];
        const partners = await ctx.db.query("partners").collect();
        return partners.filter(p =>
            p.companyName.toLowerCase().includes(args.query.toLowerCase()) ||
            p.ceoName.toLowerCase().includes(args.query.toLowerCase())
        );
    }
});

export const createPartner = mutation({
    args: {
        companyName: v.string(),
        businessNumber: v.string(),
        ceoName: v.string(),
        managerName: v.string(),
        managerPhone: v.string(),
        managerEmail: v.string(),
        shopType: v.string(),
        memberCount: v.string(),
        customUrl: v.string(),
        pointInfo: v.string(),
        brandColor: v.string(),
        loginId: v.string(),
        loginPassword: v.string(),
        status: v.string(),
        parentPartnerId: v.optional(v.string()),
        parentPartnerName: v.optional(v.string()),
        logoUrl: v.optional(v.string()),
        logoText: v.optional(v.string()),
        landingTitle: v.optional(v.string()),
        shopUrl: v.optional(v.string()),
        partnerGroup: v.optional(v.string()),
        showLandingUrl: v.optional(v.boolean()),
        landingVisibility: v.optional(
            v.object({
                smartcare: v.optional(v.boolean()),
                happy450: v.optional(v.boolean()),
                maeum: v.optional(v.boolean()),
                maeumAd: v.optional(v.boolean()),
                smartcareAd: v.optional(v.boolean()),
                maeumNew: v.optional(v.boolean()),
                maeumMili: v.optional(v.boolean()),
                happy450Mili: v.optional(v.boolean()),
                happy450MiliNew: v.optional(v.boolean()),
                happy450Pass: v.optional(v.boolean()),
                happy450Pass2: v.optional(v.boolean()),
            })
        ),
        role: v.optional(v.string()),
        approvedAt: v.optional(v.string()),
        approvedBy: v.optional(v.string()),
        inquiryPhone: v.optional(v.string()),
        sonoAuthCode: v.optional(v.string()),
        affiliation: v.optional(v.string()),
        employeeNumber: v.optional(v.string()),
        departmentName: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const partnerId = `P-${Date.now()}`;
        const createdAt = nowKST();

        let sonoAuthCode = args.sonoAuthCode ? args.sonoAuthCode.trim() : undefined;
        if ((!sonoAuthCode || sonoAuthCode === '') && args.parentPartnerId) {
            const pId = args.parentPartnerId.trim();
            const parent = await ctx.db
                .query("partners")
                .withIndex("by_partnerId", (q) => q.eq("partnerId", pId))
                .unique() || await ctx.db
                .query("partners")
                .withIndex("by_loginId", (q) => q.eq("loginId", pId))
                .unique();
            if (parent?.sonoAuthCode) {
                sonoAuthCode = parent.sonoAuthCode.trim();
            }
        }

        const id = await ctx.db.insert("partners", {
            ...args,
            sonoAuthCode,
            role: args.role || "master",
            partnerId,
            createdAt,
        });
        return partnerId;
    },
});

// 상위 파트너 체인을 탐색하여 유효한 소노접수 인증코드(sonoAuthCode)를 가져오는 쿼리
export const getEffectiveSonoAuthCode = query({
    args: { partnerId: v.string() },
    handler: async (ctx, args) => {
        const DEFAULT_CODE = "BIZI0011";
        if (!args.partnerId) return DEFAULT_CODE;

        let currentId = args.partnerId.trim();
        const visited = new Set<string>();

        while (currentId && !visited.has(currentId)) {
            visited.add(currentId);
            let partner = await ctx.db
                .query("partners")
                .withIndex("by_partnerId", (q) => q.eq("partnerId", currentId))
                .unique();

            if (!partner) {
                partner = await ctx.db
                    .query("partners")
                    .withIndex("by_loginId", (q) => q.eq("loginId", currentId))
                    .unique();
            }
            if (!partner) {
                partner = await ctx.db
                    .query("partners")
                    .withIndex("by_customUrl", (q) => q.eq("customUrl", currentId))
                    .unique();
            }
            if (!partner) {
                partner = await ctx.db
                    .query("partners")
                    .filter((q) => q.eq(q.field("companyName"), currentId))
                    .first();
            }

            if (!partner) break;

            // 직접 설정된 소노인증코드가 있으면 반환
            if (partner.sonoAuthCode && partner.sonoAuthCode.trim() !== "") {
                return partner.sonoAuthCode.trim();
            }

            // 상위 파트너가 있으면 상위 파트너 탐색
            if (partner.parentPartnerId && partner.parentPartnerId.trim() !== "") {
                currentId = partner.parentPartnerId.trim();
            } else {
                break;
            }
        }

        return DEFAULT_CODE;
    }
});

export const validatePartnerCredentials = mutation({
    args: {
        loginId: v.string(),
        password: v.string(),
    },
    handler: async (ctx, args) => {
        console.log(`[Convex Auth] Checking Login: ${args.loginId}`);
        const partner = await ctx.db
            .query("partners")
            .withIndex("by_loginId", (q) => q.eq("loginId", args.loginId))
            .unique();

        if (!partner) {
            console.log(`[Convex Auth] Partner NOT FOUND for: ${args.loginId}`);
            return { valid: false };
        }

        console.log(`[Convex Auth] Partner Found. Checking password...`);
        // Trim compare just in case
        const dbPw = String(partner.loginPassword).trim();
        const inputPw = String(args.password).trim();

        if (dbPw !== inputPw) {
            console.log(`[Convex Auth] Password MISMATCH for: ${args.loginId}. DB: [${dbPw}], Input: [${inputPw}]`);
            return { valid: false };
        }

        if (partner.status !== 'active') {
            console.log(`[Convex Auth] Partner NOT ACTIVE: ${partner.status}`);
            return { valid: false };
        }

        console.log(`[Convex Auth] Login SUCCESS for: ${args.loginId}`);
        return {
            valid: true,
            partner
        };
    },
});

export const updatePartner = mutation({
    args: {
        partnerId: v.string(),
        updates: v.any(),
    },
    handler: async (ctx, args) => {
        let partner = await ctx.db
            .query("partners")
            .withIndex("by_partnerId", (q) => q.eq("partnerId", args.partnerId))
            .unique();
        if (!partner) {
            partner = await ctx.db
                .query("partners")
                .withIndex("by_loginId", (q) => q.eq("loginId", args.partnerId))
                .unique();
        }
        if (!partner) {
            partner = await ctx.db
                .query("partners")
                .withIndex("by_customUrl", (q) => q.eq("customUrl", args.partnerId))
                .unique();
        }
        if (!partner) {
            partner = await ctx.db
                .query("partners")
                .filter((q) => q.eq(q.field("companyName"), args.partnerId))
                .first();
        }
        if (!partner) return false;

        // Ensure showLandingUrl is converted to boolean if passed as boolean/string/undefined
        const patchData = { ...args.updates };
        if (patchData.landingVisibility !== undefined && patchData.landingVisibility !== null) {
            const lv = patchData.landingVisibility || {};
            patchData.landingVisibility = {
                smartcare: lv.smartcare !== false && lv.smartcare !== "false",
                happy450: lv.happy450 !== false && lv.happy450 !== "false",
                maeum: lv.maeum === true || lv.maeum === "true",
                maeumAd: lv.maeumAd === true || lv.maeumAd === "true",
                smartcareAd: lv.smartcareAd === true || lv.smartcareAd === "true",
                maeumNew: lv.maeumNew === true || lv.maeumNew === "true",
                maeumMili: lv.maeumMili === true || lv.maeumMili === "true",
                happy450Mili: lv.happy450Mili === true || lv.happy450Mili === "true",
                happy450MiliNew: lv.happy450MiliNew === true || lv.happy450MiliNew === "true",
                happy450Pass: lv.happy450Pass === true || lv.happy450Pass === "true",
                happy450Pass2: lv.happy450Pass2 === true || lv.happy450Pass2 === "true",
            };
            const hasAny =
                patchData.landingVisibility.smartcare ||
                patchData.landingVisibility.happy450 ||
                patchData.landingVisibility.maeum ||
                patchData.landingVisibility.maeumAd ||
                patchData.landingVisibility.smartcareAd ||
                patchData.landingVisibility.maeumNew ||
                patchData.landingVisibility.maeumMili ||
                patchData.landingVisibility.happy450Mili ||
                patchData.landingVisibility.happy450MiliNew ||
                patchData.landingVisibility.happy450Pass ||
                patchData.landingVisibility.happy450Pass2;
            if (patchData.showLandingUrl === undefined) {
                patchData.showLandingUrl = hasAny;
            }
        }
        if (patchData.showLandingUrl !== undefined) {
            patchData.showLandingUrl = patchData.showLandingUrl === true || patchData.showLandingUrl === 'true';
        }

        // 상위 파트너가 있고 sonoAuthCode가 비어있는 경우 상위 파트너의 코드 자동 상속
        const targetParentId = patchData.parentPartnerId !== undefined ? patchData.parentPartnerId : partner.parentPartnerId;
        if ((patchData.sonoAuthCode === undefined || patchData.sonoAuthCode === '') && targetParentId) {
            const pId = targetParentId.trim();
            const parent = await ctx.db
                .query("partners")
                .withIndex("by_partnerId", (q) => q.eq("partnerId", pId))
                .unique() || await ctx.db
                .query("partners")
                .withIndex("by_loginId", (q) => q.eq("loginId", pId))
                .unique();
            if (parent?.sonoAuthCode) {
                patchData.sonoAuthCode = parent.sonoAuthCode.trim();
            }
        }

        await ctx.db.patch(partner._id, patchData);

        // 상위 파트너에 인증코드를 입력/수정한 경우 -> 하위 파트너들의 인증코드도 자동으로 일괄 전파
        if (patchData.sonoAuthCode !== undefined && patchData.sonoAuthCode.trim() !== '') {
            const newCode = patchData.sonoAuthCode.trim();
            const allPartners = await ctx.db.query("partners").collect();

            // 재귀적으로 모든 하위 파트너 업데이트
            const updateDescendants = async (parentKeys: string[]) => {
                const directChildren = allPartners.filter(p => 
                    p.parentPartnerId && parentKeys.includes(p.parentPartnerId.trim())
                );
                for (const child of directChildren) {
                    await ctx.db.patch(child._id, { sonoAuthCode: newCode });
                    const childKeys = [child.partnerId, child.loginId, child.customUrl, child.companyName].filter(Boolean) as string[];
                    await updateDescendants(childKeys);
                }
            };

            const myKeys = [partner.partnerId, partner.loginId, partner.customUrl, partner.companyName].filter(Boolean) as string[];
            await updateDescendants(myKeys);
        }

        return true;
    }
});

export const deletePartner = mutation({
    args: { partnerId: v.string() },
    handler: async (ctx, args) => {
        let partner = await ctx.db
            .query("partners")
            .withIndex("by_partnerId", (q) => q.eq("partnerId", args.partnerId))
            .unique();
        if (!partner) {
            partner = await ctx.db
                .query("partners")
                .withIndex("by_loginId", (q) => q.eq("loginId", args.partnerId))
                .unique();
        }
        if (!partner) {
            partner = await ctx.db
                .query("partners")
                .withIndex("by_customUrl", (q) => q.eq("customUrl", args.partnerId))
                .unique();
        }
        if (!partner) return false;
        await ctx.db.delete(partner._id);
        return true;
    }
});

async function findPartnerByAnyKey(ctx: any, key: string) {
    if (!key) return null;
    let partner = await ctx.db
        .query("partners")
        .withIndex("by_partnerId", (q: any) => q.eq("partnerId", key))
        .unique();
    if (!partner) {
        partner = await ctx.db
            .query("partners")
            .withIndex("by_loginId", (q: any) => q.eq("loginId", key))
            .unique();
    }
    if (!partner) {
        partner = await ctx.db
            .query("partners")
            .withIndex("by_customUrl", (q: any) => q.eq("customUrl", key))
            .unique();
    }
    return partner;
}

export const getPartnerAutoSmsSettings = query({
    args: { partnerId: v.string() },
    handler: async (ctx, args) => {
        const partner = await findPartnerByAnyKey(ctx, args.partnerId);
        if (!partner) return { products: {}, partnerPhone: "" };
        return {
            ...(partner.autoSmsSettings || { products: {} }),
            partnerPhone: (partner.inquiryPhone || partner.managerPhone || "").trim(),
        };
    },
});

export const savePartnerAutoSmsSettings = mutation({
    args: {
        partnerId: v.string(),
        autoSmsSettings: v.object({
            products: v.optional(v.any()),
        }),
    },
    handler: async (ctx, args) => {
        const partner = await findPartnerByAnyKey(ctx, args.partnerId);
        if (!partner) {
            throw new Error("파트너 정보를 찾을 수 없습니다.");
        }
        await ctx.db.patch(partner._id, {
            autoSmsSettings: args.autoSmsSettings,
        });
        return { success: true };
    },
});
