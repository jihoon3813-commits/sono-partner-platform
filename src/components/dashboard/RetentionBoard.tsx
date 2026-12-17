import {
    useState,
    useMemo,
    useCallback,
    useEffect,
    useDeferredValue,
} from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import * as XLSX from "xlsx";
import { Partner } from "@/lib/types";
import {
    findBestMatchingApplication,
    createApplicationBucketMap,
} from "@/lib/retentionMatcher";
import { AdminIcon } from "./AdminIcons";
import {
    parseRetentionExcelFile,
    uploadRetentionRecordsInChunks,
} from "@/lib/retentionExcelUtils";

const normalizeDate = (val: string | number | undefined): string => {
    if (val === undefined || val === null) return "";
    const strVal = String(val).trim();
    if (!strVal || strVal === "-") return "";

    const serial = parseFloat(strVal);
    if (!isNaN(serial) && serial > 30000 && serial < 60000) {
        const date = new Date(Math.round((serial - 25569) * 86400 * 1000));
        if (!isNaN(date.getTime())) {
            const yyyy = date.getFullYear();
            const mm = String(date.getMonth() + 1).padStart(2, "0");
            const dd = String(date.getDate()).padStart(2, "0");
            return `${yyyy}${mm}${dd}`;
        }
    }

    const clean = strVal.replace(/[^0-9]/g, "");
    if (clean.length === 8) {
        return clean;
    }

    const parts = strVal.split(/[-./\s]+/);
    if (parts.length === 3) {
        let [y, m, d] = parts;
        if (y.length === 4 && m.length >= 1 && d.length >= 1) {
            m = m.padStart(2, "0");
            d = d.padStart(2, "0");
            if (m.length === 2 && d.length === 2) {
                return `${y}${m}${d}`;
            }
        }
    }

    return strVal;
};

const formatDateForDisplay = (val: string | number | undefined): string => {
    if (val === undefined || val === null) return "-";
    const strVal = String(val).trim();
    if (!strVal || strVal === "-") return "-";

    const normalized = normalizeDate(strVal);
    if (normalized.length === 8 && /^\d{8}$/.test(normalized)) {
        return `${normalized.substring(0, 4)}-${normalized.substring(
            4,
            6
        )}-${normalized.substring(6, 8)}`;
    }
    return strVal;
};

const isRecordModified = (r: any): boolean => {
    const isDelinquencyModified = Boolean(
        r.delinquencyResolveStatus && r.delinquencyResolveStatus !== "미해결"
    );
    const isRefundModified = Boolean(
        r.refundStatus && r.refundStatus !== "선택없음"
    );
    const isRevivalModified = Boolean(
        r.revivalStatus && r.revivalStatus !== "선택없음"
    );
    const hasTimestamp = Boolean(
        r.delinquencyResolveUpdatedAt || r.refundUpdatedAt || r.revivalUpdatedAt
    );
    return (
        isDelinquencyModified ||
        isRefundModified ||
        isRevivalModified ||
        hasTimestamp
    );
};

const formatTransferDateForDisplay = (
    val: string | number | undefined
): string => {
    if (!val) return "-";
    let str = String(val).trim();
    if (!str || str === "-") return "-";

    str = str.replace(/\.0$/, "");

    if (/^2001\d{4}$/.test(str)) {
        const mm = parseInt(str.substring(4, 6), 10);
        const dd = parseInt(str.substring(6, 8), 10);
        if (mm === 10 && dd === 1) {
            str = "10";
        } else if (dd > 1) {
            str = String(dd);
        } else {
            str = String(mm);
        }
    }

    const numOnly = str.replace(/[^0-9]/g, "");
    if (numOnly.length >= 1 && numOnly.length <= 2) {
        return `${numOnly}일`;
    }

    return str.endsWith("일") ? str : `${str}일`;
};

const getPaymentRank = (status: string) => {
    if (!status) return 50000;
    const clean = status.trim();
    if (clean.includes("연체")) {
        const match = clean.match(/(\d+)/);
        const count = match ? parseInt(match[1], 10) : 0;
        return 10000 - count;
    }
    if (clean.includes("미납") || clean.includes("당월미납")) {
        return 20000;
    }
    if (clean.includes("정상")) {
        return 30000;
    }
    if (clean.includes("해약")) {
        return 40000;
    }
    return 50000;
};

const cleanCompanyName = (name: string) =>
    name.replace(/\(주\)/g, "").replace(/\s+/g, "").trim();

const REFUND_OPTIONS = [
    "선택없음",
    "100%",
    "95%",
    "90%",
    "85%",
    "80%",
    "75%",
    "70%",
    "65%",
    "60%",
    "55%",
    "50%",
    "45%",
    "40%",
];

const REVIVAL_OPTIONS = ["선택없음", "부활완료", "부활예정", "취소"];

const PAGE_SIZE_OPTIONS = [50, 100, 200, 0] as const;

export type RetentionApiModule =
    | typeof api.retention2
    | typeof api.retention3
    | typeof api.maeumRetention;

export interface RetentionBoardConfig {
    apiModule: RetentionApiModule;
    eyebrow: string;
    title: string;
    description: string;
    totalCardTrend: string;
    uploadSuccessMessage: string;
    excelSheetName: string;
    excelFilePrefix: string;
}

export interface RetentionBoardProps {
    config: RetentionBoardConfig;
    isAdmin?: boolean;
    partnerId?: string;
    partners?: Partner[];
}

