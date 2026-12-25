import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { nowKST } from "./utils";

const PRODUCT = "maeum5";
const DEFAULT_MODEL = "gpt-4o-mini";
const DEFAULT_BUDGET = 2_000_000;

function todayKST(): string {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
}

function monthKST(): string {
    return todayKST().slice(0, 7);
}

// ============================================
// 승인 상품 버전 (maeum5)
// ============================================
export const getActiveProductVersion = query({
    args: { product: v.optional(v.string()) },
    handler: async (ctx, args) => {
        const product = args.product || PRODUCT;
        const rows = await ctx.db
            .query("maeumChatProductVersions")
            .withIndex("by_product", (q) => q.eq("product", product))
            .collect();
        const active = rows.find((r) => r.isActive && r.approvalStatus === "approved");
        if (active) return active;
        return {
            product,
            version: "2026.10",
            monthly: 54000,
            months: 96,
            benefitStart: 25,
            benefitEnd: 84,
            total: 5184000,
            sourceVersion: "마음든든_전자계약서.pdf VER. 2026.10",
            approvalStatus: "approved",
            approvedBy: "system_seed",
            validFrom: "2026-10-01T00:00:00.000Z",
            isActive: true,
            updatedAt: nowKST(),
        };
    },
});

// ============================================
// 지식베이스 조회 / CRUD / 승인 / 일괄 등록
// ============================================
export const listKnowledge = query({
    args: {
        product: v.optional(v.string()),
        includeArchived: v.optional(v.boolean()),
    },
    handler: async (ctx, args) => {
        const product = args.product || PRODUCT;
        const all = await ctx.db
            .query("maeumChatKnowledge")
            .withIndex("by_product", (q) => q.eq("product", product))
            .collect();
        const filtered = args.includeArchived
            ? all
            : all.filter((r) => r.status !== "archived");
        return filtered.sort((a, b) => b.priority - a.priority || b.version - a.version);
    },
});

export const getPublishedKnowledge = query({
    args: { product: v.optional(v.string()) },
    handler: async (ctx, args) => {
        const product = args.product || PRODUCT;
        const all = await ctx.db
            .query("maeumChatKnowledge")
            .withIndex("by_product_status", (q) =>
                q.eq("product", product).eq("status", "approved")
            )
            .collect();
        const nowMs = Date.now();
        return all
            .filter((r) => {
                if (!r.active) return false;
                if (!r.approvedBy || !r.approvedAt) return false;
                if (Date.parse(r.approvedAt) > nowMs) return false;
                if (r.effectiveFrom && Date.parse(r.effectiveFrom) > nowMs) return false;
                if (r.effectiveUntil && Date.parse(r.effectiveUntil) <= nowMs) return false;
                return true;
            })
            .sort((a, b) => b.priority - a.priority);
    },
});

