import {
    query,
    mutation,
    internalAction,
    internalMutation,
    internalQuery,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { nowKST } from "./utils";

const CONFIG_KEY = "lifejoy_google_sheets_config";
const DEFAULT_SPREADSHEET_ID = "1RbI3ODRrSlYWWex22cgOw_NUfnM9vWba7fUdKeUwtug";
const DEFAULT_RECRUITER = "김지훈";

const sheetRowValidator = v.object({
    sheetName: v.string(),
    sheetKind: v.union(
        v.literal("pre_sep_cancel"),
        v.literal("monthly_general"),
        v.literal("combined")
    ),
    rowIndex: v.number(),
    applicationDate: v.optional(v.string()),
    channelName: v.optional(v.string()),
    recruiterName: v.optional(v.string()),
    customerName: v.string(),
    customerPhone: v.optional(v.string()),
    appliedSlots: v.optional(v.string()),
    joinedSlots: v.optional(v.string()),
    joinDate: v.optional(v.string()),
    regDate: v.optional(v.string()),
    transferDate: v.optional(v.string()),
    paymentMethod: v.optional(v.string()),
    cancelProcessing: v.optional(v.string()),
    withdrawalProcessing: v.optional(v.string()),
    consultResult: v.optional(v.string()),
    callResult: v.optional(v.string()),
    remarks: v.optional(v.string()),
    salesPerson: v.optional(v.string()),
    appliance: v.optional(v.string()),
});

function normText(val?: string | null): string {
    return String(val || "")
        .replace(/[\u200b-\u200f\ufeff\u00a0]/g, "")
        .trim()
        .normalize("NFC");
}

function normName(val?: string | null): string {
    return normText(val).replace(/\s+/g, "");
}

function extractPhoneParts(phone?: string | null): {
    prefix: string;
    last4: string;
    fullDigits: string;
    isMasked: boolean;
} | null {
    const raw = normText(phone);
    if (!raw) return null;
    const isMasked = /[#*]/.test(raw);
    if (isMasked) {
        const m = raw.match(/(0\d{1,2})\D*[#*]+\D*(\d{4})/);
        if (m) {
            return { prefix: m[1], last4: m[2], fullDigits: "", isMasked: true };
        }
        const digits = raw.replace(/[^0-9]/g, "");
        if (digits.length >= 6) {
            const prefix = digits.startsWith("02") ? "02" : digits.slice(0, 3);
            return { prefix, last4: digits.slice(-4), fullDigits: "", isMasked: true };
        }
        return null;
    }
    const digits = raw.replace(/[^0-9]/g, "");
    if (digits.length < 8) return null;
    const prefix = digits.startsWith("02") ? "02" : digits.slice(0, 3);
    return { prefix, last4: digits.slice(-4), fullDigits: digits, isMasked: false };
}

function phonesMatch(phoneA?: string | null, phoneB?: string | null): boolean {
    const a = extractPhoneParts(phoneA);
    const b = extractPhoneParts(phoneB);
    if (!a || !b) return false;
    if (!a.isMasked && !b.isMasked && a.fullDigits && b.fullDigits) {
        return a.fullDigits === b.fullDigits;
    }
    return a.prefix === b.prefix && a.last4 === b.last4;
}

function parseDatePrefix(raw?: string | null): string {
    const s = normText(raw).replace(/\s+/g, "");
    const m = s.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    if (!m) return "";
    return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
}

/**
 * 구글 시트 상담결과/해약/철회 값을 어드민 진행상태 값으로 매핑
 */
function mapSheetStatusToAdmin(
    consultResult?: string | null,
    cancelProcessing?: string | null,
    withdrawalProcessing?: string | null
): string {
    const cancel = normText(cancelProcessing);
    const withdraw = normText(withdrawalProcessing);
    const raw = normText(consultResult);
    const compact = raw.replace(/\s+/g, "");

    if (cancel || compact === "해약") return "해약";
    if (withdraw || compact === "청약철회") return "청약철회";
    if (!raw) return "";

    const STATUS_MAP: Record<string, string> = {
        납입대기: "녹취완료(출금확인중)",
        보류: "보류(SONO)",
        재통화요청: "재콜예정(SONO)",
        부재: "부재(SONO)",
        수신거부: "접수취소",
        가입취소: "접수취소(SONO)",
        가입불가: "불가",
    };

    return STATUS_MAP[compact] || raw;
}

/**
 * 구글 시트 납입방법(CMS/카드)을 어드민 납입방법(계좌이체/신용카드)으로 매핑
 */
function mapSheetPaymentMethod(raw?: string | null): string {
    const val = normText(raw);
    if (!val) return "";
    const upper = val.toUpperCase();
    if (upper === "CMS" || val === "자동이체") return "계좌이체";
    if (val === "카드") return "신용카드";
    return val;
}

/**
 * 구글 시트 가입구좌("2", "2구좌")를 어드민 planType("2구좌") 형식으로 정규화
 */
function mapSheetSlotsToPlanType(raw?: string | null): string {
    const val = normText(raw);
    if (!val) return "";
    const m = val.match(/\d+/);
    if (m) return `${m[0]}구좌`;
    return val;
}

export const getSheetConfig = query({
    args: {},
    handler: async (ctx) => {
        const setting = await ctx.db
            .query("settings")
            .withIndex("by_key", (q) => q.eq("key", CONFIG_KEY))
            .unique();

        const defaults = {
            spreadsheetId: DEFAULT_SPREADSHEET_ID,
            defaultRecruiter: DEFAULT_RECRUITER,
            oauthClientId: "",
            targetEmail: "lifenjoy0296@gmail.com",
            autoSyncEnabled: true,
            autoSyncIntervalMin: 3,
            lastSyncedAt: "",
            lastSyncSummary: "",
            hasRefreshToken: false,
            oauthConnectedEmail: "",
            oauthConnectedAt: "",
        };

        if (!setting?.value) return defaults;
        try {
            const parsed = JSON.parse(setting.value);
            return {
                ...defaults,
                ...parsed,
                spreadsheetId: parsed.spreadsheetId || DEFAULT_SPREADSHEET_ID,
                hasRefreshToken: Boolean(parsed.oauthRefreshToken),
                oauthConnectedEmail: parsed.oauthConnectedEmail || "",
                oauthConnectedAt: parsed.oauthConnectedAt || "",
                oauthRefreshToken: undefined, // 클라이언트에 민감 토큰 미노출
            };
        } catch {
            return defaults;
        }
    },
});

export const getSheetConfigInternal = internalQuery({
    args: {},
    handler: async (ctx) => {
        const setting = await ctx.db
            .query("settings")
            .withIndex("by_key", (q) => q.eq("key", CONFIG_KEY))
            .unique();

        const defaults = {
            spreadsheetId: DEFAULT_SPREADSHEET_ID,
            defaultRecruiter: DEFAULT_RECRUITER,
            oauthClientId: "",
            targetEmail: "lifenjoy0296@gmail.com",
            autoSyncEnabled: true,
            autoSyncIntervalMin: 3,
            lastSyncedAt: "",
            lastSyncSummary: "",
        };
        if (!setting?.value) return defaults;
        try {
            return { ...defaults, ...JSON.parse(setting.value) };
        } catch {
            return defaults;
        }
    },
});

export const saveSheetConfig = mutation({
    args: {
        spreadsheetId: v.optional(v.string()),
        defaultRecruiter: v.optional(v.string()),
        oauthClientId: v.optional(v.string()),
        targetEmail: v.optional(v.string()),
        autoSyncEnabled: v.optional(v.boolean()),
        autoSyncIntervalMin: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("settings")
            .withIndex("by_key", (q) => q.eq("key", CONFIG_KEY))
            .unique();

        let current: Record<string, any> = {
            spreadsheetId: DEFAULT_SPREADSHEET_ID,
            defaultRecruiter: DEFAULT_RECRUITER,
            oauthClientId: "",
            targetEmail: "lifenjoy0296@gmail.com",
            autoSyncEnabled: true,
            autoSyncIntervalMin: 3,
            lastSyncedAt: "",
            lastSyncSummary: "",
        };
        if (existing?.value) {
            try {
                current = { ...current, ...JSON.parse(existing.value) };
            } catch {
                // ignore
            }
        }

        const updated = {
            ...current,
            ...(args.spreadsheetId !== undefined
                ? { spreadsheetId: args.spreadsheetId.trim() || DEFAULT_SPREADSHEET_ID }
                : {}),
            ...(args.defaultRecruiter !== undefined
                ? { defaultRecruiter: args.defaultRecruiter.trim() || DEFAULT_RECRUITER }
                : {}),
            ...(args.oauthClientId !== undefined
                ? { oauthClientId: args.oauthClientId.trim() }
                : {}),
            ...(args.targetEmail !== undefined
                ? { targetEmail: args.targetEmail.trim() || "lifenjoy0296@gmail.com" }
                : {}),
            ...(args.autoSyncEnabled !== undefined
                ? { autoSyncEnabled: args.autoSyncEnabled }
                : {}),
            ...(args.autoSyncIntervalMin !== undefined
                ? { autoSyncIntervalMin: Math.max(1, Math.min(60, args.autoSyncIntervalMin)) }
                : {}),
        };

        const now = nowKST();
        if (existing) {
            await ctx.db.patch(existing._id, {
                value: JSON.stringify(updated),
                updatedAt: now,
            });
        } else {
            await ctx.db.insert("settings", {
                key: CONFIG_KEY,
                value: JSON.stringify(updated),
                updatedAt: now,
            });
        }

        return updated;
    },
});

export const getOAuthRefreshToken = query({
    args: {},
    handler: async (ctx) => {
        const setting = await ctx.db
            .query("settings")
            .withIndex("by_key", (q) => q.eq("key", CONFIG_KEY))
            .unique();
        if (!setting?.value) {
            return { refreshToken: "", connectedEmail: "", oauthClientId: "" };
        }
        try {
            const parsed = JSON.parse(setting.value);
            return {
                refreshToken: String(parsed.oauthRefreshToken || ""),
                connectedEmail: String(parsed.oauthConnectedEmail || ""),
                oauthClientId: String(parsed.oauthClientId || ""),
            };
        } catch {
            return { refreshToken: "", connectedEmail: "", oauthClientId: "" };
        }
    },
});

export const saveOAuthRefreshToken = mutation({
    args: {
        refreshToken: v.string(),
        connectedEmail: v.optional(v.string()),
        oauthClientId: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("settings")
            .withIndex("by_key", (q) => q.eq("key", CONFIG_KEY))
            .unique();

        let current: Record<string, any> = {
            spreadsheetId: DEFAULT_SPREADSHEET_ID,
            defaultRecruiter: DEFAULT_RECRUITER,
            oauthClientId: "",
            targetEmail: "lifenjoy0296@gmail.com",
            autoSyncEnabled: true,
            autoSyncIntervalMin: 3,
        };
        if (existing?.value) {
            try {
                current = { ...current, ...JSON.parse(existing.value) };
            } catch {
                // ignore
            }
        }

        const now = nowKST();
        const updated = {
            ...current,
            oauthRefreshToken: args.refreshToken,
            oauthConnectedEmail: args.connectedEmail || current.targetEmail || "",
            oauthConnectedAt: now,
            ...(args.oauthClientId ? { oauthClientId: args.oauthClientId } : {}),
        };

        if (existing) {
            await ctx.db.patch(existing._id, {
                value: JSON.stringify(updated),
                updatedAt: now,
            });
        } else {
            await ctx.db.insert("settings", {
                key: CONFIG_KEY,
                value: JSON.stringify(updated),
                updatedAt: now,
            });
        }
        return { success: true, connectedEmail: updated.oauthConnectedEmail };
    },
});

export const clearOAuthRefreshToken = mutation({
    args: {},
    handler: async (ctx) => {
        const existing = await ctx.db
            .query("settings")
            .withIndex("by_key", (q) => q.eq("key", CONFIG_KEY))
            .unique();
        if (!existing?.value) return { success: true };
        try {
            const current = JSON.parse(existing.value);
            delete current.oauthRefreshToken;
            delete current.oauthConnectedEmail;
            delete current.oauthConnectedAt;
            await ctx.db.patch(existing._id, {
                value: JSON.stringify(current),
                updatedAt: nowKST(),
            });
        } catch {
            // ignore
        }
        return { success: true };
    },
});

export const markApplicationSheetRegistered = mutation({
    args: {
        applicationNo: v.string(),
        sheetName: v.string(),
        rowIndex: v.number(),
        maskedPhone: v.string(),
        salesPerson: v.optional(v.string()),
        channelName: v.optional(v.string()),
        createUnreadAlert: v.optional(v.boolean()),
    },
    handler: async (ctx, args) => {
        const app = await ctx.db
            .query("applications")
            .withIndex("by_applicationNo", (q) => q.eq("applicationNo", args.applicationNo))
            .unique();

        const now = nowKST();
        if (app) {
            await ctx.db.patch(app._id, {
                googleSheetRegisteredAt: now,
                googleSheetName: args.sheetName,
                googleSheetRowIndex: args.rowIndex,
                ...(args.salesPerson ? { googleSheetSalesPerson: args.salesPerson } : {}),
                updatedAt: now,
            });
        }

        await ctx.db.insert("sheetSyncNotifications", {
            eventType: "sheet_registered",
            sheetName: args.sheetName,
            sheetRowIndex: args.rowIndex,
            applicationNo: args.applicationNo,
            applicationId: app?._id,
            customerName: app?.customerName || args.applicationNo,
            customerPhone: args.maskedPhone,
            summary: `[${args.sheetName}] ${args.rowIndex}행에 신규 등록 완료 (전화번호 마스킹 · 노란 음영 적용)`,
            changes: [
                {
                    field: "googleSheetName",
                    label: "등록 시트",
                    before: app?.googleSheetName || "(미등록)",
                    after: `${args.sheetName} (${args.rowIndex}행)`,
                },
                {
                    field: "maskedPhone",
                    label: "등록 연락처",
                    before: "-",
                    after: args.maskedPhone,
                },
                ...(args.channelName
                    ? [
                          {
                              field: "channelName",
                              label: "채널명",
                              before: "-",
                              after: args.channelName,
                          },
                      ]
                    : []),
            ],
            isRead: !args.createUnreadAlert,
            createdAt: now,
        });

        return { success: true };
    },
});

async function runSyncBatchCore(
    ctx: any,
    rows: Array<{
        sheetName: string;
        sheetKind: "pre_sep_cancel" | "monthly_general" | "combined";
        rowIndex: number;
        applicationDate?: string;
        channelName?: string;
        recruiterName?: string;
        customerName: string;
        customerPhone?: string;
        appliedSlots?: string;
        joinedSlots?: string;
        joinDate?: string;
        regDate?: string;
        transferDate?: string;
        paymentMethod?: string;
        cancelProcessing?: string;
        withdrawalProcessing?: string;
        consultResult?: string;
        callResult?: string;
        remarks?: string;
        salesPerson?: string;
        appliance?: string;
    }>
) {
    const now = nowKST();
    const allApps = await ctx.db.query("applications").collect();

    // 빠른 탐색용 맵 구성
    const bySheetRow = new Map<string, any>();
    const byName = new Map<string, any[]>();

    for (const app of allApps) {
        const pt = String(app.productType || "").toLowerCase();
        if (pt.includes("maeum") || pt.includes("마음든든")) {
            continue;
        }
        if (app.googleSheetName && app.googleSheetRowIndex) {
            bySheetRow.set(`${app.googleSheetName}::${app.googleSheetRowIndex}`, app);
        }
        const n = normName(app.customerName);
        if (n) {
            const list = byName.get(n) || [];
            list.push(app);
            byName.set(n, list);
        }
    }

    let matchedCount = 0;
    let updatedCount = 0;
    let notificationCount = 0;
    let unmatchedCount = 0;
    const processedAppIds = new Set<string>();
    const updatedSummaries: Array<{
        applicationNo: string;
        customerName: string;
        sheetName: string;
        summary: string;
    }> = [];

    // 월별 일반상조 시트(최신월 우선)를 ~26.09 해약건 시트보다 먼저 처리하여 동일 고객 중복/핑퐁 덮어쓰기 방지
    const sortedRows = [...rows].sort((a, b) => {
        const rank = (k: string) =>
            k === "monthly_general" ? 0 : k === "combined" ? 1 : 2;
        const rDiff = rank(a.sheetKind) - rank(b.sheetKind);
        if (rDiff !== 0) return rDiff;
        return b.sheetName.localeCompare(a.sheetName, undefined, { numeric: true });
    });

    for (const row of sortedRows) {
        const targetName = normName(row.customerName);
        if (!targetName) continue;

        // 1. 시트명+행번호로 이미 연결된 신청서 우선 확인
        let matchedApp = bySheetRow.get(`${row.sheetName}::${row.rowIndex}`);
        if (matchedApp && normName(matchedApp.customerName) !== targetName) {
            matchedApp = null;
        }

        // 2. 이름 + 마스킹 전화번호 매칭
        if (!matchedApp) {
            const candidates = (byName.get(targetName) || []).filter((a) =>
                phonesMatch(a.customerPhone, row.customerPhone)
            );

            if (candidates.length === 1) {
                matchedApp = candidates[0];
            } else if (candidates.length > 1) {
                // 다중 후보 시 시트명 일치 또는 신청일/가입일 근접 우선
                const sameSheet = candidates.find((a) => a.googleSheetName === row.sheetName);
                if (sameSheet) {
                    matchedApp = sameSheet;
                } else if (row.sheetKind === "pre_sep_cancel") {
                    const preSep = candidates.find((a) => {
                        const d = parseDatePrefix(
                            a.firstPaymentDate || a.contractDate || a.registrationDate || a.createdAt
                        );
                        return d !== "" && d < "2026-10-01";
                    });
                    matchedApp = preSep || candidates[0];
                } else if (row.applicationDate) {
                    const exactDate = candidates.find((a) => {
                        const d = parseDatePrefix(a.registrationDate || a.createdAt);
                        return d === row.applicationDate;
                    });
                    matchedApp = exactDate || candidates[0];
                } else {
                    matchedApp = candidates[0];
                }
            }
        }

        if (!matchedApp) {
            unmatchedCount += 1;
            continue;
        }

        // 동일 동기화 배치에서 이미 상위 우선순위 시트로 처리된 고객이면 중복 반영 건너뜀
        const appIdKey = String(matchedApp._id);
        if (processedAppIds.has(appIdKey)) {
            continue;
        }
        processedAppIds.add(appIdKey);

        matchedCount += 1;

        const patch: Record<string, any> = {};
        const changes: Array<{
            field: string;
            label: string;
            before: string;
            after: string;
        }> = [];

        const checkField = (
            dbKey: string,
            label: string,
            sheetValRaw?: string
        ) => {
            const nextVal = normText(sheetValRaw);
            if (!nextVal) return; // 시트가 비어 있으면 기존 DB 값 덮어쓰지 않음
            const prevVal = normText(matchedApp[dbKey]);
            if (prevVal !== nextVal) {
                patch[dbKey] = nextVal;
                changes.push({
                    field: dbKey,
                    label,
                    before: prevVal || "(없음)",
                    after: nextVal,
                });
            }
        };

        // 상태(상담결과) 결정 로직 (어드민 상태값 매핑 적용)
        const currentAdminStatus = normText(matchedApp.status);
        const isSettlementProtected =
            currentAdminStatus === "정산예정" || currentAdminStatus === "정산완료";

        const sheetCancel = normText(row.cancelProcessing);
        const sheetWithdraw = normText(row.withdrawalProcessing);
        const mappedPaymentMethod = mapSheetPaymentMethod(row.paymentMethod);
        const mappedPlanType = mapSheetSlotsToPlanType(row.joinedSlots);
        const derivedStatus = mapSheetStatusToAdmin(
            row.consultResult,
            sheetCancel,
            sheetWithdraw
        );

        if (row.sheetKind === "pre_sep_cancel") {
            // 26.09 이전 가입건 해약 시트: 등록된 고객은 시트 내 상담결과·정산상태와 무관하게 무조건 '해약' 처리
            checkField("status", "진행상태(해약건 시트)", "해약");
            checkField("planType", "가입 구좌", mappedPlanType);
            checkField("cancellationProcessing", "해약처리", sheetCancel);
            checkField("withdrawalProcessing", "청약철회", sheetWithdraw);
            checkField("remarks", "비고", row.remarks);
            checkField("paymentMethod", "납입방법", mappedPaymentMethod);
            if (row.joinDate) {
                checkField("firstPaymentDate", "초회납입일(가입일)", row.joinDate);
            }
        } else if (row.sheetKind === "combined") {
            // 결합품목 가입요청 시트
            if (derivedStatus && (!isSettlementProtected || derivedStatus === "해약")) {
                checkField("status", "진행상태", derivedStatus);
            }
            checkField("cancellationProcessing", "해약처리", sheetCancel);
            checkField("withdrawalProcessing", "청약철회", sheetWithdraw);
            checkField("remarks", "비고", row.remarks);
        } else {
            // 26.10월~ 월별 일반상조 시트
            if (derivedStatus && (!isSettlementProtected || derivedStatus === "해약")) {
                checkField("status", "상담결과(상태)", derivedStatus);
            }
            checkField("planType", "가입 구좌", mappedPlanType);
            checkField("firstPaymentDate", "초회납입일(가입일)", row.joinDate);
            checkField("registrationDate", "등록일", row.regDate);
            checkField("googleSheetTransferDate", "이체일자", row.transferDate);
            checkField("paymentMethod", "납입방법", mappedPaymentMethod);
            checkField("cancellationProcessing", "해약처리", sheetCancel);
            checkField("withdrawalProcessing", "청약철회", sheetWithdraw);
            checkField("googleSheetCallResult", "통화결과", row.callResult);
            checkField("remarks", "비고", row.remarks);
            checkField("googleSheetSalesPerson", "영업인", row.salesPerson);
        }

        // 시트 행 링크 정보 동기화 (비즈니스 필드 변경 없어도 조용히 연결 유지)
        const needsLinkUpdate =
            matchedApp.googleSheetName !== row.sheetName ||
            matchedApp.googleSheetRowIndex !== row.rowIndex;

        if (changes.length > 0) {
            const prevStatus = matchedApp.status;
            const nextStatus = patch.status;

            patch.googleSheetName = row.sheetName;
            patch.googleSheetRowIndex = row.rowIndex;
            patch.googleSheetSyncedAt = now;
            patch.updatedAt = now;
            if (nextStatus && nextStatus !== prevStatus) {
                patch.statusUpdatedAt = now;
            }

            await ctx.db.patch(matchedApp._id, patch);

            // 메모리에 반영하여 동일 배치 내 중복 업데이트 방지
            Object.assign(matchedApp, patch);

            // 상태 변경 이력 기록
            if (nextStatus && nextStatus !== prevStatus) {
                await ctx.db.insert("statusHistory", {
                    historyId: `SH-GS-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    applicationNo: matchedApp.applicationNo,
                    previousStatus: prevStatus || "접수대기",
                    newStatus: nextStatus,
                    changedBy: `구글시트 동기화 (${row.sheetName})`,
                    changedAt: now,
                    memo: changes.map((c) => `${c.label}: ${c.before} → ${c.after}`).join(", "),
                });
            }

            let eventType = "sheet_updated";
            if (row.sheetKind === "pre_sep_cancel") {
                eventType = "sheet_pre_sep_cancelled";
            } else if (
                patch.cancellationProcessing ||
                patch.withdrawalProcessing ||
                nextStatus === "해약" ||
                nextStatus === "청약철회"
            ) {
                eventType = "sheet_cancelled";
            }

            const summary = changes
                .map((c) => `${c.label}: ${c.before} → ${c.after}`)
                .join(" / ");

            await ctx.db.insert("sheetSyncNotifications", {
                eventType,
                sheetName: row.sheetName,
                sheetRowIndex: row.rowIndex,
                applicationNo: matchedApp.applicationNo,
                applicationId: matchedApp._id,
                customerName: matchedApp.customerName || row.customerName,
                customerPhone: matchedApp.customerPhone || row.customerPhone || "",
                summary,
                changes,
                isRead: false,
                createdAt: now,
            });

            updatedCount += 1;
            notificationCount += 1;
            updatedSummaries.push({
                applicationNo: matchedApp.applicationNo,
                customerName: matchedApp.customerName || row.customerName,
                sheetName: row.sheetName,
                summary,
            });
        } else if (needsLinkUpdate) {
            await ctx.db.patch(matchedApp._id, {
                googleSheetName: row.sheetName,
                googleSheetRowIndex: row.rowIndex,
                googleSheetSyncedAt: now,
            });
            matchedApp.googleSheetName = row.sheetName;
            matchedApp.googleSheetRowIndex = row.rowIndex;
        }
    }

    // 마지막 동기화 시각 기록
    const existingCfg = await ctx.db
        .query("settings")
        .withIndex("by_key", (q: any) => q.eq("key", CONFIG_KEY))
        .unique();

    let cfgObj: Record<string, any> = {
        spreadsheetId: DEFAULT_SPREADSHEET_ID,
        defaultRecruiter: DEFAULT_RECRUITER,
        autoSyncEnabled: true,
        autoSyncIntervalMin: 3,
    };
    if (existingCfg?.value) {
        try {
            cfgObj = { ...cfgObj, ...JSON.parse(existingCfg.value) };
        } catch {
            // ignore
        }
    }
    cfgObj.lastSyncedAt = now;
    cfgObj.lastSyncSummary = `총 ${rows.length}행 확인 · 매칭 ${matchedCount}건 · 변경 반영 ${updatedCount}건`;

    if (existingCfg) {
        await ctx.db.patch(existingCfg._id, {
            value: JSON.stringify(cfgObj),
            updatedAt: now,
        });
    } else {
        await ctx.db.insert("settings", {
            key: CONFIG_KEY,
            value: JSON.stringify(cfgObj),
            updatedAt: now,
        });
    }

    return {
        matchedCount,
        updatedCount,
        notificationCount,
        unmatchedCount,
        syncedAt: now,
        updatedSummaries,
    };
}

export const applySheetSyncBatch = mutation({
    args: {
        rows: v.array(sheetRowValidator),
    },
    handler: async (ctx, args) => {
        return await runSyncBatchCore(ctx, args.rows);
    },
});

export const applySheetSyncBatchInternal = internalMutation({
    args: {
        rows: v.array(sheetRowValidator),
    },
    handler: async (ctx, args) => {
        return await runSyncBatchCore(ctx, args.rows);
    },
});

export const getUnreadSheetNotifications = query({
    args: {},
    handler: async (ctx) => {
        const items = await ctx.db
            .query("sheetSyncNotifications")
            .withIndex("by_isRead", (q) => q.eq("isRead", false))
            .collect();
        return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
});

export const getRecentSheetNotifications = query({
    args: { limit: v.optional(v.number()) },
    handler: async (ctx, args) => {
        const items = await ctx.db
            .query("sheetSyncNotifications")
            .order("desc")
            .take(args.limit || 50);
        return items;
    },
});

export const markSheetNotificationRead = mutation({
    args: {
        notificationId: v.id("sheetSyncNotifications"),
        readBy: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.notificationId, {
            isRead: true,
            readBy: args.readBy || "총괄관리자",
            readAt: nowKST(),
        });
    },
});

export const markAllSheetNotificationsRead = mutation({
    args: {
        readBy: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const unread = await ctx.db
            .query("sheetSyncNotifications")
            .withIndex("by_isRead", (q) => q.eq("isRead", false))
            .collect();
        const now = nowKST();
        for (const item of unread) {
            await ctx.db.patch(item._id, {
                isRead: true,
                readBy: args.readBy || "총괄관리자",
                readAt: now,
            });
        }
        return { markedCount: unread.length };
    },
});

// ============================================================================
// Convex Cron용 백그라운드 자동 동기화 (Web Crypto RS256 JWT 사용)
// ============================================================================

function base64UrlFromBytes(bytes: Uint8Array): string {
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function base64UrlFromString(str: string): string {
    return base64UrlFromBytes(new TextEncoder().encode(str));
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
    const clean = pem
        .replace(/-----BEGIN PRIVATE KEY-----/g, "")
        .replace(/-----END PRIVATE KEY-----/g, "")
        .replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
}

async function getAccessTokenWebCrypto(clientEmail: string, privateKeyPem: string): Promise<string> {
    const nowSec = Math.floor(Date.now() / 1000);
    const header = base64UrlFromString(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = base64UrlFromString(
        JSON.stringify({
            iss: clientEmail,
            scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
            aud: "https://oauth2.googleapis.com/token",
            exp: nowSec + 3600,
            iat: nowSec,
        })
    );
    const unsigned = `${header}.${claim}`;

    const key = await crypto.subtle.importKey(
        "pkcs8",
        pemToArrayBuffer(privateKeyPem),
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["sign"]
    );
    const sigBuf = await crypto.subtle.sign(
        "RSASSA-PKCS1-v1_5",
        key,
        new TextEncoder().encode(unsigned)
    );
    const assertion = `${unsigned}.${base64UrlFromBytes(new Uint8Array(sigBuf))}`;

    const res = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
            assertion,
        }).toString(),
    });
    if (!res.ok) {
        throw new Error(`OAuth token error ${res.status}`);
    }
    const data: any = await res.json();
    return data.access_token;
}

function normalizeDateCron(raw?: string): string {
    const str = String(raw || "").trim();
    if (!str) return "";
    const cleaned = str.replace(/\s+/g, "");
    const m = cleaned.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    return str;
}

export const syncFromGoogleSheetsCron = internalAction({
    args: {},
    handler: async (ctx): Promise<{ skipped?: boolean; updatedCount?: number; error?: string }> => {
        const cfg: any = await ctx.runQuery(internal.googleSheets.getSheetConfigInternal, {});
        if (cfg && cfg.autoSyncEnabled === false) {
            return { skipped: true };
        }

        const refreshToken = String(cfg?.oauthRefreshToken || "").trim();
        const oauthClientId = String(cfg?.oauthClientId || "").trim();
        const oauthClientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();

        const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
        const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();

        const canUseOAuthRefresh = Boolean(refreshToken && oauthClientId && oauthClientSecret);
        const canUseServiceAccount = Boolean(clientEmail && privateKey);

        if (!canUseOAuthRefresh && !canUseServiceAccount) {
            return { skipped: true };
        }

        const spreadsheetId = cfg?.spreadsheetId || DEFAULT_SPREADSHEET_ID;

        try {
            let accessToken = "";
            if (canUseOAuthRefresh) {
                const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
                    method: "POST",
                    headers: { "Content-Type": "application/x-www-form-urlencoded" },
                    body: new URLSearchParams({
                        client_id: oauthClientId,
                        client_secret: oauthClientSecret!,
                        refresh_token: refreshToken,
                        grant_type: "refresh_token",
                    }).toString(),
                });
                const tokenData: any = await tokenRes.json().catch(() => ({}));
                if (tokenRes.ok && tokenData.access_token) {
                    accessToken = tokenData.access_token;
                } else if (!canUseServiceAccount) {
                    return {
                        error: `OAuth refresh error ${tokenRes.status}: ${tokenData?.error || ""}`,
                    };
                }
            }

            if (!accessToken && canUseServiceAccount) {
                accessToken = await getAccessTokenWebCrypto(clientEmail!, privateKey!);
            }

            if (!accessToken) {
                return { skipped: true };
            }
            const metaRes = await fetch(
                `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
                    spreadsheetId
                )}?fields=sheets.properties(title)`,
                { headers: { Authorization: `Bearer ${accessToken}` } }
            );
            if (!metaRes.ok) {
                return { error: `Sheets meta HTTP ${metaRes.status}` };
            }
            const metaData: any = await metaRes.json();
            const titles: string[] = (metaData.sheets || []).map((s: any) => s.properties?.title || "");

            const parsedRows: any[] = [];

            for (const title of titles) {
                const compact = title.replace(/\s+/g, "");
                let sheetKind: "pre_sep_cancel" | "monthly_general" | "combined" | null = null;
                if (compact.includes("26.09") && compact.includes("해약")) {
                    sheetKind = "pre_sep_cancel";
                } else if (compact.includes("결합품목") || compact.includes("결합")) {
                    sheetKind = "combined";
                } else if (/^\d{2}\.\d{2}월일반상조/.test(compact)) {
                    sheetKind = "monthly_general";
                }
                if (!sheetKind) continue;

                const range = `'${title.replace(/'/g, "''")}'!A1:Z1000`;
                const valRes = await fetch(
                    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
                        spreadsheetId
                    )}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`,
                    { headers: { Authorization: `Bearer ${accessToken}` } }
                );
                if (!valRes.ok) continue;
                const valData: any = await valRes.json();
                const values: string[][] = Array.isArray(valData.values) ? valData.values : [];

                let headerIdx = -1;
                const colMap: Record<string, number> = {};
                for (let r = 0; r < Math.min(values.length, 6); r++) {
                    const normCols = (values[r] || []).map((c) => String(c || "").replace(/\s+/g, ""));
                    if (normCols.includes("가입자") && normCols.includes("전화번호")) {
                        headerIdx = r;
                        normCols.forEach((col, i) => {
                            if (col === "신청일") colMap.applicationDate = i;
                            else if (col === "채널명") colMap.channelName = i;
                            else if (col === "모집인") colMap.recruiterName = i;
                            else if (col === "가입자") colMap.customerName = i;
                            else if (col === "전화번호") colMap.customerPhone = i;
                            else if (col === "신청구좌") colMap.appliedSlots = i;
                            else if (col === "가입구좌") colMap.joinedSlots = i;
                            else if (col === "가입일") colMap.joinDate = i;
                            else if (col === "등록일") colMap.regDate = i;
                            else if (col === "이체일자") colMap.transferDate = i;
                            else if (col === "납입방법") colMap.paymentMethod = i;
                            else if (col === "해약처리") colMap.cancelProcessing = i;
                            else if (col === "청약철회") colMap.withdrawalProcessing = i;
                            else if (col === "상담결과") colMap.consultResult = i;
                            else if (col === "통화결과") colMap.callResult = i;
                            else if (col.includes("특이사항") || col.includes("비고")) colMap.remarks = i;
                            else if (col === "영업인" || col === "영업자") colMap.salesPerson = i;
                            else if (col === "가전") colMap.appliance = i;
                        });
                        break;
                    }
                }
                if (headerIdx < 0) continue;

                const getC = (row: string[], key: string) => {
                    const idx = colMap[key];
                    return idx !== undefined && idx < row.length ? String(row[idx] ?? "").trim() : "";
                };

                for (let r = headerIdx + 1; r < values.length; r++) {
                    const row = values[r] || [];
                    const name = getC(row, "customerName");
                    if (!name) continue;
                    parsedRows.push({
                        sheetName: title,
                        sheetKind,
                        rowIndex: r + 1,
                        applicationDate: normalizeDateCron(getC(row, "applicationDate")),
                        channelName: getC(row, "channelName"),
                        recruiterName: getC(row, "recruiterName"),
                        customerName: name,
                        customerPhone: getC(row, "customerPhone"),
                        appliedSlots: getC(row, "appliedSlots"),
                        joinedSlots: getC(row, "joinedSlots"),
                        joinDate: normalizeDateCron(getC(row, "joinDate")),
                        regDate: normalizeDateCron(getC(row, "regDate")),
                        transferDate: getC(row, "transferDate"),
                        paymentMethod: getC(row, "paymentMethod"),
                        cancelProcessing: normalizeDateCron(getC(row, "cancelProcessing")),
                        withdrawalProcessing: normalizeDateCron(getC(row, "withdrawalProcessing")),
                        consultResult: getC(row, "consultResult"),
                        callResult: getC(row, "callResult"),
                        remarks: getC(row, "remarks"),
                        salesPerson: getC(row, "salesPerson"),
                        appliance: getC(row, "appliance"),
                    });
                }
            }

            const result: any = await ctx.runMutation(
                internal.googleSheets.applySheetSyncBatchInternal,
                { rows: parsedRows }
            );
            return { updatedCount: result?.updatedCount || 0 };
        } catch (err: any) {
            console.error("[GoogleSheets Cron] Error:", err?.message || err);
            return { error: err?.message || "unknown error" };
        }
    },
});