export default function RetentionBoard({
    config,
    isAdmin = false,
    partnerId,
    partners = [],
}: RetentionBoardProps) {
    const rawRecords = useQuery(config.apiModule.getRetentionRecords, {
        partnerId: isAdmin ? "admin" : partnerId,
    });
    const matchingApplications = useQuery(
        api.applications.getApplicationsForRetentionMatching
    );

    const clearRecordsBatch = useMutation(
        config.apiModule.clearRetentionRecordsBatch
    );
    const uploadRecords = useMutation(config.apiModule.uploadRetentionRecords);
    const updateRetentionStatus = useMutation(
        config.apiModule.updateRetentionStatus
    );

    const [isUploading, setIsUploading] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [updatingMap, setUpdatingMap] = useState<Record<string, boolean>>({});

    const handleStatusUpdate = useCallback(
        async (
            id: any,
            field: "delinquencyResolveStatus" | "refundStatus" | "revivalStatus",
            value: string
        ) => {
            const key = `${id}_${field}`;
            setUpdatingMap((prev) => ({ ...prev, [key]: true }));
            try {
                await updateRetentionStatus({ id, [field]: value });
            } catch (err) {
                console.error(err);
                alert("상태 변경 중 오류가 발생했습니다.");
            } finally {
                setUpdatingMap((prev) => {
                    const next = { ...prev };
                    delete next[key];
                    return next;
                });
            }
        },
        [updateRetentionStatus]
    );

    const [searchTerm, setSearchTerm] = useState("");
    const deferredSearchTerm = useDeferredValue(searchTerm);
    const [periodFilter, setPeriodFilter] = useState<string>("cumulative");
    const [sortField, setSortField] = useState<
        "default" | "joinDate" | "customerName"
    >("default");
    const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
    const [productFilter, setProductFilter] = useState("");
    const [partnerFilter, setPartnerFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [paymentStatusFilter, setPaymentStatusFilter] = useState("");
    const [delinquencyFilter, setDelinquencyFilter] = useState("");
    const [cancelFilter, setCancelFilter] = useState("");
    const [paymentCountFilter, setPaymentCountFilter] = useState("");
    const [methodFilter, setMethodFilter] = useState("");
    const [refundFilter, setRefundFilter] = useState("");
    const [revivalFilter, setRevivalFilter] = useState("");
    const [activeStatFilter, setActiveStatFilter] = useState<string>("all");

    // 페이지네이션 (기본 50건씩 렌더링하여 대량 DOM 지연 방지)
    const [itemsPerPage, setItemsPerPage] = useState<number>(50);
    const [currentPage, setCurrentPage] = useState<number>(1);

    useEffect(() => {
        setCurrentPage(1);
    }, [
        deferredSearchTerm,
        periodFilter,
        productFilter,
        partnerFilter,
        statusFilter,
        paymentStatusFilter,
        methodFilter,
        cancelFilter,
        paymentCountFilter,
        refundFilter,
        revivalFilter,
        delinquencyFilter,
        activeStatFilter,
        sortField,
        sortOrder,
        itemsPerPage,
    ]);

    // O(1) 파트너 조회 맵
    const partnerLookup = useMemo(() => {
        const byPartnerId = new Map<string, Partner>();
        const byLoginId = new Map<string, Partner>();
        const byCustomUrl = new Map<string, Partner>();
        const byCompanyName = new Map<string, Partner>();
        const byCleanName = new Map<string, Partner>();

        for (const p of partners) {
            if (!p) continue;
            if (p.partnerId) byPartnerId.set(p.partnerId.trim(), p);
            if (p.loginId) byLoginId.set(p.loginId.trim(), p);
            if (p.customUrl) byCustomUrl.set(p.customUrl.trim(), p);
            if (p.companyName) {
                const trimmed = p.companyName.trim();
                byCompanyName.set(trimmed, p);
                const stripped = trimmed.replace(/\(주\)/g, "").trim();
                if (stripped) byCleanName.set(stripped, p);
            }
        }

        return {
            byPartnerId,
            byLoginId,
            byCustomUrl,
            byCompanyName,
            byCleanName,
        };
    }, [partners]);

    const allowedCompanyNames = useMemo(() => {
        if (isAdmin || !partnerId || !partners || partners.length === 0)
            return null;

        const currentP = partners.find(
            (p: any) =>
                p.partnerId === partnerId ||
                p.loginId === partnerId ||
                p.customUrl === partnerId
        );
        if (!currentP) return null;

        const allowed = new Set<string>();
        if (currentP.companyName) {
            const comp = currentP.companyName.trim();
            allowed.add(comp);
            const clean = comp.replace(/\(주\)/g, "").trim();
            if (clean) allowed.add(clean);
        }

        const findSubPartners = (parent: any) => {
            const pId = parent.partnerId;
            const pLogin = parent.loginId;
            const pComp = parent.companyName?.trim();
            const pCleanComp = pComp ? pComp.replace(/\(주\)/g, "").trim() : "";

            const subs = partners.filter((p: any) => {
                if (!p) return false;
                const matchParentId =
                    (pId && p.parentPartnerId === pId) ||
                    (pLogin && p.parentPartnerId === pLogin);
                const subParentName = p.parentPartnerName
                    ? p.parentPartnerName.trim()
                    : "";
                const subCleanName = subParentName.replace(/\(주\)/g, "").trim();

                const matchParentName =
                    (pComp &&
                        subParentName &&
                        (subParentName === pComp ||
                            subParentName.includes(pComp) ||
                            pComp.includes(subParentName))) ||
                    (pCleanComp &&
                        subCleanName &&
                        (subCleanName === pCleanComp ||
                            subCleanName.includes(pCleanComp) ||
                            pCleanComp.includes(subCleanName)));

                return matchParentId || matchParentName;
            });

            subs.forEach((sub: any) => {
                if (sub.companyName) {
                    const comp = sub.companyName.trim();
                    if (!allowed.has(comp)) {
                        allowed.add(comp);
                        const cleanSub = comp.replace(/\(주\)/g, "").trim();
                        if (cleanSub) allowed.add(cleanSub);
                        findSubPartners(sub);
                    }
                }
            });
        };

        findSubPartners(currentP);
        return Array.from(allowed);
    }, [isAdmin, partnerId, partners]);

    const allowedCompanyCleanEntries = useMemo(() => {
        if (!allowedCompanyNames || allowedCompanyNames.length === 0)
            return null;
        return allowedCompanyNames.map((allowed) => ({
            raw: allowed,
            clean: cleanCompanyName(allowed),
        }));
    }, [allowedCompanyNames]);

    const isAllowedPartnerName = useCallback(
        (candidate: string) => {
            if (!candidate || candidate === "-") return false;
            if (isAdmin) return true;
            if (!allowedCompanyCleanEntries) return true;

            const cleanCandidate = cleanCompanyName(candidate);
            for (let i = 0; i < allowedCompanyCleanEntries.length; i++) {
                const entry = allowedCompanyCleanEntries[i];
                if (
                    candidate === entry.raw ||
                    cleanCandidate === entry.clean ||
                    cleanCandidate.includes(entry.clean) ||
                    entry.clean.includes(cleanCandidate)
                ) {
                    return true;
                }
            }
            return false;
        },
        [isAdmin, allowedCompanyCleanEntries]
    );

    const applicationsBucketMap = useMemo(() => {
        if (!matchingApplications || matchingApplications.length === 0)
            return new Map<string, any[]>();
        return createApplicationBucketMap(matchingApplications);
    }, [matchingApplications]);

    // 모든 레코드에 대해 매칭·파트너명·검색키·정렬키를 단 1회만 사전 계산
    const enrichedRecords = useMemo(() => {
        if (!rawRecords) return undefined;

        const apps = matchingApplications || [];
        const hasApps = apps.length > 0;
        const {
            byPartnerId,
            byLoginId,
            byCustomUrl,
            byCompanyName,
            byCleanName,
        } = partnerLookup;

        const resolveDisplayPartnerName = (
            r: any,
            matched: boolean,
            mappedPartnerName: string
        ) => {
            if (
                matched &&
                mappedPartnerName &&
                mappedPartnerName !== "-" &&
                mappedPartnerName !== "라이프앤조이" &&
                isAllowedPartnerName(mappedPartnerName)
            ) {
                return mappedPartnerName;
            }

            if (
                r.partnerName &&
                r.partnerName !== "-" &&
                r.partnerName !== "라이프앤조이" &&
                isAllowedPartnerName(r.partnerName)
            ) {
                return r.partnerName;
            }

            const sub = (r.subCompany || "").trim();
            if (sub && sub !== "-" && sub !== "소속없음" && sub !== "본사") {
                const strippedSub = sub.replace(/\(주\)/g, "").trim();
                const found =
                    byCompanyName.get(sub) ||
                    byCleanName.get(strippedSub) ||
                    byLoginId.get(sub) ||
                    byPartnerId.get(sub);
                if (found && isAllowedPartnerName(found.companyName))
                    return found.companyName;
                if (isAllowedPartnerName(sub)) return sub;
            }

            const idNo = (r.idNo || "").trim();
            if (idNo && idNo !== "-") {
                const found = byLoginId.get(idNo) || byPartnerId.get(idNo);
                if (found && isAllowedPartnerName(found.companyName))
                    return found.companyName;
            }

            const b2b = (r.b2bCompany || "").trim();
            if (b2b && b2b !== "-") {
                const strippedB2b = b2b.replace(/\(주\)/g, "").trim();
                const found =
                    byCompanyName.get(b2b) || byCleanName.get(strippedB2b);
                if (found && isAllowedPartnerName(found.companyName))
                    return found.companyName;
            }

            if (
                matched &&
                mappedPartnerName &&
                mappedPartnerName !== "-" &&
                isAllowedPartnerName(mappedPartnerName)
            ) {
                return mappedPartnerName;
            }

            if (
                r.partnerName &&
                r.partnerName !== "-" &&
                isAllowedPartnerName(r.partnerName)
            ) {
                return r.partnerName;
            }

            return "라이프앤조이";
        };

        return rawRecords.map((r: any) => {
            let joinStatus = r.joinStatus || "";
            let paymentStatus =
                joinStatus.includes("해약") || joinStatus === "해약"
                    ? "해약처리"
                    : r.paymentStatus || "";
            const joinDate = normalizeDate(r.joinDate);
            const cleanName = (r.customerName || "").trim();
            const rawPhone = (r.phone || "").trim();

            let fullName = cleanName;
            let fullPhone = rawPhone;
            let birth = r.birth || "";
            let mappedPartnerName = "-";
            let matched = false;

            if (hasApps && cleanName) {
                const bestApp = findBestMatchingApplication(
                    { ...r, customerName: cleanName, phone: rawPhone, joinDate },
                    apps,
                    applicationsBucketMap
                );
                if (bestApp) {
                    let pName = bestApp.partnerName || "";
                    if (!pName && bestApp.partnerId) {
                        const pIdKey = bestApp.partnerId.trim();
                        const pObj =
                            byPartnerId.get(pIdKey) ||
                            byLoginId.get(pIdKey) ||
                            byCustomUrl.get(pIdKey);
                        if (pObj) pName = pObj.companyName;
                    }
                    fullName = bestApp.customerName || cleanName;
                    fullPhone = bestApp.customerPhone || rawPhone;
                    birth = bestApp.customerBirth || r.birth || "";
                    mappedPartnerName = pName || "-";
                    matched = true;

                    // 고객관리(applications)에서 <해약>으로 되어 있다면 엑셀 가입상태가 <가입> 등이라도 해약으로 반영
                    const appStatus = (bestApp.status || "").trim();
                    if (
                        appStatus.includes("해약") &&
                        !joinStatus.includes("해약") &&
                        !joinStatus.includes("철회") &&
                        !joinStatus.includes("대기")
                    ) {
                        joinStatus = "해약";
                        paymentStatus = "해약처리";
                    }
                }
            }

            const partnerName = resolveDisplayPartnerName(
                r,
                matched,
                mappedPartnerName
            );
            const displayBirth = birth || r.birth || "";
            const customerKey = `${fullName}_${displayBirth}_${fullPhone}`;
            const uniqueKey = `${fullName}_${fullPhone}`;
            const joinDateDigits = joinDate.replace(/[^0-9]/g, "");
            const isCancel = Boolean(
                joinStatus.includes("해약") ||
                    joinStatus.includes("철회") ||
                    (r.cancelStatus &&
                        r.cancelStatus !== "" &&
                        r.cancelStatus !== "-")
            );
            const isDelinquent =
                paymentStatus.includes("연체") ||
                paymentStatus.includes("미납");
            const modified = isRecordModified(r);

            let latestUpdatedAt = "";
            if (r.delinquencyResolveUpdatedAt && r.delinquencyResolveUpdatedAt > latestUpdatedAt) {
                latestUpdatedAt = r.delinquencyResolveUpdatedAt;
            }
            if (r.refundUpdatedAt && r.refundUpdatedAt > latestUpdatedAt) {
                latestUpdatedAt = r.refundUpdatedAt;
            }
            if (r.revivalUpdatedAt && r.revivalUpdatedAt > latestUpdatedAt) {
                latestUpdatedAt = r.revivalUpdatedAt;
            }

            const searchHaystack = `${fullName}\u0000${cleanName}\u0000${fullPhone}\u0000${rawPhone}\u0000${partnerName}\u0000${
                r.memberNo || ""
            }\u0000${r.idNo || ""}`.toLowerCase();

            return {
                ...r,
                joinStatus,
                paymentStatus,
                joinDate,
                joinYM: joinDate.substring(0, 6),
                joinYMD: joinDate.substring(0, 8),
                joinDateDigits,
                displayCustomerName: fullName,
                displayPhone: fullPhone,
                displayBirth,
                partnerName,
                customerKey,
                uniqueKey,
                paymentRank: getPaymentRank(paymentStatus),
                isCancel,
                isDelinquent,
                isModified: modified,
                latestUpdatedAt,
                searchHaystack,
            };
        });
    }, [
        rawRecords,
        matchingApplications,
        applicationsBucketMap,
        partnerLookup,
        isAllowedPartnerName,
    ]);

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        try {
            const formattedRecords = await parseRetentionExcelFile(
                file,
                normalizeDate
            );
            await uploadRetentionRecordsInChunks(
                formattedRecords,
                clearRecordsBatch,
                uploadRecords
            );
            alert(config.uploadSuccessMessage);
        } catch (error) {
            console.error(error);
            const message =
                error instanceof Error ? error.message : String(error);
            alert(`업로드 중 오류가 발생했습니다.\n(${message})`);
        } finally {
            setIsUploading(false);
            if (e.target) e.target.value = "";
        }
    };

    const periodFilteredRecords = useMemo(() => {
        if (!enrichedRecords) return [];
        const kstNow = new Date(
            new Date().getTime() + (new Date().getTimezoneOffset() + 540) * 60000
        );
        const formatYM = (d: Date) =>
            d.getFullYear().toString() +
            (d.getMonth() + 1).toString().padStart(2, "0");
        const formatYMD = (d: Date) =>
            formatYM(d) + d.getDate().toString().padStart(2, "0");

        const currentYearMonth = formatYM(kstNow);
        const todayYMD = formatYMD(kstNow);

        const yesterday = new Date(kstNow);
        yesterday.setDate(kstNow.getDate() - 1);
        const yesterdayYMD = formatYMD(yesterday);

        const prevDate = new Date(
            kstNow.getFullYear(),
            kstNow.getMonth() - 1,
            1
        );
        const prevYearMonth = formatYM(prevDate);

        let threeMonthsYM = "";
        if (periodFilter === "3months") {
            const d = new Date(kstNow);
            d.setMonth(kstNow.getMonth() - 3);
            threeMonthsYM = formatYM(d);
        }

        let oneYearAgoYM = "";
        if (periodFilter === "year") {
            const oneYearAgo = new Date(kstNow);
            oneYearAgo.setFullYear(kstNow.getFullYear() - 1);
            oneYearAgoYM = formatYM(oneYearAgo);
        }

        return enrichedRecords.filter((r: any) => {
            const joinSt = (r.joinStatus || "").trim();
            if (joinSt === "대기" || joinSt.includes("대기")) return false;

            if (periodFilter === "cumulative") return true;
            if (periodFilter === "today") return r.joinYMD === todayYMD;
            if (periodFilter === "yesterday") return r.joinYMD === yesterdayYMD;
            if (periodFilter === "current") return r.joinYM === currentYearMonth;
            if (periodFilter === "previous") return r.joinYM === prevYearMonth;
            if (periodFilter === "3months") return r.joinYM >= threeMonthsYM;
            if (periodFilter === "year") return r.joinYM >= oneYearAgoYM;
            return true;
        });
    }, [enrichedRecords, periodFilter]);

    // 단일 패스로 통계 계산 (중복 매칭 호출 0회)
    const displayStats = useMemo(() => {
        const totalKeys = new Set<string>();
        const normalKeys = new Set<string>();
        const delinquentKeys = new Set<string>();
        const cancelKeys = new Set<string>();

        let normalCount = 0;
        let delinquentCount = 0;
        let cancelCount = 0;
        let cardCount = 0;
        let cmsCount = 0;

        for (let i = 0; i < periodFilteredRecords.length; i++) {
            const r = periodFilteredRecords[i];
            totalKeys.add(r.uniqueKey);

            if (r.isCancel) {
                cancelCount++;
                cancelKeys.add(r.uniqueKey);
            } else if (r.isDelinquent) {
                delinquentCount++;
                delinquentKeys.add(r.uniqueKey);
            } else {
                normalCount++;
                normalKeys.add(r.uniqueKey);
            }

            const pm = r.paymentMethod || "";
            if (pm.includes("카드")) cardCount++;
            if (pm.toUpperCase().includes("CMS") || pm.includes("이체"))
                cmsCount++;
        }

        return {
            total: {
                count: periodFilteredRecords.length,
                unique: totalKeys.size,
            },
            normalPayment: { count: normalCount, unique: normalKeys.size },
            delinquent: { count: delinquentCount, unique: delinquentKeys.size },
            cancel: { count: cancelCount, unique: cancelKeys.size },
            cardCount,
            cmsCount,
        };
    }, [periodFilteredRecords]);

    // 단일 패스로 필터 옵션 추출 (enrichedRecords 변경 시에만 실행)
    const filterOptions = useMemo(() => {
        if (!enrichedRecords)
            return {
                products: [] as string[],
                partners: [] as string[],
                statuses: [] as string[],
                paymentStatuses: [] as string[],
                methods: [] as string[],
                cancelStatuses: [] as string[],
                paymentCounts: [] as number[],
            };

        const productSet = new Set<string>();
        const partnerSet = new Set<string>();
        const statusSet = new Set<string>();
        const paymentStatusSet = new Set<string>();
        const methodSet = new Set<string>();
        const cancelSet = new Set<string>();
        const countSet = new Set<number>();

        for (let i = 0; i < enrichedRecords.length; i++) {
            const r = enrichedRecords[i];
            if (r.productName) productSet.add(r.productName);
            if (r.partnerName && r.partnerName !== "-")
                partnerSet.add(r.partnerName);
            if (r.joinStatus) statusSet.add(r.joinStatus);
            if (r.paymentStatus) paymentStatusSet.add(r.paymentStatus);
            if (r.paymentMethod) methodSet.add(r.paymentMethod);
            if (r.cancelStatus && r.cancelStatus !== "-")
                cancelSet.add(r.cancelStatus);
            const cnt = Number(r.actualPaymentCount);
            if (!isNaN(cnt)) countSet.add(cnt);
        }

        return {
            products: Array.from(productSet).sort(),
            partners: Array.from(partnerSet).sort(),
            statuses: Array.from(statusSet).sort(),
            paymentStatuses: Array.from(paymentStatusSet).sort(
                (a, b) => getPaymentRank(a) - getPaymentRank(b)
            ),
            methods: Array.from(methodSet).sort(),
            cancelStatuses: Array.from(cancelSet).sort(),
            paymentCounts: Array.from(countSet).sort((a, b) => a - b),
        };
    }, [enrichedRecords]);

    // 검색/필터/정렬 (사전 계산된 필드만 사용하여 즉시 완료)
    const filteredRecords = useMemo(() => {
        const q = deferredSearchTerm.trim().toLowerCase();
        const paymentCountFilterStr =
            paymentCountFilter !== "" ? String(paymentCountFilter) : "";

        const result: any[] = [];
        for (let i = 0; i < periodFilteredRecords.length; i++) {
            const r = periodFilteredRecords[i];

            if (q && !r.searchHaystack.includes(q)) continue;
            if (productFilter && r.productName !== productFilter) continue;
            if (partnerFilter && r.partnerName !== partnerFilter) continue;
            if (statusFilter && r.joinStatus !== statusFilter) continue;
            if (paymentStatusFilter && r.paymentStatus !== paymentStatusFilter)
                continue;
            if (methodFilter && r.paymentMethod !== methodFilter) continue;
            if (cancelFilter && (r.cancelStatus || "-") !== cancelFilter)
                continue;
            if (
                paymentCountFilterStr &&
                String(r.actualPaymentCount) !== paymentCountFilterStr
            )
                continue;
            if (refundFilter && (r.refundStatus || "선택없음") !== refundFilter)
                continue;
            if (
                revivalFilter &&
                (r.revivalStatus || "선택없음") !== revivalFilter
            )
                continue;
            if (delinquencyFilter) {
                if (!r.isDelinquent) continue;
                const resolveStatus = r.delinquencyResolveStatus || "미해결";
                if (resolveStatus !== delinquencyFilter) continue;
            }

            if (activeStatFilter !== "all") {
                if (activeStatFilter === "normal") {
                    if (r.isCancel || r.isDelinquent) continue;
                } else if (activeStatFilter === "delinquent") {
                    if (r.isCancel || !r.isDelinquent) continue;
                } else if (activeStatFilter === "cancel") {
                    if (!r.isCancel) continue;
                }
            }

            result.push(r);
        }

        const groupsMap = new Map<string, any[]>();
        const groupKeysInOrder: string[] = [];

        for (let i = 0; i < result.length; i++) {
            const r = result[i];
            const key = r.customerKey;
            let list = groupsMap.get(key);
            if (!list) {
                list = [];
                groupsMap.set(key, list);
                groupKeysInOrder.push(key);
            }
            list.push(r);
        }

        const compareRecords = (a: any, b: any) => {
            if (sortField === "customerName") {
                const nameA = a.displayCustomerName || a.customerName || "";
                const nameB = b.displayCustomerName || b.customerName || "";
                const cmp = nameA.localeCompare(nameB, "ko-KR");
                if (cmp !== 0) return sortOrder === "asc" ? cmp : -cmp;
                return a.joinDateDigits.localeCompare(b.joinDateDigits);
            }

            if (sortField === "joinDate") {
                const cmp = a.joinDateDigits.localeCompare(b.joinDateDigits);
                if (cmp !== 0) return sortOrder === "asc" ? cmp : -cmp;
                if (a.paymentRank !== b.paymentRank)
                    return a.paymentRank - b.paymentRank;
                const nameA = a.displayCustomerName || a.customerName || "";
                const nameB = b.displayCustomerName || b.customerName || "";
                return nameA.localeCompare(nameB, "ko-KR");
            }

            if (a.paymentRank !== b.paymentRank)
                return a.paymentRank - b.paymentRank;

            const dateCmp = a.joinDateDigits.localeCompare(b.joinDateDigits);
            if (dateCmp !== 0) return dateCmp;

            const nameA = a.displayCustomerName || a.customerName || "";
            const nameB = b.displayCustomerName || b.customerName || "";
            return nameA.localeCompare(nameB, "ko-KR");
        };

        const customerGroups = groupKeysInOrder.map((key) => {
            const recs = groupsMap.get(key)!;
            if (recs.length > 1) {
                recs.sort((a, b) =>
                    a.joinDateDigits.localeCompare(b.joinDateDigits)
                );
            }

            let isModified = false;
            let latestUpdatedAt = "";
            for (let i = 0; i < recs.length; i++) {
                const r = recs[i];
                if (r.isModified) isModified = true;
                if (r.latestUpdatedAt && r.latestUpdatedAt > latestUpdatedAt) {
                    latestUpdatedAt = r.latestUpdatedAt;
                }
            }

            return {
                key,
                records: recs,
                isModified,
                latestUpdatedAt,
            };
        });

        customerGroups.sort((gA, gB) => {
            if (gA.isModified && !gB.isModified) return -1;
            if (!gA.isModified && gB.isModified) return 1;

            if (gA.isModified && gB.isModified) {
                if (
                    gA.latestUpdatedAt &&
                    gB.latestUpdatedAt &&
                    gA.latestUpdatedAt !== gB.latestUpdatedAt
                ) {
                    return gB.latestUpdatedAt.localeCompare(gA.latestUpdatedAt);
                }
            }

            return compareRecords(gA.records[0], gB.records[0]);
        });

        const sortedRecords: any[] = [];
        for (let i = 0; i < customerGroups.length; i++) {
            const g = customerGroups[i];
            for (let j = 0; j < g.records.length; j++) {
                sortedRecords.push({
                    ...g.records[j],
                    isCustomerModified: g.isModified,
                });
            }
        }

        return sortedRecords;
    }, [
        periodFilteredRecords,
        deferredSearchTerm,
        productFilter,
        partnerFilter,
        statusFilter,
        paymentStatusFilter,
        methodFilter,
        cancelFilter,
        paymentCountFilter,
        refundFilter,
        revivalFilter,
        delinquencyFilter,
        sortField,
        sortOrder,
        activeStatFilter,
    ]);

    const groupedData = useMemo(() => {
        const counts: Record<string, number> = {};
        const groupColors: Record<string, string> = {};
        let colorIdx = 0;
        const colorList = ["bg-[#f8fafd]", "bg-white"];
        let uniqueCount = 0;

        for (let i = 0; i < filteredRecords.length; i++) {
            const key = filteredRecords[i].customerKey;
            if (!counts[key]) {
                counts[key] = 1;
                groupColors[key] = colorList[colorIdx % colorList.length];
                colorIdx++;
                uniqueCount++;
            } else {
                counts[key]++;
            }
        }

        return { counts, groupColors, uniqueCount };
    }, [filteredRecords]);

    const totalPages = useMemo(() => {
        if (itemsPerPage <= 0) return 1;
        return Math.max(1, Math.ceil(filteredRecords.length / itemsPerPage));
    }, [filteredRecords.length, itemsPerPage]);

    const safeCurrentPage = Math.min(currentPage, totalPages);

    const visibleRecords = useMemo(() => {
        if (itemsPerPage <= 0) return filteredRecords;
        const start = (safeCurrentPage - 1) * itemsPerPage;
        return filteredRecords.slice(start, start + itemsPerPage);
    }, [filteredRecords, itemsPerPage, safeCurrentPage]);

    const pageStartIndex =
        itemsPerPage <= 0 ? 0 : (safeCurrentPage - 1) * itemsPerPage;

    const handleDownloadExcel = async () => {
        if (filteredRecords.length === 0) {
            alert("다운로드할 데이터가 없습니다.");
            return;
        }
        if (isDownloading) return;

        setIsDownloading(true);
        try {
            await new Promise((resolve) => setTimeout(resolve, 100));

            const dataToExport = filteredRecords.map((r: any) => ({
                가입일자: formatDateForDisplay(r.joinDate),
                파트너사명: r.partnerName,
                고객명: r.displayCustomerName,
                생년월일: r.displayBirth || r.birth || "-",
                휴대전화: r.displayPhone,
                가입상품: r.productName,
                가입상태: r.joinStatus,
                납입상태: r.paymentStatus,
                연체해결: r.isDelinquent
                    ? r.delinquencyResolveStatus || "미해결"
                    : "-",
                납입방법: r.paymentMethod,
                해약처리: r.cancelStatus,
                실납입회차: r.actualPaymentCount,
                이체일자: r.transferDate || "-",
                환수여부: r.refundStatus || "선택없음",
                부활여부: r.revivalStatus || "선택없음",
            }));

            const worksheet = XLSX.utils.json_to_sheet(dataToExport);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                config.excelSheetName
            );

            worksheet["!cols"] = [
                { wch: 12 },
                { wch: 15 },
                { wch: 12 },
                { wch: 12 },
                { wch: 15 },
                { wch: 20 },
                { wch: 10 },
                { wch: 10 },
                { wch: 10 },
                { wch: 10 },
                { wch: 12 },
                { wch: 10 },
                { wch: 12 },
                { wch: 10 },
                { wch: 10 },
            ];

            XLSX.writeFile(
                workbook,
                `${config.excelFilePrefix}_${
                    new Date().toISOString().split("T")[0]
                }.xlsx`
            );
        } catch (error) {
            console.error("Excel download error:", error);
            alert("다운로드 중 오류가 발생했습니다.");
        } finally {
            setIsDownloading(false);
        }
    };

    if (!enrichedRecords) {
        return (
            <div className="adm-panel p-14 text-center text-xs font-semibold text-[#788699]">
                데이터를 불러오는 중...
            </div>
        );
    }

    const hasSubFilter = Boolean(
        productFilter ||
            partnerFilter ||
            statusFilter ||
            paymentStatusFilter ||
            methodFilter ||
            cancelFilter ||
            paymentCountFilter ||
            refundFilter ||
            revivalFilter ||
            delinquencyFilter ||
            activeStatFilter !== "all" ||
            searchTerm
    );

    const resetAllFilters = () => {
        setSearchTerm("");
        setProductFilter("");
        setPartnerFilter("");
        setStatusFilter("");
        setPaymentStatusFilter("");
        setMethodFilter("");
        setCancelFilter("");
        setPaymentCountFilter("");
        setRefundFilter("");
        setRevivalFilter("");
        setDelinquencyFilter("");
        setSortField("default");
        setSortOrder("asc");
        setActiveStatFilter("all");
        setCurrentPage(1);
    };

    return (
        <div className="space-y-4">
            {/* 상단 페이지 헤딩 */}
            <section className="adm-page-heading">
                <div>
                    <div className="adm-eyebrow">{config.eyebrow}</div>
                    <h1>{config.title}</h1>
                    <p>
                        {config.description} (조회 고객{" "}
                        <strong className="text-[#163a6b]">
                            {groupedData.uniqueCount.toLocaleString()}
                        </strong>
                        명 / {filteredRecords.length.toLocaleString()}건)
                    </p>
                </div>

                <div className="adm-heading-buttons">
                    <button
                        type="button"
                        onClick={handleDownloadExcel}
                        disabled={isDownloading}
                        className="adm-btn"
                    >
                        <AdminIcon name="download" />
                        <span>
                            {isDownloading ? "준비 중..." : "엑셀 다운로드"}
                        </span>
                    </button>

                    {isAdmin && (
                        <label
                            className={`adm-btn primary ${
                                isUploading
                                    ? "opacity-50 pointer-events-none"
                                    : ""
                            }`}
                        >
                            <AdminIcon name="upload" />
                            <span>
                                {isUploading
                                    ? "업로드 중..."
                                    : "납입 내역 업로드"}
                            </span>
                            <input
                                type="file"
                                accept=".xls,.xlsx"
                                onChange={handleFileUpload}
                                className="hidden"
                            />
                        </label>
                    )}
                </div>
            </section>

            {/* 핵심 지표 4개 카드 */}
            <div className="adm-metrics-grid">
                <article
                    onClick={() => setActiveStatFilter("all")}
                    className={`adm-metric !py-4 cursor-pointer ${
                        activeStatFilter === "all"
                            ? "!border-[#163a6b] ring-2 ring-[#163a6b]/15"
                            : ""
                    }`}
                >
                    <div className="adm-metric-head">
                        <span>확인 대상 고객</span>
                        <span className="adm-metric-icon">
                            <AdminIcon name="users" />
                        </span>
                    </div>
                    <div className="adm-metric-value !text-[26px] !my-2">
                        {displayStats.total.unique.toLocaleString()}
                        <span>
                            명 ({displayStats.total.count.toLocaleString()}건)
                        </span>
                    </div>
                    <div className="adm-metric-foot">
                        <span className="adm-metric-trend">
                            {config.totalCardTrend}
                        </span>
                        <span>
                            카드 {displayStats.cardCount} · CMS{" "}
                            {displayStats.cmsCount}
                        </span>
                    </div>
                </article>

                <article
                    onClick={() => setActiveStatFilter("normal")}
                    className={`adm-metric !py-4 cursor-pointer ${
                        activeStatFilter === "normal"
                            ? "!border-[#163a6b] ring-2 ring-[#163a6b]/15"
                            : ""
                    }`}
                >
                    <div className="adm-metric-head">
                        <span>정상 납입</span>
                        <span className="adm-metric-icon">
                            <AdminIcon name="check-circle" />
                        </span>
                    </div>
                    <div className="adm-metric-value !text-[26px] !my-2">
                        {displayStats.normalPayment.unique.toLocaleString()}
                        <span>
                            명 (
                            {displayStats.normalPayment.count.toLocaleString()}
                            건)
                        </span>
                    </div>
                    <div className="adm-metric-foot">
                        <span className="adm-metric-trend">납입 확인</span>
                        <span>정상 유지 계약</span>
                    </div>
                </article>

                <article
                    onClick={() => setActiveStatFilter("delinquent")}
                    className={`adm-metric !py-4 cursor-pointer ${
                        activeStatFilter === "delinquent"
                            ? "!border-[#163a6b] ring-2 ring-[#163a6b]/15"
                            : ""
                    }`}
                >
                    <div className="adm-metric-head">
                        <span>연체 확인 필요</span>
                        <span className="adm-metric-icon">
                            <AdminIcon name="clock" />
                        </span>
                    </div>
                    <div className="adm-metric-value !text-[26px] !my-2">
                        {displayStats.delinquent.unique.toLocaleString()}
                        <span>
                            명 ({displayStats.delinquent.count.toLocaleString()}
                            건)
                        </span>
                    </div>
                    <div className="adm-metric-foot">
                        <span className="adm-metric-trend warning">
                            후속 상담
                        </span>
                        <span>연체 · 당월미납 포함</span>
                    </div>
                </article>

                <article
                    onClick={() => setActiveStatFilter("cancel")}
                    className={`adm-metric !py-4 cursor-pointer ${
                        activeStatFilter === "cancel"
                            ? "!border-[#163a6b] ring-2 ring-[#163a6b]/15"
                            : ""
                    }`}
                >
                    <div className="adm-metric-head">
                        <span>해약 · 철회</span>
                        <span className="adm-metric-icon">
                            <AdminIcon name="file" />
                        </span>
                    </div>
                    <div className="adm-metric-value !text-[26px] !my-2">
                        {displayStats.cancel.unique.toLocaleString()}
                        <span>
                            명 ({displayStats.cancel.count.toLocaleString()}건)
                        </span>
                    </div>
                    <div className="adm-metric-foot">
                        <span className="adm-metric-trend">계약 종료</span>
                        <span>해약 및 청약철회</span>
                    </div>
                </article>
            </div>

            {/* 안내 노트 바 */}
            <div className="adm-section-note !my-0">
                <AdminIcon name="info" />
                <span>
                    <strong>&quot;당월미납&quot;은 연체가 아닙니다.</strong> 단,
                    고객별 이체일자가 지난 날짜 기준 &quot;당월미납&quot;은
                    당월연체에 해당합니다.
                </span>
            </div>

            {/* 통합 연체 관리 패널 */}
            <section className="adm-panel">
                {/* 상태 언더라인 탭 */}
                <div className="adm-tabs">
                    {[
                        {
                            id: "all",
                            label: "전체 고객",
                            count: displayStats.total.count,
                        },
                        {
                            id: "delinquent",
                            label: "연체 · 미납 확인 필요",
                            count: displayStats.delinquent.count,
                        },
                        {
                            id: "normal",
                            label: "정상 납입",
                            count: displayStats.normalPayment.count,
                        },
                        {
                            id: "cancel",
                            label: "해약 · 철회",
                            count: displayStats.cancel.count,
                        },
                    ].map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveStatFilter(t.id)}
                            className={`adm-tab ${
                                activeStatFilter === t.id ? "active" : ""
                            }`}
                        >
                            <span>{t.label}</span>
                            <span className="adm-tab-count">{t.count}</span>
                        </button>
                    ))}
                </div>

                {/* 필터 툴바 */}
                <div className="adm-filter-bar">
                    <label className="adm-search-field">
                        <AdminIcon name="search" />
                        <input
                            type="text"
                            placeholder="파트너사명, 고객명, 연락처, 회원번호 검색"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </label>

                    <div className="adm-segmented">
                        {[
                            { id: "cumulative", label: "누적 전체" },
                            { id: "today", label: "당일" },
                            { id: "yesterday", label: "전일" },
                            { id: "current", label: "당월" },
                            { id: "previous", label: "전월" },
                            { id: "3months", label: "3개월" },
                            { id: "year", label: "1년" },
                        ].map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => setPeriodFilter(p.id)}
                                className={
                                    periodFilter === p.id ? "active" : ""
                                }
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>

                    <select
                        value={productFilter}
                        onChange={(e) => setProductFilter(e.target.value)}
                        className="adm-select"
                    >
                        <option value="">가입상품 전체</option>
                        {filterOptions.products.map((p) => (
                            <option key={p} value={p}>
                                {p}
                            </option>
                        ))}
                    </select>

                    {(isAdmin ||
                        (allowedCompanyNames &&
                            allowedCompanyNames.length > 1)) && (
                        <select
                            value={partnerFilter}
                            onChange={(e) => setPartnerFilter(e.target.value)}
                            className="adm-select"
                        >
                            <option value="">파트너사 전체</option>
                            {filterOptions.partners.map((p) => (
                                <option key={p} value={p}>
                                    {p}
                                </option>
                            ))}
                        </select>
                    )}

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="adm-select"
                    >
                        <option value="">가입상태 전체</option>
                        {filterOptions.statuses.map((s) => (
                            <option key={s} value={s}>
                                {s}
                            </option>
                        ))}
                    </select>

                    <select
                        value={paymentStatusFilter}
                        onChange={(e) => setPaymentStatusFilter(e.target.value)}
                        className="adm-select"
                    >
                        <option value="">납입상태 전체</option>
                        {filterOptions.paymentStatuses.map((p) => (
                            <option key={p} value={p}>
                                {p}
                            </option>
                        ))}
                    </select>

                    <select
                        value={methodFilter}
                        onChange={(e) => setMethodFilter(e.target.value)}
                        className="adm-select"
                    >
                        <option value="">납입방법 전체</option>
                        {filterOptions.methods.map((m) => (
                            <option key={m} value={m}>
                                {m}
                            </option>
                        ))}
                    </select>

                    <select
                        value={delinquencyFilter}
                        onChange={(e) => setDelinquencyFilter(e.target.value)}
                        className="adm-select"
                    >
                        <option value="">연체해결 전체</option>
                        <option value="미해결">미해결</option>
                        <option value="해결함">해결함</option>
                    </select>

                    <select
                        value={cancelFilter}
                        onChange={(e) => setCancelFilter(e.target.value)}
                        className="adm-select"
                    >
                        <option value="">해약처리 전체</option>
                        {filterOptions.cancelStatuses.map((c) => (
                            <option key={c} value={c}>
                                {c}
                            </option>
                        ))}
                    </select>

                    <select
                        value={paymentCountFilter}
                        onChange={(e) => setPaymentCountFilter(e.target.value)}
                        className="adm-select"
                    >
                        <option value="">실납입회차 전체</option>
                        {filterOptions.paymentCounts.map((cnt) => (
                            <option key={cnt} value={cnt}>
                                {cnt}회
                            </option>
                        ))}
                    </select>

                    <select
                        value={refundFilter}
                        onChange={(e) => setRefundFilter(e.target.value)}
                        className="adm-select"
                    >
                        <option value="">환수여부 전체</option>
                        {REFUND_OPTIONS.map((r) => (
                            <option key={r} value={r}>
                                {r}
                            </option>
                        ))}
                    </select>

                    <select
                        value={revivalFilter}
                        onChange={(e) => setRevivalFilter(e.target.value)}
                        className="adm-select"
                    >
                        <option value="">부활여부 전체</option>
                        {REVIVAL_OPTIONS.map((v) => (
                            <option key={v} value={v}>
                                {v}
                            </option>
                        ))}
                    </select>

                    <select
                        value={itemsPerPage}
                        onChange={(e) =>
                            setItemsPerPage(Number(e.target.value))
                        }
                        className="adm-select"
                        aria-label="페이지당 표시 건수"
                    >
                        {PAGE_SIZE_OPTIONS.map((size) => (
                            <option key={size} value={size}>
                                {size === 0 ? "전체 보기" : `${size}건씩 보기`}
                            </option>
                        ))}
                    </select>

                    {hasSubFilter && (
                        <button
                            type="button"
                            onClick={resetAllFilters}
                            className="adm-btn small"
                        >
                            <AdminIcon name="refresh" />
                            <span>필터 초기화</span>
                        </button>
                    )}

                    <div className="adm-filter-end">
                        <span>
                            조회 고객{" "}
                            <strong className="text-[#163a6b]">
                                {groupedData.uniqueCount.toLocaleString()}
                            </strong>
                            명 ({filteredRecords.length.toLocaleString()}건)
                        </span>
                    </div>
                </div>

                {/* 데이터 테이블 */}
                <div className="adm-table-scroll max-h-[680px] overflow-y-auto">
                    <table className="adm-table">
                        <thead className="sticky top-0 z-20">
                            <tr>
                                <th
                                    className="cursor-pointer hover:text-[#163a6b]"
                                    onClick={() => {
                                        if (sortField === "joinDate") {
                                            setSortOrder((prev) =>
                                                prev === "asc" ? "desc" : "asc"
                                            );
                                        } else {
                                            setSortField("joinDate");
                                            setSortOrder("asc");
                                        }
                                    }}
                                >
                                    가입일자{" "}
                                    {sortField === "joinDate"
                                        ? sortOrder === "asc"
                                            ? "▲"
                                            : "▼"
                                        : "↕"}
                                </th>
                                <th>파트너사</th>
                                <th
                                    className="cursor-pointer hover:text-[#163a6b]"
                                    onClick={() => {
                                        if (sortField === "customerName") {
                                            setSortOrder((prev) =>
                                                prev === "asc" ? "desc" : "asc"
                                            );
                                        } else {
                                            setSortField("customerName");
                                            setSortOrder("asc");
                                        }
                                    }}
                                >
                                    고객명{" "}
                                    {sortField === "customerName"
                                        ? sortOrder === "asc"
                                            ? "▲"
                                            : "▼"
                                        : "↕"}
                                </th>
                                <th>생년월일</th>
                                <th>휴대전화</th>
                                <th>가입상품</th>
                                <th className="text-center">가입상태</th>
                                <th className="text-center">납입상태</th>
                                <th className="text-center">연체해결</th>
                                <th className="text-center">납입방법</th>
                                <th className="text-center">해약처리</th>
                                <th className="text-center">실납입회차</th>
                                <th className="text-center">이체일자</th>
                                <th className="text-center">환수 여부</th>
                                <th className="text-center">부활 여부</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleRecords.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={15}
                                        className="py-16 text-center text-xs text-[#788699]"
                                    >
                                        조회된 데이터가 없습니다.
                                    </td>
                                </tr>
                            ) : (
                                visibleRecords.map((r: any, idx: number) => {
                                    const globalIdx = pageStartIndex + idx;
                                    const customerKey = r.customerKey;
                                    const groupBg =
                                        groupedData.groupColors[customerKey] ||
                                        "";
                                    const groupCount =
                                        groupedData.counts[customerKey];
                                    const isDuplicate = groupCount > 1;

                                    let isFirstInGroup = false;
                                    let isLastInGroup = false;

                                    if (isDuplicate) {
                                        const prevRecord =
                                            globalIdx > 0
                                                ? filteredRecords[globalIdx - 1]
                                                : null;
                                        isFirstInGroup =
                                            !prevRecord ||
                                            prevRecord.customerKey !==
                                                customerKey;

                                        const nextRecord =
                                            globalIdx <
                                            filteredRecords.length - 1
                                                ? filteredRecords[globalIdx + 1]
                                                : null;
                                        isLastInGroup =
                                            !nextRecord ||
                                            nextRecord.customerKey !==
                                                customerKey;
                                    }

                                    return (
                                        <tr
                                            key={r._id || globalIdx}
                                            className={groupBg}
                                        >
                                            <td className="relative tabular-nums text-xs text-[#5a6b82]">
                                                {isDuplicate && (
                                                    <div className="absolute left-1 top-0 bottom-0 w-3 flex items-center justify-center">
                                                        <div
                                                            className={`w-[2px] bg-[#163a6b]/40 h-full relative ${
                                                                isFirstInGroup
                                                                    ? "mt-3 h-[calc(100%-0.75rem)]"
                                                                    : ""
                                                            } ${
                                                                isLastInGroup
                                                                    ? "mb-3 h-[calc(100%-0.75rem)]"
                                                                    : ""
                                                            }`}
                                                        />
                                                    </div>
                                                )}
                                                <div className="flex items-center gap-1.5">
                                                    {r.isCustomerModified && (
                                                        <span
                                                            className="w-1.5 h-1.5 rounded-full bg-[#c96453] shrink-0"
                                                            title="수정된 고객"
                                                        />
                                                    )}
                                                    <span>
                                                        {formatDateForDisplay(
                                                            r.joinDate
                                                        )}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="font-bold text-[#163a6b] text-xs">
                                                {r.partnerName}
                                            </td>
                                            <td>
                                                <div className="adm-person">
                                                    <span className="adm-person-circle">
                                                        {(
                                                            r.displayCustomerName ||
                                                            "고"
                                                        ).charAt(0)}
                                                    </span>
                                                    <strong>
                                                        {r.displayCustomerName}
                                                    </strong>
                                                </div>
                                            </td>
                                            <td className="text-xs text-[#788699] tabular-nums">
                                                {r.displayBirth ||
                                                    r.birth ||
                                                    "-"}
                                            </td>
                                            <td className="text-xs text-[#3b495c] tabular-nums">
                                                {r.displayPhone}
                                            </td>
                                            <td className="text-xs font-semibold text-[#162438]">
                                                {r.productName}
                                            </td>
                                            <td className="text-center">
                                                <span
                                                    className={`adm-pill ${
                                                        r.joinStatus.includes(
                                                            "정상"
                                                        )
                                                            ? "green"
                                                            : r.joinStatus.includes(
                                                                  "해약"
                                                              ) ||
                                                              r.joinStatus.includes(
                                                                  "철회"
                                                              )
                                                            ? "gray"
                                                            : "blue"
                                                    }`}
                                                >
                                                    {r.joinStatus}
                                                </span>
                                            </td>
                                            <td className="text-center">
                                                <span
                                                    className={`adm-pill ${
                                                        r.paymentStatus.includes(
                                                            "정상"
                                                        )
                                                            ? "green"
                                                            : r.paymentStatus.includes(
                                                                  "연체"
                                                              )
                                                            ? "red"
                                                            : r.paymentStatus.includes(
                                                                  "미납"
                                                              )
                                                            ? "orange"
                                                            : "gray"
                                                    }`}
                                                >
                                                    {r.paymentStatus || "-"}
                                                </span>
                                            </td>
                                            <td className="text-center">
                                                {r.isDelinquent ? (
                                                    updatingMap[
                                                        `${r._id}_delinquencyResolveStatus`
                                                    ] ? (
                                                        <span className="adm-pill orange">
                                                            처리중...
                                                        </span>
                                                    ) : (
                                                        <div className="inline-flex flex-col items-center">
                                                            <select
                                                                value={
                                                                    r.delinquencyResolveStatus ||
                                                                    "미해결"
                                                                }
                                                                onChange={(e) =>
                                                                    handleStatusUpdate(
                                                                        r._id,
                                                                        "delinquencyResolveStatus",
                                                                        e.target
                                                                            .value
                                                                    )
                                                                }
                                                                className={`adm-select !min-h-[28px] !py-0.5 !px-2 !text-[11px] font-bold ${
                                                                    (r.delinquencyResolveStatus ||
                                                                        "미해결") ===
                                                                    "해결함"
                                                                        ? "!bg-[#e8effa] !text-[#163a6b] !border-[#d4e1f4]"
                                                                        : "!bg-[#faf0df] !text-[#9e7029] !border-[#ead7b7]"
                                                                }`}
                                                            >
                                                                <option value="미해결">
                                                                    미해결
                                                                </option>
                                                                <option value="해결함">
                                                                    해결함
                                                                </option>
                                                            </select>
                                                            {r.delinquencyResolveUpdatedAt && (
                                                                <span className="text-[9px] text-[#788699] mt-0.5 tabular-nums">
                                                                    {
                                                                        r.delinquencyResolveUpdatedAt
                                                                    }
                                                                </span>
                                                            )}
                                                        </div>
                                                    )
                                                ) : (
                                                    <span className="text-xs text-[#8b9cb3]">
                                                        -
                                                    </span>
                                                )}
                                            </td>
                                            <td className="text-center text-xs text-[#5a6b82]">
                                                {r.paymentMethod}
                                            </td>
                                            <td className="text-center text-xs text-[#ad6654]">
                                                {r.cancelStatus || "-"}
                                            </td>
                                            <td className="text-center font-bold text-[#162438] tabular-nums">
                                                {r.actualPaymentCount}회
                                            </td>
                                            <td className="text-center text-xs text-[#5a6b82] tabular-nums">
                                                {formatTransferDateForDisplay(
                                                    r.transferDate
                                                )}
                                            </td>
                                            <td className="text-center">
                                                {updatingMap[
                                                    `${r._id}_refundStatus`
                                                ] ? (
                                                    <span className="adm-pill gray">
                                                        처리중...
                                                    </span>
                                                ) : (
                                                    <div className="inline-flex flex-col items-center">
                                                        <select
                                                            value={
                                                                r.refundStatus ||
                                                                "선택없음"
                                                            }
                                                            onChange={(e) =>
                                                                handleStatusUpdate(
                                                                    r._id,
                                                                    "refundStatus",
                                                                    e.target
                                                                        .value
                                                                )
                                                            }
                                                            className={`adm-select !min-h-[28px] !py-0.5 !px-2 !text-[11px] font-semibold ${
                                                                r.refundStatus &&
                                                                r.refundStatus !==
                                                                    "선택없음"
                                                                    ? "!bg-[#e4ecf8] !text-[#163a6b] !border-[#c2dad0] font-bold"
                                                                    : ""
                                                            }`}
                                                        >
                                                            {REFUND_OPTIONS.map(
                                                                (opt) => (
                                                                    <option
                                                                        key={
                                                                            opt
                                                                        }
                                                                        value={
                                                                            opt
                                                                        }
                                                                    >
                                                                        {opt}
                                                                    </option>
                                                                )
                                                            )}
                                                        </select>
                                                        {r.refundUpdatedAt && (
                                                            <span className="text-[9px] text-[#788699] mt-0.5 tabular-nums">
                                                                {
                                                                    r.refundUpdatedAt
                                                                }
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="text-center">
                                                {updatingMap[
                                                    `${r._id}_revivalStatus`
                                                ] ? (
                                                    <span className="adm-pill gray">
                                                        처리중...
                                                    </span>
                                                ) : (
                                                    <div className="inline-flex flex-col items-center">
                                                        <select
                                                            value={
                                                                r.revivalStatus ||
                                                                "선택없음"
                                                            }
                                                            onChange={(e) =>
                                                                handleStatusUpdate(
                                                                    r._id,
                                                                    "revivalStatus",
                                                                    e.target
                                                                        .value
                                                                )
                                                            }
                                                            className={`adm-select !min-h-[28px] !py-0.5 !px-2 !text-[11px] font-semibold ${
                                                                r.revivalStatus ===
                                                                "부활완료"
                                                                    ? "!bg-[#e8effa] !text-[#163a6b] !border-[#d4e1f4] font-bold"
                                                                    : r.revivalStatus ===
                                                                      "부활예정"
                                                                    ? "!bg-[#eaf1f7] !text-[#446b88] !border-[#c6d8e8] font-bold"
                                                                    : r.revivalStatus ===
                                                                      "취소"
                                                                    ? "!bg-[#faeae5] !text-[#ad6654] !border-[#ead5cf] font-bold"
                                                                    : ""
                                                            }`}
                                                        >
                                                            {REVIVAL_OPTIONS.map(
                                                                (opt) => (
                                                                    <option
                                                                        key={
                                                                            opt
                                                                        }
                                                                        value={
                                                                            opt
                                                                        }
                                                                    >
                                                                        {opt}
                                                                    </option>
                                                                )
                                                            )}
                                                        </select>
                                                        {r.revivalUpdatedAt && (
                                                            <span className="text-[9px] text-[#788699] mt-0.5 tabular-nums">
                                                                {
                                                                    r.revivalUpdatedAt
                                                                }
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* 하단 요약 및 페이지네이션 */}
                <div className="adm-table-foot">
                    <span>
                        총{" "}
                        <strong className="text-[#163a6b]">
                            {groupedData.uniqueCount.toLocaleString()}
                        </strong>
                        명 · {filteredRecords.length.toLocaleString()}건 중{" "}
                        {filteredRecords.length > 0
                            ? `${pageStartIndex + 1}–${
                                  pageStartIndex + visibleRecords.length
                              }`
                            : "0"}
                        건 표시 · 동일 고객 다구좌는 좌측 세로선으로 묶여 표시됩니다.
                    </span>

                    {totalPages > 1 && (
                        <div className="adm-pagination">
                            <button
                                type="button"
                                onClick={() => setCurrentPage(1)}
                                disabled={safeCurrentPage === 1}
                                aria-label="첫 페이지"
                            >
                                «
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    setCurrentPage((prev) =>
                                        Math.max(1, prev - 1)
                                    )
                                }
                                disabled={safeCurrentPage === 1}
                                aria-label="이전 페이지"
                            >
                                ‹
                            </button>
                            {Array.from(
                                { length: Math.min(5, totalPages) },
                                (_, i) => {
                                    let pageNum: number;
                                    if (totalPages <= 5) {
                                        pageNum = i + 1;
                                    } else if (safeCurrentPage <= 3) {
                                        pageNum = i + 1;
                                    } else if (
                                        safeCurrentPage >=
                                        totalPages - 2
                                    ) {
                                        pageNum = totalPages - 4 + i;
                                    } else {
                                        pageNum = safeCurrentPage - 2 + i;
                                    }
                                    return (
                                        <button
                                            key={pageNum}
                                            type="button"
                                            onClick={() =>
                                                setCurrentPage(pageNum)
                                            }
                                            className={
                                                safeCurrentPage === pageNum
                                                    ? "active"
                                                    : ""
                                            }
                                        >
                                            {pageNum}
                                        </button>
                                    );
                                }
                            )}
                            <button
                                type="button"
                                onClick={() =>
                                    setCurrentPage((prev) =>
                                        Math.min(totalPages, prev + 1)
                                    )
                                }
                                disabled={safeCurrentPage === totalPages}
                                aria-label="다음 페이지"
                            >
                                ›
                            </button>
                            <button
                                type="button"
                                onClick={() => setCurrentPage(totalPages)}
                                disabled={safeCurrentPage === totalPages}
                                aria-label="마지막 페이지"
                            >
                                »
                            </button>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}