export const upsertKnowledgeDraft = mutation({
    args: {
        logicalId: v.string(),
        category: v.string(),
        title: v.string(),
        keywords: v.string(),
        answer: v.string(),
        source: v.string(),
        priority: v.number(),
        active: v.optional(v.boolean()),
        expectedVersion: v.optional(v.number()),
        authoredBy: v.string(),
        fromSlack: v.optional(v.boolean()),
        reviewId: v.optional(v.id("maeumChatReviews")),
    },
    handler: async (ctx, args) => {
        const nowIso = new Date().toISOString();
        const existingRows = await ctx.db
            .query("maeumChatKnowledge")
            .withIndex("by_product_logicalId", (q) =>
                q.eq("product", PRODUCT).eq("logicalId", args.logicalId)
            )
            .collect();

        const current = existingRows
            .filter((r) => r.status !== "archived")
            .sort((a, b) => b.version - a.version)[0];

        const currentVersion = current?.version ?? 0;
        if (args.expectedVersion !== undefined && args.expectedVersion !== currentVersion) {
            throw new Error("conflict");
        }

        const nextVersion = currentVersion + 1;
        const shouldActivate = Boolean(args.active);

        if (shouldActivate && current) {
            await ctx.db.patch(current._id, {
                status: "archived",
                active: false,
                effectiveUntil: nowIso,
                updatedAt: nowIso,
            });
        }

        const newId = await ctx.db.insert("maeumChatKnowledge", {
            product: PRODUCT,
            logicalId: args.logicalId,
            version: nextVersion,
            category: args.category.trim(),
            title: args.title.trim(),
            keywords: args.keywords.trim(),
            answer: args.answer.trim(),
            source: args.source.trim(),
            priority: Math.max(1, Math.min(100, Math.round(args.priority))),
            status: shouldActivate ? "approved" : "draft",
            active: shouldActivate,
            fromSlack: Boolean(args.fromSlack || current?.fromSlack),
            authoredBy: args.authoredBy,
            approvedBy: shouldActivate ? args.authoredBy : undefined,
            approvedAt: shouldActivate ? nowIso : undefined,
            effectiveFrom: shouldActivate ? nowIso : undefined,
            createdAt: nowIso,
            updatedAt: nowIso,
        });

        if (args.reviewId) {
            const rev = await ctx.db.get(args.reviewId);
            if (!rev || rev.state !== "pending") {
                throw new Error("review_already_processed");
            }
            await ctx.db.patch(args.reviewId, {
                state: "approved",
                reviewerId: args.authoredBy,
                reviewedAt: nowIso,
                knowledgeLogicalId: args.logicalId,
            });
        }

        await ctx.db.insert("maeumChatAudit", {
            product: PRODUCT,
            adminId: args.authoredBy,
            operation: args.reviewId ? "review_approve" : current ? "update" : "create",
            entityId: args.logicalId,
            oldVersion: currentVersion,
            newVersion: nextVersion,
            reasonCode: shouldActivate ? "published" : "draft_saved",
            createdAt: nowIso,
        });

        return { id: newId, logicalId: args.logicalId, version: nextVersion, active: shouldActivate };
    },
});

export const toggleKnowledgeActive = mutation({
    args: {
        logicalId: v.string(),
        active: v.boolean(),
        expectedVersion: v.optional(v.number()),
        adminId: v.string(),
    },
    handler: async (ctx, args) => {
        const nowIso = new Date().toISOString();
        const rows = await ctx.db
            .query("maeumChatKnowledge")
            .withIndex("by_product_logicalId", (q) =>
                q.eq("product", PRODUCT).eq("logicalId", args.logicalId)
            )
            .collect();
        const current = rows
            .filter((r) => r.status !== "archived")
            .sort((a, b) => b.version - a.version)[0];
        if (!current) throw new Error("not_found");
        if (args.expectedVersion !== undefined && current.version !== args.expectedVersion) {
            throw new Error("conflict");
        }

        const nextVersion = current.version + 1;
        await ctx.db.patch(current._id, {
            active: args.active,
            status: args.active ? "approved" : "draft",
            approvedBy: args.active ? (current.approvedBy || args.adminId) : current.approvedBy,
            approvedAt: args.active ? (current.approvedAt || nowIso) : current.approvedAt,
            effectiveFrom: args.active ? (current.effectiveFrom || nowIso) : current.effectiveFrom,
            effectiveUntil: args.active ? undefined : nowIso,
            version: nextVersion,
            updatedAt: nowIso,
        });

        await ctx.db.insert("maeumChatAudit", {
            product: PRODUCT,
            adminId: args.adminId,
            operation: args.active ? "publish" : "toggle",
            entityId: args.logicalId,
            oldVersion: current.version,
            newVersion: nextVersion,
            reasonCode: args.active ? "activated" : "deactivated",
            createdAt: nowIso,
        });

        return { logicalId: args.logicalId, active: args.active, version: nextVersion };
    },
});

export const activateAllKnowledge = mutation({
    args: { adminId: v.string() },
    handler: async (ctx, args) => {
        const nowIso = new Date().toISOString();
        const rows = await ctx.db
            .query("maeumChatKnowledge")
            .withIndex("by_product", (q) => q.eq("product", PRODUCT))
            .collect();

        let count = 0;
        for (const r of rows) {
            if (r.status === "archived" || r.active) continue;
            await ctx.db.patch(r._id, {
                active: true,
                status: "approved",
                approvedBy: args.adminId,
                approvedAt: nowIso,
                effectiveFrom: nowIso,
                effectiveUntil: undefined,
                version: r.version + 1,
                updatedAt: nowIso,
            });
            count++;
        }

        await ctx.db.insert("maeumChatAudit", {
            product: PRODUCT,
            adminId: args.adminId,
            operation: "publish",
            entityId: "bulk_all",
            newVersion: count,
            reasonCode: "activate_all",
            createdAt: nowIso,
        });

        return { activated: count };
    },
});

