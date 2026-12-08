import { query, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { nowKST } from "./utils";

export const getPendingPartnerRequests = query({
    handler: async (ctx) => {
        return await ctx.db
            .query("partnerRequests")
            .withIndex("by_status", (q) => q.eq("status", "pending"))
            .collect();
    },
});

export const createPartnerRequest = mutation({
    args: {
        companyName: v.string(),
        businessNumber: v.string(),
        ceoName: v.string(),
        companyAddress: v.optional(v.string()),
        companyPhone: v.optional(v.string()),
        managerName: v.string(),
        managerDepartment: v.optional(v.string()),
        managerPhone: v.string(),
        managerEmail: v.string(),
        // New Fields
        loginId: v.optional(v.string()),
        loginPassword: v.optional(v.string()),
        customUrl: v.optional(v.string()),

        shopType: v.string(),
        shopUrl: v.optional(v.string()),
        monthlyVisitors: v.optional(v.string()),
        memberCount: v.optional(v.string()),
        mainProducts: v.optional(v.string()),
        expectedMonthlySales: v.optional(v.string()),
        pointRate: v.optional(v.string()),
        additionalRequest: v.optional(v.string()),
        parentPartnerId: v.optional(v.string()),
        parentPartnerName: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const requestId = `PR-${Date.now()}`;
        const createdAt = nowKST();

        await ctx.db.insert("partnerRequests", {
            ...args,
            requestId,
            status: "pending",
            createdAt,
        });

        // 텔레그램 알림 전송
        const message = `🌟 <b>신규 파트너 신청</b>\n\n` +
            `🏢 업체명: ${args.companyName}\n` +
            `👤 대표자: ${args.ceoName}\n` +
            `📞 담당자: ${args.managerName} (${args.managerPhone})\n` +
            `📧 이메일: ${args.managerEmail}\n` +
            `🏪 업종: ${args.shopType}\n` +
            `📋 신청번호: ${requestId}\n` +
            `🕐 시간: ${createdAt}`;
        await ctx.scheduler.runAfter(0, internal.telegram.sendTelegramNotification, { message });

        return requestId;
    },
});

export const approvePartnerRequest = mutation({
    args: {
        requestId: v.string(),
        approvedBy: v.string(),
        companyName: v.string(),
        businessNumber: v.string(),
        ceoName: v.string(),
        managerName: v.string(),
        managerPhone: v.string(),
        managerEmail: v.string(),
        shopUrl: v.optional(v.string()),
        shopType: v.string(),
        memberCount: v.optional(v.string()),
        customUrl: v.string(),
        logoUrl: v.optional(v.string()),
        logoText: v.optional(v.string()),
        landingTitle: v.optional(v.string()),
        pointInfo: v.string(),
        loginId: v.string(),
        loginPassword: v.string(),
        status: v.string(),
        parentPartnerId: v.optional(v.string()),
        parentPartnerName: v.optional(v.string()),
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
    },
    handler: async (ctx, args) => {
        const request = await ctx.db
            .query("partnerRequests")
            .withIndex("by_requestId", (q) => q.eq("requestId", args.requestId))
            .unique();

        if (!request) throw new Error("Request not found");

        // 1. 요청 상태 업데이트
        await ctx.db.patch(request._id, {
            status: "approved",
            reviewedBy: args.approvedBy,
            reviewedAt: nowKST(),
        });

        // 2. 파트너 생성
        const partnerId = `P-${Date.now()}`;
        await ctx.db.insert("partners", {
            partnerId,
            companyName: args.companyName,
            businessNumber: args.businessNumber,
            ceoName: args.ceoName,
            managerName: args.managerName,
            managerPhone: args.managerPhone,
            managerEmail: args.managerEmail,
            shopUrl: args.shopUrl || "",
            shopType: args.shopType,
            memberCount: args.memberCount || "0",
            customUrl: args.customUrl,
            logoUrl: args.logoUrl,
            logoText: args.logoText,
            landingTitle: args.landingTitle,
            pointInfo: args.pointInfo,
            brandColor: "#1e3a5f",
            loginId: args.loginId,
            loginPassword: args.loginPassword,
            status: args.status,
            parentPartnerId: args.parentPartnerId,
            parentPartnerName: args.parentPartnerName,
            showLandingUrl: args.showLandingUrl,
            landingVisibility: args.landingVisibility,
            createdAt: nowKST(),
            approvedAt: nowKST(),
            approvedBy: args.approvedBy,
        });

        return { partnerId };
    },
});

export const rejectPartnerRequest = mutation({
    args: {
        requestId: v.string(),
        rejectedBy: v.string(),
    },
    handler: async (ctx, args) => {
        const request = await ctx.db
            .query("partnerRequests")
            .withIndex("by_requestId", (q) => q.eq("requestId", args.requestId))
            .unique();

        if (!request) return false;

        await ctx.db.patch(request._id, {
            status: "rejected",
            reviewedBy: args.rejectedBy,
            reviewedAt: nowKST(),
        });

        return true;
    },
});

export const holdPartnerRequest = mutation({
    args: {
        requestId: v.string(),
        heldBy: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const request = await ctx.db
            .query("partnerRequests")
            .withIndex("by_requestId", (q) => q.eq("requestId", args.requestId))
            .unique();

        if (!request) return false;

        await ctx.db.patch(request._id, {
            status: "hold",
            reviewedBy: args.heldBy || "admin",
            reviewedAt: nowKST(),
        });

        return true;
    },
});

export const unholdPartnerRequest = mutation({
    args: {
        requestId: v.string(),
    },
    handler: async (ctx, args) => {
        const request = await ctx.db
            .query("partnerRequests")
            .withIndex("by_requestId", (q) => q.eq("requestId", args.requestId))
            .unique();

        if (!request) return false;

        await ctx.db.patch(request._id, {
            status: "pending",
            reviewedAt: nowKST(),
        });

        return true;
    },
});

export const getAllPartnerRequests = query({
    handler: async (ctx) => {
        return await ctx.db
            .query("partnerRequests")
            .order("desc")
            .collect();
    },
});

export const deletePartnerRequest = mutation({
    args: {
        requestId: v.string(),
    },
    handler: async (ctx, args) => {
        const request = await ctx.db
            .query("partnerRequests")
            .withIndex("by_requestId", (q) => q.eq("requestId", args.requestId))
            .unique();

        if (!request) return false;

        await ctx.db.delete(request._id);
        return true;
    },
});



