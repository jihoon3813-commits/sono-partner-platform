import { query, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { nowKST, todayKSTStr } from "./utils";

// 중복 체크 및 고객 정보 정규화 헬퍼 함수
export const normalizeCustomerName = (name?: string) => (name || "").replace(/[\s\u00A0]+/g, "").trim();
export const normalizeCustomerPhone = (phone?: string) => (phone || "").replace(/[^0-9]/g, "");

// 중복 체크 로직을 공통으로 처리하는 헬퍼 함수
export const attachDuplicateFlags = (apps: any[], allApps: any[]) => {
    const counts = new Map<string, number>();
    allApps.forEach(a => {
        const name = normalizeCustomerName(a.customerName);
        const phone = normalizeCustomerPhone(a.customerPhone);
        if (name && phone) {
            const key = `${name}|${phone}`;
            counts.set(key, (counts.get(key) || 0) + 1);
        }
    });

    return apps.map(a => {
        const name = normalizeCustomerName(a.customerName);
        const phone = normalizeCustomerPhone(a.customerPhone);
        const key = `${name}|${phone}`;
        return {
            ...a,
            hasDuplicate: name && phone ? (counts.get(key) || 0) > 1 : false
        };
    });
};

export const getAllApplications = query({
    handler: async (ctx) => {
        const apps = await ctx.db.query("applications").order("desc").collect();
        return attachDuplicateFlags(apps, apps);
    },
});

// 연체 관리 매칭용 경량 신청서 조회 (전자서명/계약데이터 등 대용량 필드 및 중복 플래그 계산 제외)
export const getApplicationsForRetentionMatching = query({
    handler: async (ctx) => {
        const apps = await ctx.db.query("applications").order("asc").collect();
        const result = [];
        for (const a of apps) {
            if (!a.customerName || !a.customerPhone) continue;
            result.push({
                _id: a._id,
                _creationTime: a._creationTime,
                customerName: a.customerName,
                customerPhone: a.customerPhone,
                customerBirth: a.customerBirth,
                partnerId: a.partnerId,
                partnerName: a.partnerName,
                products: a.products,
                productType: a.productType,
                planType: a.planType,
                status: a.status,
                createdAt: a.createdAt,
                registrationDate: a.registrationDate,
                contractDate: a.contractDate,
            });
        }
        return result;
    },
});



export const getApplicationsByPartnerId = query({
    args: { partnerId: v.string() },
    handler: async (ctx, args) => {
        // 1. 파트너의 신청 내역 조회
        const partnerApps = await ctx.db
            .query("applications")
            .withIndex("by_partnerId", (q) => q.eq("partnerId", args.partnerId))
            .order("desc")
            .collect();

        if (partnerApps.length === 0) return [];

        // 3. 중복 체크 플래그 부착 (전체 DB 데이터 기준)
        const allApps = await ctx.db.query("applications").collect();
        return attachDuplicateFlags(partnerApps, allApps);
    },
});

export const getApplicationByNo = query({
    args: { applicationNo: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("applications")
            .withIndex("by_applicationNo", (q) => q.eq("applicationNo", args.applicationNo))
            .unique();
    },
});

export const getStatusHistory = query({
    args: { applicationNo: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("statusHistory")
            .withIndex("by_applicationNo", (q) => q.eq("applicationNo", args.applicationNo))
            .order("desc")
            .collect();
    },
});


export const createApplication = mutation({
    args: {
        applicationNo: v.optional(v.string()), // 명시적으로 번호를 줄 경우 사용
        partnerId: v.string(),
        partnerName: v.string(),
        productType: v.string(),
        planType: v.optional(v.string()),
        products: v.optional(v.string()),
        customerName: v.optional(v.string()),
        customerBirth: v.optional(v.string()),
        customerGender: v.optional(v.string()),
        customerPhone: v.optional(v.string()),
        customerEmail: v.optional(v.string()),
        customerAddress: v.optional(v.string()),
        customerZipcode: v.optional(v.string()),
        partnerMemberId: v.optional(v.string()),
        preferredContactTime: v.optional(v.string()),
        inquiry: v.optional(v.string()),
        status: v.optional(v.string()),
        assignedTo: v.optional(v.string()),
        accessPath: v.optional(v.string()),
        landingKey: v.optional(v.string()),
        landingUrl: v.optional(v.string()),
        selectedGift: v.optional(v.string()),
        selectedGiftId: v.optional(v.string()),
        idempotencyKey: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        console.log(`[Convex] createApplication called with: ${JSON.stringify(args)}`);
        if (args.idempotencyKey) {
            const existingByKey = await ctx.db
                .query("applications")
                .withIndex("by_idempotencyKey", (q) => q.eq("idempotencyKey", args.idempotencyKey))
                .first();
            if (existingByKey) {
                return existingByKey;
            }
        }
        const dateStr = todayKSTStr();
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        const generatedNo = `SA-${dateStr}-${random}`;
        const applicationNo = args.applicationNo || generatedNo;
        const now = nowKST();

        // Extract status and assignedTo from args or use defaults
        const { status, assignedTo, ...rest } = args;

        const id = await ctx.db.insert("applications", {
            ...rest,
            customerName: (rest.customerName || "").trim(),
            customerBirth: (rest.customerBirth || "").trim(),
            customerGender: rest.customerGender || "-",
            customerPhone: (rest.customerPhone || "").trim(),
            customerAddress: rest.customerAddress || "",
            customerZipcode: rest.customerZipcode || "",
            applicationNo,
            status: status || "접수",
            assignedTo: assignedTo || "",
            accessPath: args.accessPath || "D",
            createdAt: now,
            updatedAt: now,
        });

        // 텔레그램 알림 전송
        const customerInfo = rest.customerName || "미입력";
        const phoneInfo = rest.customerPhone || "미입력";
        const productInfo = rest.productType || "미입력";
        const partnerInfo = rest.partnerName || "미입력";
        const giftLine = rest.selectedGift ? `🎁 사은품: ${rest.selectedGift}\n` : "";
        const message = `🔔 <b>신규 고객 등록</b>\n\n` +
            `👤 고객명: ${customerInfo}\n` +
            `📱 연락처: ${phoneInfo}\n` +
            `📦 상품: ${productInfo}\n` +
            giftLine +
            `🏢 파트너: ${partnerInfo}\n` +
            `📋 접수번호: ${applicationNo}\n` +
            `🕐 시간: ${now}`;
        await ctx.scheduler.runAfter(0, internal.telegram.sendTelegramNotification, { message });

        // 고객 상담 접수 시 즉시 정상접수완료 안내 문자 자동 발송 (파트너별/상품별 설정 반영)
        if (phoneInfo && phoneInfo !== "미입력") {
            await ctx.scheduler.runAfter(0, internal.sms.sendAutoApplicationSms, {
                applicationId: id,
                applicationNo,
                partnerId: rest.partnerId,
                customerName: rest.customerName || "고객",
                customerPhone: phoneInfo,
                productType: rest.productType,
                products: rest.products,
                selectedGift: rest.selectedGift,
                planType: rest.planType,
            });
        }

        return await ctx.db.get(id);
    },
});

export const updateApplicationStatus = mutation({
    args: {
        applicationNo: v.string(),
        newStatus: v.string(),
        changedBy: v.string(),
        memo: v.optional(v.string()),
        statusUpdatedAt: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const app = await ctx.db
            .query("applications")
            .withIndex("by_applicationNo", (q) => q.eq("applicationNo", args.applicationNo))
            .unique();

        if (!app) return false;

        const previousStatus = app.status;
        const updates: any = {
            status: args.newStatus,
            updatedAt: nowKST(),
        };
        if (args.statusUpdatedAt) updates.statusUpdatedAt = args.statusUpdatedAt;

        if (args.newStatus === "정상가입") updates.contractDate = nowKST();

        await ctx.db.patch(app._id, updates);

        // 로그 기록
        await ctx.db.insert("statusHistory", {
            historyId: `H-${Date.now()}`,
            applicationNo: args.applicationNo,
            previousStatus,
            newStatus: args.newStatus,
            changedBy: args.changedBy,
            changedAt: nowKST(),
            memo: args.memo,
        });

        return true;
    },
});

export const confirmDuplicate = mutation({
    args: { applicationNo: v.string() },
    handler: async (ctx, args) => {
        const app = await ctx.db
            .query("applications")
            .withIndex("by_applicationNo", (q) => q.eq("applicationNo", args.applicationNo))
            .unique();
        if (!app) return false;
        await ctx.db.patch(app._id, { duplicateConfirmed: true, isAdditionalRegistration: false });
        return true;
    },
});

export const confirmAdditional = mutation({
    args: { applicationNo: v.string() },
    handler: async (ctx, args) => {
        const app = await ctx.db
            .query("applications")
            .withIndex("by_applicationNo", (q) => q.eq("applicationNo", args.applicationNo))
            .unique();
        if (!app) return false;
        await ctx.db.patch(app._id, { 
            duplicateConfirmed: true, 
            isAdditionalRegistration: true 
        });
        return true;
    },
});


export const updateApplicationAssignee = mutation({
    args: {
        applicationNo: v.string(),
        assignedTo: v.string(),
    },
    handler: async (ctx, args) => {
        const app = await ctx.db
            .query("applications")
            .withIndex("by_applicationNo", (q) => q.eq("applicationNo", args.applicationNo))
            .unique();

        if (!app) return false;

        await ctx.db.patch(app._id, {
            assignedTo: args.assignedTo,
            updatedAt: nowKST(),
        });

        return true;
    },
});

export const updateApplicationDetails = mutation({
    args: {
        applicationNo: v.string(),
        updates: v.any(),
        changedBy: v.optional(v.string()), // Who made the change
    },
    handler: async (ctx, args) => {
        const app = await ctx.db
            .query("applications")
            .withIndex("by_applicationNo", (q) => q.eq("applicationNo", args.applicationNo))
            .unique();

        if (!app) return false;

        const previousStatus = app.status;
        const patchData: any = {
            updatedAt: nowKST(),
        };

        const { memo, ...actualUpdates } = args.updates;

        let statusChanged = false;
        Object.entries(actualUpdates).forEach(([key, value]) => {
            if (value !== undefined && value !== null) {
                if (key === 'createdAt') return; // 최초 접수/등록일시는 변조 방지
                if (key === 'customerName' || key === 'customerPhone' || key === 'customerBirth') {
                    patchData[key] = typeof value === 'string' ? value.trim() : value;
                } else {
                    patchData[key] = value;
                }
                if (key === 'status' && String(value) !== previousStatus) {
                    statusChanged = true;
                    patchData.statusUpdatedAt = nowKST();
                    if (value === "정상가입") patchData.contractDate = nowKST();
                }
            }
        });

        await ctx.db.patch(app._id, patchData);

        // status가 변경되었거나 메모가 있는 경우 이력 기록
        if (statusChanged || (memo && memo.trim() !== "")) {
            await ctx.db.insert("statusHistory", {
                historyId: `H-${Date.now()}`,
                applicationNo: args.applicationNo,
                previousStatus,
                newStatus: patchData.status || app.status,
                changedBy: args.changedBy || "system",
                changedAt: nowKST(),
                memo: memo || "",
            });
        }

        return true;
    },
});




export const createApplications = mutation({
    args: {
        applications: v.array(v.object({
            partnerId: v.string(),
            partnerName: v.string(),
            productType: v.string(),
            planType: v.optional(v.string()),
            products: v.optional(v.string()),
            customerName: v.optional(v.string()),
            customerBirth: v.optional(v.string()),
            customerGender: v.optional(v.string()),
            customerPhone: v.optional(v.string()),
            customerEmail: v.optional(v.string()),
            customerAddress: v.optional(v.string()),
            customerZipcode: v.optional(v.string()),
            partnerMemberId: v.optional(v.string()),
            preferredContactTime: v.optional(v.string()),
            inquiry: v.optional(v.string()),
            status: v.optional(v.string()),
            assignedTo: v.optional(v.string()),
            accessPath: v.optional(v.string()),
        landingKey: v.optional(v.string()),
        landingUrl: v.optional(v.string()),
        })),
    },
    handler: async (ctx, args) => {
        const now = nowKST();
        const dateStr = now.slice(0, 10).replace(/-/g, '');
        let count = 0;

        for (const appData of args.applications) {
            const random = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
            const applicationNo = `SA-${dateStr}-${random}`;

            const { status, assignedTo, ...rest } = appData;

            await ctx.db.insert("applications", {
                ...rest,
                customerName: (rest.customerName || "").trim(),
                customerBirth: (rest.customerBirth || "").trim(),
                customerGender: rest.customerGender || "-",
                customerPhone: (rest.customerPhone || "").trim(),
                customerAddress: rest.customerAddress || "",
                customerZipcode: rest.customerZipcode || "",
                applicationNo,
                status: status || "접수",
                assignedTo: assignedTo || "",
                accessPath: appData.accessPath || "D",
                createdAt: now,
                updatedAt: now,
            });
            count++;
        }

        // 디스코드 알림 전송
        if (count > 0) {
            const customerList = args.applications
                .slice(0, 5)
                .map(a => `  • ${a.customerName || "미입력"} (${a.customerPhone || "미입력"})`)
                .join("\\n");
            const moreText = count > 5 ? `\\n  ... 외 ${count - 5}명` : "";
            const partnerInfo = args.applications[0]?.partnerName || "미입력";
            const message = `📋 **고객 직접 등록 (${count}명)**\\n\\n` +
                `🏢 파트너: ${partnerInfo}\\n` +
                `👥 등록 고객:\\n${customerList}${moreText}\\n` +
                `🕐 시간: ${now}`;
            await ctx.scheduler.runAfter(0, internal.telegram.sendTelegramNotification, { message });
        }

        return count;
    },
});

export const deleteApplications = mutation({
    args: { applicationNos: v.array(v.string()) },
    handler: async (ctx, args) => {
        let count = 0;
        for (const appNo of args.applicationNos) {
            const app = await ctx.db
                .query("applications")
                .withIndex("by_applicationNo", (q) => q.eq("applicationNo", appNo))
                .unique();
            if (app) {
                await ctx.db.delete(app._id);
                count++;
            }
        }
        return count;
    }
});

export const bulkSyncApplications = mutation({
    args: {
        applications: v.array(v.object({
            partnerName: v.string(),
            customerName: v.string(),
            customerPhone: v.string(),
            productType: v.string(),
            planType: v.optional(v.string()), // 구좌
            firstPaymentDate: v.optional(v.string()),
            registrationDate: v.optional(v.string()),
            paymentMethod: v.optional(v.string()),
            cancellationProcessing: v.optional(v.string()),
            withdrawalProcessing: v.optional(v.string()),
            status: v.string(), // 상담결과
            remarks: v.optional(v.string()), // 사유
            createdAt: v.optional(v.string()), // 신청일 (YYYY-MM-DD or similar)
        })),
    },
    handler: async (ctx, args) => {
        const now = nowKST();
        let created = 0;
        let updated = 0;

        const syncSessionId = Math.random().toString(36).slice(2, 7);
        const toCharCodes = (s: string) => Array.from(s).map(c => c.charCodeAt(0).toString(16)).join(',');
        console.log(`[Sync ${syncSessionId}] Starting sync for ${args.applications.length} rows`);
        const normalizeCompare = (v: any) => {
            if (v === undefined || v === null) return "";
            return String(v)
                .trim()
                .replace(/[\u200b-\u200f\ufeff\u00a0]/g, "")
                .normalize("NFC");
        };

        const formatDate = (val: any): string => {
            if (val === undefined || val === null || val === "") return "";
            const serial = Number(val);
            if (!isNaN(serial) && serial > 30000 && serial < 60000) {
                const date = new Date((serial - 25569) * 86400 * 1000);
                return date.toISOString().slice(0, 10);
            }
            const dateStr = String(val).trim();
            if (dateStr.includes('.') || dateStr.includes('-')) {
                const parts = dateStr.split(/[.-]/);
                if (parts.length === 3) {
                    const y = parts[0].trim();
                    const m = parts[1].trim().padStart(2, '0');
                    const d = parts[2].trim().padStart(2, '0');
                    return `${y}-${m}-${d}`;
                }
            }
            return dateStr;
        };

        const partners = await ctx.db.query("partners").collect();
        const partnerMap = new Map(partners.map(p => [normalizeCompare(p.companyName), p.partnerId]));

        const isAdvancedStatus = (s: string) => s !== "" && s !== "접수";

        // 1. Deduplicate/Merge incoming records by key [Name|Phone|Partner]
        const mergedApplications = new Map<string, any>();
        for (const data of args.applications) {
            const customerName = normalizeCompare(data.customerName);
            const partnerName = normalizeCompare(data.partnerName);
            let rawPhone = (data.customerPhone || "").replace(/[^0-9]/g, "");
            let formattedPhone = rawPhone;
            // Standardize phone
            if (rawPhone.length === 11) {
                formattedPhone = `${rawPhone.slice(0, 3)}-${rawPhone.slice(3, 7)}-${rawPhone.slice(7)}`;
            } else if (rawPhone.length === 10) {
                if (rawPhone.startsWith('02')) {
                    formattedPhone = `${rawPhone.slice(0, 2)}-${rawPhone.slice(2, 6)}-${rawPhone.slice(6)}`;
                } else {
                    formattedPhone = `${rawPhone.slice(0, 3)}-${rawPhone.slice(3, 6)}-${rawPhone.slice(6)}`;
                }
            }

            const key = `${customerName}|${formattedPhone}|${partnerName}`;
            console.log(`[Sync ${syncSessionId}] Batch item key: ${key}`);
            const existingInBatch = mergedApplications.get(key);

            if (!existingInBatch) {
                mergedApplications.set(key, { ...data, customerName, partnerName, customerPhone: formattedPhone });
            } else {
                for (const k of Object.keys(data)) {
                    const newVal = normalizeCompare((data as any)[k]);
                    const currentVal = normalizeCompare((existingInBatch as any)[k]);

                    if (newVal !== "") {
                        // Special status priority: don't let "" or "접수" overwrite an advanced status
                        if (k === "status") {
                            if (isAdvancedStatus(newVal) || !isAdvancedStatus(currentVal)) {
                                (existingInBatch as any)[k] = (data as any)[k];
                            }
                        } else {
                            (existingInBatch as any)[k] = (data as any)[k];
                        }
                    }
                }
            }
        }

        const updatedNamesSet = new Set<string>();
        console.log(`[Sync ${syncSessionId}] Merged into ${mergedApplications.size} unique keys`);

        for (const [key, data] of mergedApplications.entries()) {
            const customerName = data.customerName;
            const partnerName = data.partnerName;
            const formattedPhone = data.customerPhone;

            const finalProductType = (data.productType === "happy450" || data.productType === "해피450")
                ? "더 해피 450 ONE"
                : data.productType;

            const formattedFirstPaymentDate = formatDate(data.firstPaymentDate);
            const formattedRegistrationDate = formatDate(data.registrationDate);

            // Find existing using Index
            let existing = await ctx.db
                .query("applications")
                .withIndex("by_customer_sync", (q) =>
                    q.eq("customerName", customerName)
                        .eq("customerPhone", formattedPhone)
                        .eq("partnerName", partnerName)
                )
                .first();

            if (!existing) {
                const unformattedPhone = formattedPhone.replace(/[^0-9]/g, "");
                existing = await ctx.db
                    .query("applications")
                    .withIndex("by_customer_sync", (q) =>
                        q.eq("customerName", customerName)
                            .eq("customerPhone", unformattedPhone)
                            .eq("partnerName", partnerName)
                    )
                    .first();
            }

            const partnerId = partnerMap.get(partnerName) || "unknown";

            // Prepare base data
            const { registrationDate: _ignore, ...otherData } = data;
            const baseData: any = {
                ...otherData,
                customerName,
                partnerName,
                customerPhone: formattedPhone,
                productType: finalProductType,
                partnerId,
            };

            const dateFields = [
                "contractDate", "deliveryDate", "settlementDate", "settlement_date",
                "cancellationProcessing", "withdrawalProcessing", "customerBirth"
            ];
            for (const field of dateFields) {
                if (baseData[field] !== undefined) {
                    baseData[field] = formatDate(baseData[field]);
                }
            }
            baseData.firstPaymentDate = formattedFirstPaymentDate;

            if (existing) {
                const updates: any = {};
                let hasChanges = false;

                for (const fKey of Object.keys(baseData)) {
                    if (fKey === "updatedAt" || fKey === "createdAt") continue;

                    const newVal = normalizeCompare(baseData[fKey]);
                    const oldVal = normalizeCompare((existing as any)[fKey]);

                    // Skip update if newVal is empty and oldVal is not (preserve DB data)
                    if (newVal === "" && oldVal !== "") continue;

                    // Specific Protection for Status Downgrade
                    if (fKey === "status") {
                        if (isAdvancedStatus(oldVal) && !isAdvancedStatus(newVal)) {
                            console.log(`[Sync ${syncSessionId}] Status downgrade protected for ${customerName}: [${oldVal}] stays, [${newVal}] ignored`);
                            continue;
                        }
                    }

                    // Skip update if both normalized values are identical
                    if (newVal === oldVal) continue;

                    // If we have a change, store the normalized version to prevent floating invisibles
                    console.log(`[Sync ${syncSessionId}] ${customerName}.${fKey} DIFF: [${oldVal}](codes:${toCharCodes(oldVal)}) -> [${newVal}](codes:${toCharCodes(newVal)})`);
                    updates[fKey] = (fKey === "productType" || fKey === "status") ? baseData[fKey] : newVal;
                    hasChanges = true;
                }

                const existingRegDate = formatDate(existing.registrationDate);
                if (!existingRegDate && formattedRegistrationDate) {
                    updates.registrationDate = formattedRegistrationDate;
                    hasChanges = true;
                }

                if (hasChanges) {
                    const changeDetails = Object.keys(updates)
                        .filter(k => k !== 'updatedAt')
                        .slice(0, 3)
                        .map(k => {
                            const oldV = normalizeCompare((existing as any)[k]);
                            const newV = normalizeCompare(updates[k]);
                            return `${k}:${oldV}→${newV}`;
                        });
                    const reasonStr = changeDetails.join(', ');
                    updates.updatedAt = now;
                    await ctx.db.patch(existing._id, updates);
                    updated++;
                    updatedNamesSet.add(`${customerName} [${reasonStr}]`);
                }
                // Create
                const dateStr = now.slice(0, 10).replace(/-/g, '');
                const random = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
                const applicationNo = `SA-${dateStr}-${random}`;

                let finalCreatedAt = now;
                if (data.createdAt) {
                    const parsed = new Date(data.createdAt);
                    if (!isNaN(parsed.getTime())) {
                        finalCreatedAt = data.createdAt;
                    } else if (formattedRegistrationDate) {
                        finalCreatedAt = `${formattedRegistrationDate}T${now.substring(11)}`;
                    }
                } else if (formattedRegistrationDate) {
                    finalCreatedAt = `${formattedRegistrationDate}T${now.substring(11)}`;
                }

                await ctx.db.insert("applications", {
                    ...baseData,
                    status: baseData.status || "접수",
                    registrationDate: formattedRegistrationDate,
                    applicationNo,
                    createdAt: finalCreatedAt,
                    updatedAt: now,
                });
                created++;
            }
        }
        return { created, updated, updatedNames: Array.from(updatedNamesSet) };
    },
});

export const fixLegacyData = mutation({
    handler: async (ctx) => {
        const apps = await ctx.db.query("applications").collect();
        let fixedCount = 0;
        let deletedCount = 0;


        const clean = (s: string | undefined) => (s || "")
            .trim()
            .replace(/[\u200b-\u200f\ufeff\u00a0]/g, "")
            .normalize("NFC");

        const formatPhone = (str: string) => {
            if (!str) return "";
            const cleaned = str.replace(/[^0-9]/g, "");
            if (cleaned.length === 11) return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 7)}-${cleaned.slice(7)}`;
            if (cleaned.length === 10) return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
            return str;
        };

        const formatDate = (val: string | undefined): string => {
            if (!val) return "";
            const serial = Number(val);
            if (!isNaN(serial) && serial > 30000 && serial < 60000) {
                const date = new Date((serial - 25569) * 86400 * 1000);
                return date.toISOString().slice(0, 10);
            }
            if (typeof val === 'string' && val.includes('.')) {
                const parts = val.split('.');
                if (parts.length === 3) return `${parts[0]}-${parts[1].trim().padStart(2, '0')}-${parts[2].trim().padStart(2, '0')}`;
            }
            return val;
        };

        // Group by Key
        const groups = new Map<string, any[]>();
        for (const app of apps) {
            const key = `${clean(app.customerName)}|${formatPhone(app.customerPhone || "")}|${clean(app.partnerName)}`;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key)!.push(app);
        }

        for (const [key, members] of groups.entries()) {
            // Sort by registrationDate then creationTime (Earliest first)
            members.sort((a, b) => {
                const dateA = formatDate(a.registrationDate) || "9999-99-99";
                const dateB = formatDate(b.registrationDate) || "9999-99-99";
                if (dateA !== dateB) return dateA.localeCompare(dateB);
                return a._creationTime - b._creationTime;
            });

            const master = members[0];
            const duplicates = members.slice(1);

            // 1. Normalize Master
            let needsUpdate = false;
            const updates: any = {};

            const newName = clean(master.customerName);
            if (newName !== master.customerName) { updates.customerName = newName; needsUpdate = true; }

            const newPartner = clean(master.partnerName);
            if (newPartner !== master.partnerName) { updates.partnerName = newPartner; needsUpdate = true; }

            const newPhone = formatPhone(master.customerPhone);
            if (newPhone !== master.customerPhone) { updates.customerPhone = newPhone; needsUpdate = true; }

            const newRegDate = formatDate(master.registrationDate);
            if (newRegDate !== master.registrationDate) { updates.registrationDate = newRegDate; needsUpdate = true; }

            const newPayDate = formatDate(master.firstPaymentDate);
            if (newPayDate !== master.firstPaymentDate) { updates.firstPaymentDate = newPayDate; needsUpdate = true; }

            // Normalize createdAt
            let isValidCreatedAt = false;
            if (master.createdAt) {
                const d = new Date(master.createdAt);
                if (!isNaN(d.getTime())) isValidCreatedAt = true;
            }
            if (!isValidCreatedAt) {
                const creationDate = new Date(master._creationTime);
                const kstCreation = new Date(creationDate.getTime() + 9 * 60 * 60 * 1000);
                const kstCreationISO = kstCreation.toISOString().replace("Z", "+09:00");
                const creationTimeOnly = kstCreationISO.substring(11);
                const regDateValid = /^\d{4}-\d{2}-\d{2}$/.test(newRegDate);
                updates.createdAt = regDateValid ? `${newRegDate}T${creationTimeOnly}` : kstCreationISO;
                needsUpdate = true;
            }

            // Normalize additional date fields
            const dateFields = [
                "contractDate", "deliveryDate", "settlementDate", "settlement_date",
                "cancellationProcessing", "withdrawalProcessing", "customerBirth"
            ];
            for (const field of dateFields) {
                const currentVal = (master as any)[field];
                const normalized = formatDate(currentVal);
                if (normalized !== String(currentVal || "").trim()) {
                    updates[field] = normalized;
                    needsUpdate = true;
                }
            }

            if (master.productType === "happy450" || master.productType === "해피450") {
                updates.productType = "더 해피 450 ONE";
                needsUpdate = true;
            }

            if (needsUpdate) {
                await ctx.db.patch(master._id, updates);
                fixedCount++;
            }

            // 2. Delete Duplicates
            for (const dup of duplicates) {
                await ctx.db.delete(dup._id);
                deletedCount++;
            }
        }

        return { fixedCount, deletedCount };
    }
});

/**
 * 고객 중복 가입 여부를 확인하는 쿼리
 * attachDuplicateFlags와 100% 동일한 정규화 기준으로 비교하여 반환
 */
export const checkDuplicateCustomer = query({
    args: {
        customerName: v.string(),
        customerPhone: v.string(),
        excludeApplicationNo: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const { customerName, customerPhone, excludeApplicationNo } = args;
        if (!customerName || !customerPhone) return [];

        const targetName = normalizeCustomerName(customerName);
        const targetPhone = normalizeCustomerPhone(customerPhone);
        if (!targetName || !targetPhone) return [];

        const allApps = await ctx.db.query("applications").collect();

        // 현재 확인 중인 신청서(신규 등록 시에는 없음)는 제외하고 동일 고객 건 반환
        return allApps.filter(app => {
            if (app.applicationNo === excludeApplicationNo) return false;
            const appName = normalizeCustomerName(app.customerName);
            const appPhone = normalizeCustomerPhone(app.customerPhone);
            return appName === targetName && appPhone === targetPhone;
        });
    },
});

/**
 * 기존 DB 고객명/연락처에 포함된 앞뒤 공백 및 특수공백(NBSP 등) 일괄 정리
 */
export const cleanupCustomerWhitespace = mutation({
    handler: async (ctx) => {
        const applications = await ctx.db.query("applications").collect();
        let updatedCount = 0;
        for (const app of applications) {
            const rawName = app.customerName || "";
            const rawPhone = app.customerPhone || "";
            const trimmedName = rawName.replace(/^[\s\u00A0]+|[\s\u00A0]+$/g, "");
            const trimmedPhone = rawPhone.replace(/^[\s\u00A0]+|[\s\u00A0]+$/g, "");

            if (rawName !== trimmedName || rawPhone !== trimmedPhone) {
                await ctx.db.patch(app._id, {
                    customerName: trimmedName,
                    customerPhone: trimmedPhone,
                });
                updatedCount++;
            }
        }
        return { updatedCount };
    }
});

// Migration mutation to backfill accessPath for existing records
export const migrateAccessPath = mutation({
    args: {
        defaultPath: v.string(), // 'H' or 'D'
    },
    handler: async (ctx, args) => {
        const applications = await ctx.db.query("applications").collect();
        let count = 0;
        for (const app of applications) {
            if (!app.accessPath) {
                await ctx.db.patch(app._id, {
                    accessPath: args.defaultPath,
                });
                count++;
            }
        }
        return { updated: count };
    },
});

export const fixGenderData = mutation({
    args: {
        resetToUnspecified: v.optional(v.boolean()), // true면 '남성'/'여성'을 모두 '-'로 변경 (초기화용)
    },
    handler: async (ctx, args) => {
        const apps = await ctx.db.query("applications").collect();
        let updatedCount = 0;
        for (const app of apps) {
            let newGender = app.customerGender;
            
            if (args.resetToUnspecified) {
                if (newGender === "남" || newGender === "남성" || newGender === "여" || newGender === "여성") {
                    newGender = "-";
                }
            } else {
                // 표준화
                if (newGender === "남") newGender = "남성";
                if (newGender === "여") newGender = "여성";
                if (!newGender || newGender === "") newGender = "-";
            }

            if (newGender !== app.customerGender) {
                await ctx.db.patch(app._id, { customerGender: newGender });
                updatedCount++;
            }
        }
        return { updated: updatedCount };
    },
});

export const updateMultipleApplicationStatuses = mutation({
    args: {
        applicationNos: v.array(v.string()),
        newStatus: v.string(),
        changedBy: v.string(),
        memo: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        let count = 0;
        const now = nowKST();
        for (const appNo of args.applicationNos) {
            const app = await ctx.db
                .query("applications")
                .withIndex("by_applicationNo", (q) => q.eq("applicationNo", appNo))
                .unique();
            if (app) {
                const previousStatus = app.status;
                const updates: any = {
                    status: args.newStatus,
                    updatedAt: now,
                    statusUpdatedAt: now,
                };
                if (args.newStatus === "정상가입") {
                    updates.contractDate = now;
                }
                await ctx.db.patch(app._id, updates);

                // 로그 기록
                await ctx.db.insert("statusHistory", {
                    historyId: `H-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                    applicationNo: appNo,
                    previousStatus,
                    newStatus: args.newStatus,
                    changedBy: args.changedBy,
                    changedAt: now,
                    memo: args.memo,
                });
                count++;
            }
        }
        return count;
    },
});