export const archiveKnowledge = mutation({
    args: {
        logicalId: v.string(),
        adminId: v.string(),
        reasonCode: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const nowIso = new Date().toISOString();
        const rows = await ctx.db
            .query("maeumChatKnowledge")
            .withIndex("by_product_logicalId", (q) =>
                q.eq("product", PRODUCT).eq("logicalId", args.logicalId)
            )
            .collect();
        const current = rows
            .filter((r) => r.status !== "archived")
            .sort((a, b) => b.version - a.version)[0];
        if (!current) throw new Error("not_found");

        await ctx.db.patch(current._id, {
            status: "archived",
            active: false,
            effectiveUntil: nowIso,
            updatedAt: nowIso,
        });

        await ctx.db.insert("maeumChatAudit", {
            product: PRODUCT,
            adminId: args.adminId,
            operation: "archive",
            entityId: args.logicalId,
            oldVersion: current.version,
            reasonCode: args.reasonCode || "admin_archive",
            createdAt: nowIso,
        });

        return { logicalId: args.logicalId, archived: true };
    },
});

export const bulkImportDrafts = mutation({
    args: {
        rows: v.array(
            v.object({
                id: v.string(),
                category: v.string(),
                title: v.string(),
                keywords: v.string(),
                answer: v.string(),
                source: v.string(),
                priority: v.number(),
            })
        ),
        adminId: v.string(),
    },
    handler: async (ctx, args) => {
        const nowIso = new Date().toISOString();
        const existing = await ctx.db
            .query("maeumChatKnowledge")
            .withIndex("by_product", (q) => q.eq("product", PRODUCT))
            .collect();

        const live = existing.filter((r) => r.status !== "archived");
        const byId = new Map<string, typeof live[number]>();
        const byTitle = new Map<string, typeof live[number]>();
        const norm = (s: string) =>
            s.normalize("NFKC").toLowerCase().replace(/[\s.,?!·…~。]/g, "");

        for (const r of live) {
            byId.set(r.logicalId, r);
            byTitle.set(norm(r.title), r);
        }

        let inserted = 0;
        let duplicates = 0;
        let conflicts = 0;

        for (const row of args.rows) {
            const old = byId.get(row.id) || byTitle.get(norm(row.title));
            if (old) {
                if (norm(old.title) === norm(row.title) && old.answer.trim() === row.answer.trim()) {
                    duplicates++;
                } else {
                    conflicts++;
                }
                continue;
            }
            const docId = await ctx.db.insert("maeumChatKnowledge", {
                product: PRODUCT,
                logicalId: row.id,
                version: 1,
                category: row.category.trim(),
                title: row.title.trim(),
                keywords: row.keywords.trim(),
                answer: row.answer.trim(),
                source: row.source.trim(),
                priority: Math.max(1, Math.min(100, Math.round(row.priority))),
                status: "draft",
                active: false, // 항상 검수 대기(비활성) 상태로 등록
                authoredBy: args.adminId,
                createdAt: nowIso,
                updatedAt: nowIso,
            });
            const insertedDoc = await ctx.db.get(docId);
            if (insertedDoc) {
                byId.set(insertedDoc.logicalId, insertedDoc);
                byTitle.set(norm(insertedDoc.title), insertedDoc);
            }
            inserted++;
        }

        await ctx.db.insert("maeumChatAudit", {
            product: PRODUCT,
            adminId: args.adminId,
            operation: "import",
            entityId: "faq_batch",
            newVersion: inserted,
            reasonCode: `dup:${duplicates},conf:${conflicts}`,
            createdAt: nowIso,
        });

        return { inserted, duplicates, conflicts, total: args.rows.length };
    },
});

// ============================================
// 슬랙/전사 검수함
// ============================================
export const listReviews = query({
    args: { state: v.optional(v.string()) },
    handler: async (ctx, args) => {
        if (args.state && args.state !== "all") {
            return await ctx.db
                .query("maeumChatReviews")
                .withIndex("by_product_state", (q) =>
                    q.eq("product", PRODUCT).eq("state", args.state!)
                )
                .collect();
        }
        const pending = await ctx.db
            .query("maeumChatReviews")
            .withIndex("by_product_state", (q) => q.eq("product", PRODUCT).eq("state", "pending"))
            .collect();
        const approved = await ctx.db
            .query("maeumChatReviews")
            .withIndex("by_product_state", (q) => q.eq("product", PRODUCT).eq("state", "approved"))
            .collect();
        const rejected = await ctx.db
            .query("maeumChatReviews")
            .withIndex("by_product_state", (q) => q.eq("product", PRODUCT).eq("state", "rejected"))
            .collect();
        return [...pending, ...approved, ...rejected].sort((a, b) => {
            if (a.state !== b.state) {
                const order: Record<string, number> = { pending: 0, approved: 1, rejected: 2 };
                return (order[a.state] ?? 9) - (order[b.state] ?? 9);
            }
            const aUnanswered = a.sourceType === "customer" && a.responseMode === "handoff" ? 0 : 1;
            const bUnanswered = b.sourceType === "customer" && b.responseMode === "handoff" ? 0 : 1;
            if (a.state === "pending" && aUnanswered !== bUnanswered) {
                return aUnanswered - bUnanswered;
            }
            return (b.lastAskedAt || b.createdAt).localeCompare(a.lastAskedAt || a.createdAt);
        });
    },
});

export const recordCustomerQuestion = mutation({
    args: {
        dedupeId: v.string(),
        maskedQuestion: v.string(),
        maskedAnswer: v.string(),
        category: v.string(),
        keywords: v.string(),
        responseMode: v.string(),
        reasonCode: v.optional(v.string()),
        sourceLabel: v.string(),
        priority: v.number(),
    },
    handler: async (ctx, args) => {
        const nowIso = new Date().toISOString();
        const existing = await ctx.db
            .query("maeumChatReviews")
            .withIndex("by_source_dedupe", (q) =>
                q.eq("sourceType", "customer").eq("dedupeId", args.dedupeId)
            )
            .first();

        if (existing) {
            await ctx.db.patch(existing._id, {
                askCount: (existing.askCount || 1) + 1,
                lastAskedAt: nowIso,
                responseMode: args.responseMode,
                reasonCode: args.reasonCode,
                sourceLabel: args.sourceLabel,
                maskedAnswer: args.maskedAnswer || existing.maskedAnswer,
            });
            return { updated: true, askCount: (existing.askCount || 1) + 1 };
        }

        await ctx.db.insert("maeumChatReviews", {
            product: PRODUCT,
            sourceType: "customer",
            dedupeId: args.dedupeId,
            sourceLabel: args.sourceLabel,
            maskedQuestion: args.maskedQuestion,
            maskedAnswer: args.maskedAnswer,
            category: args.category,
            keywords: args.keywords,
            priority: Math.max(1, Math.min(100, Math.round(args.priority))),
            state: "pending",
            responseMode: args.responseMode,
            reasonCode: args.reasonCode,
            askCount: 1,
            lastAskedAt: nowIso,
            createdAt: nowIso,
        });
        return { updated: false, askCount: 1 };
    },
});

export const enqueueReviews = mutation({
    args: {
        items: v.array(
            v.object({
                sourceType: v.string(),
                dedupeId: v.string(),
                sourceLabel: v.string(),
                maskedQuestion: v.string(),
                maskedAnswer: v.string(),
                category: v.string(),
                keywords: v.string(),
                priority: v.number(),
            })
        ),
    },
    handler: async (ctx, args) => {
        const nowIso = new Date().toISOString();
        let added = 0;
        let skipped = 0;
        for (const item of args.items) {
            const exists = await ctx.db
                .query("maeumChatReviews")
                .withIndex("by_source_dedupe", (q) =>
                    q.eq("sourceType", item.sourceType).eq("dedupeId", item.dedupeId)
                )
                .first();
            if (exists) {
                skipped++;
                continue;
            }
            await ctx.db.insert("maeumChatReviews", {
                product: PRODUCT,
                ...item,
                state: "pending",
                createdAt: nowIso,
            });
            added++;
        }
        return { added, skipped };
    },
});