// 모든 기존 고객의 createdAt을 KST ISO 일시(분단위 포함)로 소급 마이그레이션
export const migrateAllApplicationsCreatedAt = mutation({
    args: {},
    handler: async (ctx) => {
        const apps = await ctx.db.query("applications").collect();
        let migratedCount = 0;

        for (const app of apps) {
            const creationDate = new Date(app._creationTime);
            const kstCreation = new Date(creationDate.getTime() + 9 * 60 * 60 * 1000);
            const kstCreationISO = kstCreation.toISOString().replace("Z", "+09:00");
            const creationTimeOnly = kstCreationISO.substring(11); // HH:mm:ss.sss+09:00

            let datePart = "";
            if (app.registrationDate && /^\d{4}-\d{2}-\d{2}$/.test(app.registrationDate.trim())) {
                datePart = app.registrationDate.trim();
            }

            let isValidCreatedAt = false;
            if (app.createdAt) {
                const d = new Date(app.createdAt);
                if (!isNaN(d.getTime())) {
                    isValidCreatedAt = true;
                }
            }

            let targetCreatedAt = app.createdAt;
            if (!isValidCreatedAt) {
                if (datePart) {
                    targetCreatedAt = `${datePart}T${creationTimeOnly}`;
                } else {
                    targetCreatedAt = kstCreationISO;
                }
            }

            if (targetCreatedAt !== app.createdAt) {
                await ctx.db.patch(app._id, {
                    createdAt: targetCreatedAt,
                });
                migratedCount++;
            }
        }

        return { total: apps.length, migrated: migratedCount };
    },
});