export const rejectReview = mutation({
    args: {
        reviewId: v.id("maeumChatReviews"),
        adminId: v.string(),
        reasonCode: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const rev = await ctx.db.get(args.reviewId);
        if (!rev) throw new Error("not_found");
        if (rev.state !== "pending") throw new Error("review_already_processed");
        const nowIso = new Date().toISOString();
        await ctx.db.patch(args.reviewId, {
            state: "rejected",
            reviewerId: args.adminId,
            reasonCode: args.reasonCode || "rejected_by_admin",
            reviewedAt: nowIso,
        });
        await ctx.db.insert("maeumChatAudit", {
            product: PRODUCT,
            adminId: args.adminId,
            operation: "review_reject",
            entityId: rev.dedupeId,
            reasonCode: args.reasonCode || "rejected",
            createdAt: nowIso,
        });
        return { ok: true };
    },
});

// ============================================
// 익명 답변 피드백 & 가입 의향 신호
// ============================================
export const recordFeedback = mutation({
    args: {
        eventKey: v.string(),
        intent: v.string(),
        mode: v.string(),
        campaignCode: v.optional(v.string()),
        rating: v.number(),
        reasonTag: v.optional(v.string()),
        knowledgeId: v.optional(v.string()),
        knowledgeVersion: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        if (args.rating !== 1 && args.rating !== -1) {
            throw new Error("invalid_rating");
        }
        const dup = await ctx.db
            .query("maeumChatFeedback")
            .withIndex("by_eventKey", (q) => q.eq("eventKey", args.eventKey))
            .first();
        if (dup) return { duplicate: true };
        await ctx.db.insert("maeumChatFeedback", {
            product: PRODUCT,
            eventKey: args.eventKey,
            dayKST: todayKST(),
            intent: args.intent,
            mode: args.mode,
            campaignCode: args.campaignCode,
            rating: args.rating,
            reasonTag: args.reasonTag,
            knowledgeId: args.knowledgeId,
            knowledgeVersion: args.knowledgeVersion,
            createdAt: new Date().toISOString(),
        });
        return { duplicate: false };
    },
});

export const recordSignal = mutation({
    args: {
        eventKey: v.string(),
        stage: v.string(),
        person: v.optional(v.string()),
        callWindow: v.optional(v.string()),
        exampleRound: v.optional(v.number()),
        convertedToLead: v.boolean(),
        applicationNo: v.optional(v.string()),
        campaignCode: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const dup = await ctx.db
            .query("maeumChatSignals")
            .withIndex("by_eventKey", (q) => q.eq("eventKey", args.eventKey))
            .first();
        if (dup) return { duplicate: true };
        await ctx.db.insert("maeumChatSignals", {
            product: PRODUCT,
            eventKey: args.eventKey,
            dayKST: todayKST(),
            stage: args.stage,
            person: args.person,
            callWindow: args.callWindow,
            exampleRound: args.exampleRound,
            convertedToLead: args.convertedToLead,
            applicationNo: args.applicationNo,
            campaignCode: args.campaignCode,
            createdAt: new Date().toISOString(),
        });
        return { duplicate: false };
    },
});

// ============================================
// AI 설정 & 사용량 집계
// ============================================
export const getSettings = query({
    args: {},
    handler: async (ctx) => {
        const doc = await ctx.db
            .query("maeumChatSettings")
            .withIndex("by_product", (q) => q.eq("product", PRODUCT))
            .first();
        if (doc) return doc;
        return {
            product: PRODUCT,
            aiEnabled: true,
            model: DEFAULT_MODEL,
            budget: DEFAULT_BUDGET,
            alertThreshold: 80,
            hardLimit: true,
            lastTestedAt: "",
            lastTestStatus: "",
            updatedAt: "",
            updatedBy: "",
        };
    },
});

export const saveSettings = mutation({
    args: {
        aiEnabled: v.boolean(),
        model: v.string(),
        budget: v.number(),
        alertThreshold: v.optional(v.number()),
        hardLimit: v.optional(v.boolean()),
        lastTestedAt: v.optional(v.string()),
        lastTestStatus: v.optional(v.string()),
        adminId: v.string(),
    },
    handler: async (ctx, args) => {
        const nowIso = new Date().toISOString();
        const existing = await ctx.db
            .query("maeumChatSettings")
            .withIndex("by_product", (q) => q.eq("product", PRODUCT))
            .first();
        const payload = {
            product: PRODUCT,
            aiEnabled: args.aiEnabled,
            model: args.model,
            budget: Math.max(1000, Math.min(100_000_000, Math.round(args.budget))),
            alertThreshold: Math.max(10, Math.min(100, Math.round(args.alertThreshold ?? 80))),
            hardLimit: args.hardLimit ?? true,
            lastTestedAt: args.lastTestedAt ?? existing?.lastTestedAt,
            lastTestStatus: args.lastTestStatus ?? existing?.lastTestStatus,
            updatedAt: nowIso,
            updatedBy: args.adminId,
        };
        if (existing) {
            await ctx.db.patch(existing._id, payload);
        } else {
            await ctx.db.insert("maeumChatSettings", payload);
        }
        await ctx.db.insert("maeumChatAudit", {
            product: PRODUCT,
            adminId: args.adminId,
            operation: "settings",
            entityId: PRODUCT,
            reasonCode: `${payload.model}:${payload.aiEnabled ? "on" : "off"}`,
            createdAt: nowIso,
        });
        return payload;
    },
});

export const recordUsage = mutation({
    args: {
        feature: v.string(), // 'chat' | 'organize' | 'test'
        model: v.string(),
        responseMode: v.string(),
        inputTokens: v.number(),
        outputTokens: v.number(),
        failureCode: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const day = todayKST();
        const month = day.slice(0, 7);
        const rows = await ctx.db
            .query("maeumChatUsageDaily")
            .withIndex("by_product_day", (q) => q.eq("product", PRODUCT).eq("dayKST", day))
            .collect();
        const match = rows.find(
            (r) =>
                r.feature === args.feature &&
                r.model === args.model &&
                r.responseMode === args.responseMode &&
                (r.failureCode || "") === (args.failureCode || "")
        );
        const nowIso = new Date().toISOString();
        if (match) {
            await ctx.db.patch(match._id, {
                inputTokens: match.inputTokens + Math.max(0, args.inputTokens),
                outputTokens: match.outputTokens + Math.max(0, args.outputTokens),
                requestCount: match.requestCount + 1,
                updatedAt: nowIso,
            });
        } else {
            await ctx.db.insert("maeumChatUsageDaily", {
                product: PRODUCT,
                dayKST: day,
                monthKST: month,
                feature: args.feature,
                model: args.model,
                responseMode: args.responseMode,
                inputTokens: Math.max(0, args.inputTokens),
                outputTokens: Math.max(0, args.outputTokens),
                requestCount: 1,
                failureCode: args.failureCode,
                updatedAt: nowIso,
            });
        }
        return { ok: true };
    },
});

export const getMonthlyUsageTotal = query({
    args: {},
    handler: async (ctx) => {
        const month = monthKST();
        const rows = await ctx.db
            .query("maeumChatUsageDaily")
            .withIndex("by_product_month", (q) => q.eq("product", PRODUCT).eq("monthKST", month))
            .collect();
        let inputTokens = 0;
        let outputTokens = 0;
        for (const r of rows) {
            inputTokens += r.inputTokens;
            outputTokens += r.outputTokens;
        }
        return { monthKST: month, inputTokens, outputTokens, totalTokens: inputTokens + outputTokens };
    },
});