export const updateSonoRegisterStatus = mutation({
    args: {
        applicationNo: v.string(),
        status: v.string(), // 'SUCCESS' | 'DUPLICATE' | 'FAILED'
        message: v.string(),
        authCodeUsed: v.optional(v.string()),
        registeredAt: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const app = await ctx.db
            .query("applications")
            .withIndex("by_applicationNo", (q) => q.eq("applicationNo", args.applicationNo))
            .unique();

        if (!app) {
            throw new Error(`Application not found: ${args.applicationNo}`);
        }

        const now = nowKST();
        const registeredAt = args.registeredAt || now;
        const todayDate = now.slice(0, 10);

        const patchData: any = {
            sonoRegisterStatus: args.status,
            sonoRegisterMessage: args.message,
            sonoRegisteredAt: registeredAt,
            sonoAuthCodeUsed: args.authCodeUsed,
            updatedAt: registeredAt,
        };

        // 소노 접수 성공(SUCCESS) 또는 오늘 중복(DUPLICATE) 시 고객 상태값을 '접수완료'로 변경하고 날짜를 당일로 세팅
        if (args.status === 'SUCCESS' || args.status === 'DUPLICATE') {
            const previousStatus = app.status;
            patchData.status = '접수완료';
            patchData.statusUpdatedAt = registeredAt;
            patchData.registrationDate = todayDate;

            // 상태 변경 이력 기록
            if (previousStatus !== '접수완료') {
                await ctx.db.insert("statusHistory", {
                    historyId: `H-${Date.now()}`,
                    applicationNo: args.applicationNo,
                    previousStatus: previousStatus || '접수대기',
                    newStatus: '접수완료',
                    changedBy: '총괄어드민 (소노접수)',
                    changedAt: registeredAt,
                    memo: `소노아임레디 웹 접수 ${args.status === 'SUCCESS' ? '완료' : '확인(중복)'}`,
                });
            }
        }

        await ctx.db.patch(app._id, patchData);

        return { success: true, applicationNo: args.applicationNo, status: args.status };
    },
});