export const getMetrics = query({
    args: {},
    handler: async (ctx) => {
        const month = monthKST();
        const knowledge = await ctx.db
            .query("maeumChatKnowledge")
            .withIndex("by_product", (q) => q.eq("product", PRODUCT))
            .collect();
        const liveKnowledge = knowledge.filter((k) => k.status !== "archived");

        const pendingReviews = await ctx.db
            .query("maeumChatReviews")
            .withIndex("by_product_state", (q) => q.eq("product", PRODUCT).eq("state", "pending"))
            .collect();

        const feedbackRows = await ctx.db
            .query("maeumChatFeedback")
            .withIndex("by_product_day", (q) => q.eq("product", PRODUCT))
            .collect();

        const signalRows = await ctx.db
            .query("maeumChatSignals")
            .withIndex("by_product_day", (q) => q.eq("product", PRODUCT))
            .collect();

        const usageRows = await ctx.db
            .query("maeumChatUsageDaily")
            .withIndex("by_product_month", (q) => q.eq("product", PRODUCT).eq("monthKST", month))
            .collect();

        // 피드백 그룹 집계
        const ratingMap = new Map<string, { intent: string; mode: string; positive: number; negative: number }>();
        const reasonCounts = {
            hard: 0,
            mismatch: 0,
            lack: 0,
        };
        const reasonKeyMap: Record<string, keyof typeof reasonCounts> = {
            "설명이 어려워요": "hard",
            "질문과 달라요": "mismatch",
            "내용이 부족해요": "lack",
        };
        let positiveTotal = 0;
        for (const f of feedbackRows) {
            const key = `${f.intent}||${f.mode}`;
            const cur = ratingMap.get(key) || { intent: f.intent, mode: f.mode, positive: 0, negative: 0 };
            if (f.rating === 1) {
                cur.positive++;
                positiveTotal++;
            } else {
                cur.negative++;
                const mapped = f.reasonTag ? reasonKeyMap[f.reasonTag] : undefined;
                if (mapped) {
                    reasonCounts[mapped]++;
                }
            }
            ratingMap.set(key, cur);
        }

        // 의향 & 상담 전환 집계
        const signalCounts: Record<string, { total: number; converted: number }> = {
            explore: { total: 0, converted: 0 },
            compare: { total: 0, converted: 0 },
            call: { total: 0, converted: 0 },
            join: { total: 0, converted: 0 },
        };
        for (const s of signalRows) {
            if (!signalCounts[s.stage]) {
                signalCounts[s.stage] = { total: 0, converted: 0 };
            }
            signalCounts[s.stage].total++;
            if (s.convertedToLead) signalCounts[s.stage].converted++;
        }

        // 사용량 집계
        let inputTokens = 0;
        let outputTokens = 0;
        const byFeature: Record<string, number> = { chat: 0, organize: 0, test: 0 };
        const byOutcome: Record<string, number> = { success: 0, error: 0, fallback: 0 };
        const byDay = new Map<string, number>();

        for (const u of usageRows) {
            const sum = u.inputTokens + u.outputTokens;
            inputTokens += u.inputTokens;
            outputTokens += u.outputTokens;
            byFeature[u.feature] = (byFeature[u.feature] || 0) + sum;
            if (u.failureCode) byOutcome.error += u.requestCount;
            else if (u.responseMode === "openai_selected" || u.responseMode === "organize_ok") byOutcome.success += u.requestCount;
            else byOutcome.fallback += u.requestCount;
            byDay.set(u.dayKST, (byDay.get(u.dayKST) || 0) + sum);
        }

        // 최근 14일 일별 배열
        const last14: { day: string; tokens: number }[] = [];
        const base = new Date(`${todayKST()}T00:00:00+09:00`);
        for (let i = 13; i >= 0; i--) {
            const d = new Date(base.getTime() - i * 86400_000);
            const key = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(d);
            last14.push({ day: key, tokens: byDay.get(key) || 0 });
        }

        const recentAudits = await ctx.db
            .query("maeumChatAudit")
            .withIndex("by_product", (q) => q.eq("product", PRODUCT))
            .collect();

        return {
            summary: {
                activeCount: liveKnowledge.filter((k) => k.active).length,
                totalCount: liveKnowledge.length,
                draftCount: liveKnowledge.filter((k) => !k.active).length,
                slackApprovedCount: liveKnowledge.filter((k) => k.fromSlack && k.active).length,
                satisfactionPercent: feedbackRows.length
                    ? Math.round((positiveTotal / feedbackRows.length) * 100)
                    : null,
                feedbackTotal: feedbackRows.length,
                pendingReviewCount: pendingReviews.length,
                customerPendingCount: pendingReviews.filter((r) => r.sourceType === "customer").length,
                unansweredPendingCount: pendingReviews.filter(
                    (r) => r.sourceType === "customer" && r.responseMode === "handoff"
                ).length,
                leadConvertedTotal: signalRows.filter((s) => s.convertedToLead).length,
            },
            ratings: [...ratingMap.values()].map((r) => ({
                ...r,
                percent: Math.round((r.positive / Math.max(1, r.positive + r.negative)) * 100),
            })),
            reasonCounts,
            signalCounts,
            usage: {
                monthKST: month,
                inputTokens,
                outputTokens,
                totalTokens: inputTokens + outputTokens,
                byFeature,
                byOutcome,
                last14,
            },
            recentAudits: recentAudits
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .slice(0, 20),
        };
    },
});
