"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Application } from "@/lib/types";
import AdminDrawer from "./AdminDrawer";
import { AdminIcon } from "./AdminIcons";
import {
    maskPhoneForSheet,
    isValidMaskedPhone,
    resolveTargetSheetName,
    resolveSalesChannel,
    resolveSalesPerson,
    extractSlotCountNumber,
    normalizeSheetDate,
    getKSTToday,
    isHappy450ForSheet,
    ChannelMappingRule,
} from "@/lib/googleSheetsUtils";
import {
    getStoredGoogleSheetsToken,
    requestGoogleSheetsToken,
} from "@/utils/googleSheetsAuth";

interface GoogleSheetRegisterModalProps {
    isOpen: boolean;
    onClose: () => void;
    applications: Application[];
    defaultTargetApp?: Application | null;
    onSuccess?: () => void;
}

interface EditableRow {
    applicationNo: string;
    customerName: string;
    rawPhone: string;
    maskedPhone: string;
    applicationDate: string;
    channelName: string;
    recruiterName: string;
    appliedSlots: string;
    salesPerson: string;
    sheetName: string;
    appliance: string;
    preferredTime: string;
    remarks: string;
    alreadyRegisteredSheet?: string;
    alreadyRegisteredRow?: number;
}

export default function GoogleSheetRegisterModal({
    isOpen,
    onClose,
    applications,
    defaultTargetApp = null,
    onSuccess,
}: GoogleSheetRegisterModalProps) {
    const sheetConfig = useQuery(api.googleSheets.getSheetConfig);
    const smsSettings = useQuery(api.sms.getSmsSettings, {});
    const channelSetting = useQuery(api.settings.getSetting, {
        key: "lifejoy_channel_mappings",
    });
    const markRegistered = useMutation(api.googleSheets.markApplicationSheetRegistered);

    const effectiveClientId = (
        sheetConfig?.oauthClientId ||
        smsSettings?.googleContacts?.clientId ||
        ""
    ).trim();
    const targetEmail = sheetConfig?.targetEmail || "lifenjoy0296@gmail.com";

    const channelMappings: ChannelMappingRule[] = useMemo(() => {
        if (!channelSetting?.value) return [];
        try {
            const parsed = JSON.parse(channelSetting.value);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }, [channelSetting]);

    const [statusLoading, setStatusLoading] = useState(false);
    const [sheetMeta, setSheetMeta] = useState<{
        success: boolean;
        title?: string;
        serviceAccountEmail?: string | null;
        sheets?: Array<{ sheetId: number; title: string }>;
        error?: string;
    } | null>(null);

    const [rows, setRows] = useState<EditableRow[]>([]);
    const [selectedNos, setSelectedNos] = useState<string[]>([]);
    const [allowDuplicate, setAllowDuplicate] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [loggingIn, setLoggingIn] = useState(false);
    const [submitResults, setSubmitResults] = useState<any[] | null>(null);

    const spreadsheetId = sheetConfig?.spreadsheetId || "";
    const defaultRecruiter = sheetConfig?.defaultRecruiter || "김지훈";

    const loadSheetStatus = useCallback(
        async (tokenOverride?: string) => {
            setStatusLoading(true);
            try {
                const token =
                    tokenOverride ||
                    getStoredGoogleSheetsToken(effectiveClientId || undefined)?.accessToken;
                const qs = spreadsheetId
                    ? `?spreadsheetId=${encodeURIComponent(spreadsheetId)}`
                    : "";
                const res = await fetch(`/api/admin/sheets/status${qs}`, {
                    headers: token ? { "x-google-access-token": token } : undefined,
                });
                const data = await res.json();
                setSheetMeta(data);
            } catch (err: any) {
                setSheetMeta({
                    success: false,
                    error: err?.message || "시트 연결 확인 중 오류가 발생했습니다.",
                });
            } finally {
                setStatusLoading(false);
            }
        },
        [spreadsheetId, effectiveClientId]
    );

    const handleOAuthLogin = async () => {
        if (!effectiveClientId) {
            alert(
                "Google OAuth 클라이언트 ID가 설정되지 않았습니다.\n환경설정 > 구글 시트 연동(또는 문자(SMS) 관리)에서 클라이언트 ID를 먼저 저장해 주세요."
            );
            return null;
        }
        setLoggingIn(true);
        try {
            const tokenData = await requestGoogleSheetsToken(effectiveClientId, {
                loginHint: targetEmail,
                forceAccountSelect: true,
            });
            await loadSheetStatus(tokenData.accessToken);
            return tokenData.accessToken;
        } catch (err: any) {
            alert(`Google 로그인 실패: ${err?.message || "알 수 없는 오류"}`);
            return null;
        } finally {
            setLoggingIn(false);
        }
    };

    useEffect(() => {
        if (isOpen) {
            setSubmitResults(null);
            loadSheetStatus();
        }
    }, [isOpen, loadSheetStatus]);

    const availableSheetTitles = useMemo(
        () => (sheetMeta?.sheets || []).map((s) => s.title),
        [sheetMeta]
    );

    useEffect(() => {
        if (!isOpen) return;
        const sourceApps = (defaultTargetApp ? [defaultTargetApp] : applications).filter(
            (app) => isHappy450ForSheet(app.productType)
        );

        const mapped: EditableRow[] = sourceApps.map((app) => {
            const appDate =
                normalizeSheetDate(app.registrationDate || app.createdAt) || getKSTToday();
            const resolved = resolveTargetSheetName(
                {
                    productType: app.productType,
                    products: app.products,
                    applicationDate: appDate,
                },
                availableSheetTitles
            );

            return {
                applicationNo: app.applicationNo,
                customerName: (app.customerName || "").trim(),
                rawPhone: (app.customerPhone || "").trim(),
                maskedPhone: maskPhoneForSheet(app.customerPhone || ""),
                applicationDate: appDate,
                channelName: resolveSalesChannel(app, channelMappings),
                recruiterName: defaultRecruiter,
                appliedSlots: extractSlotCountNumber(app.planType),
                salesPerson: (
                    resolveSalesPerson(app, channelMappings) ||
                    app.googleSheetSalesPerson ||
                    app.assignedTo ||
                    ""
                ).trim(),
                sheetName: resolved.sheetName,
                appliance: (app.products || "").trim(),
                preferredTime: (app.preferredContactTime || "").trim(),
                remarks: "",
                alreadyRegisteredSheet: app.googleSheetName,
                alreadyRegisteredRow: app.googleSheetRowIndex,
            };
        });

        setRows(mapped);
        if (defaultTargetApp) {
            setSelectedNos([defaultTargetApp.applicationNo]);
        } else {
            setSelectedNos(
                mapped
                    .filter((r) => !r.alreadyRegisteredSheet && isValidMaskedPhone(r.maskedPhone))
                    .map((r) => r.applicationNo)
            );
        }
    }, [
        isOpen,
        defaultTargetApp,
        applications,
        availableSheetTitles,
        channelMappings,
        defaultRecruiter,
    ]);

    if (!isOpen) return null;

    const updateRow = (appNo: string, patch: Partial<EditableRow>) => {
        setRows((prev) =>
            prev.map((r) => (r.applicationNo === appNo ? { ...r, ...patch } : r))
        );
    };

    const toggleSelect = (appNo: string) => {
        setSelectedNos((prev) =>
            prev.includes(appNo) ? prev.filter((x) => x !== appNo) : [...prev, appNo]
        );
    };

    const selectedRows = rows.filter((r) => selectedNos.includes(r.applicationNo));
    const invalidMaskRows = selectedRows.filter((r) => !isValidMaskedPhone(r.maskedPhone));

    const handleRegister = async () => {
        if (selectedRows.length === 0) {
            alert("시트에 등록할 고객을 선택해 주세요.");
            return;
        }
        if (invalidMaskRows.length > 0) {
            alert(
                `전화번호 마스킹(010-####-0000) 형식이 올바르지 않은 고객이 ${invalidMaskRows.length}명 있습니다.\n(${invalidMaskRows
                    .map((r) => `${r.customerName}: ${r.maskedPhone || "(비어있음)"}`)
                    .join(", ")})`
            );
            return;
        }

        setIsSubmitting(true);
        setSubmitResults(null);

        try {
            let accessToken = sheetConfig?.hasRefreshToken
                ? undefined
                : getStoredGoogleSheetsToken(effectiveClientId || undefined)?.accessToken;
            if (!sheetConfig?.hasRefreshToken && !accessToken && effectiveClientId) {
                const tokenData = await requestGoogleSheetsToken(effectiveClientId, {
                    loginHint: targetEmail,
                });
                accessToken = tokenData.accessToken;
            }

            const res = await fetch("/api/admin/sheets/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(accessToken ? { "x-google-access-token": accessToken } : {}),
                },
                body: JSON.stringify({
                    spreadsheetId,
                    items: selectedRows.map((r) => ({
                        applicationNo: r.applicationNo,
                        sheetName: r.sheetName,
                        applicationDate: r.applicationDate,
                        channelName: r.channelName,
                        recruiterName: r.recruiterName,
                        customerName: r.customerName,
                        customerPhone: r.maskedPhone,
                        appliedSlots: r.appliedSlots,
                        salesPerson: r.salesPerson,
                        appliance: r.appliance,
                        preferredTime: r.preferredTime,
                        remarks: r.remarks,
                        allowDuplicate,
                        overwriteExisting: Boolean(r.alreadyRegisteredSheet || defaultTargetApp),
                        existingSheetName: r.alreadyRegisteredSheet,
                        existingRowIndex: r.alreadyRegisteredRow,
                    })),
                }),
            });

            const data = await res.json();
            if (!res.ok && !data.results) {
                throw new Error(data.error || "구글 시트 등록 요청에 실패했습니다.");
            }

            const results: any[] = data.results || [];
            setSubmitResults(results);

            for (const item of results) {
                if (item.success && item.applicationNo && item.sheetName && item.rowIndex) {
                    const orig = selectedRows.find(
                        (r) => r.applicationNo === item.applicationNo
                    );
                    await markRegistered({
                        applicationNo: item.applicationNo,
                        sheetName: item.sheetName,
                        rowIndex: item.rowIndex,
                        maskedPhone: item.maskedPhone || orig?.maskedPhone || "",
                        salesPerson: orig?.salesPerson || undefined,
                        channelName: orig?.channelName || undefined,
                        createUnreadAlert: false,
                    });
                }
            }

            const successCount = Number(data.successCount || 0);
            const duplicateCount = Number(data.duplicateCount || 0);
            const failedCount = Number(data.failedCount || 0);

            if (successCount > 0) {
                onSuccess?.();
            }

            if (failedCount === 0) {
                const detailLines = results
                    .slice(0, 5)
                    .map((r) => {
                        if (r.skippedDuplicate) {
                            return `• ${r.customerName}: 이미 등록됨 (${r.sheetName} ${r.rowIndex}행)`;
                        }
                        if (r.movedFromSheet) {
                            return `• ${r.customerName} (${r.maskedPhone}): ${r.movedFromSheet} 삭제 → ${r.sheetName} ${r.rowIndex}행 이동 완료`;
                        }
                        if (r.updatedExisting) {
                            return `• ${r.customerName} (${r.maskedPhone}): ${r.sheetName} ${r.rowIndex}행 덮어쓰기 완료`;
                        }
                        return `• ${r.customerName} (${r.maskedPhone}): ${r.sheetName} ${r.rowIndex}행 등록 완료`;
                    })
                    .join("\n");
                const moreLine =
                    results.length > 5 ? `\n... 외 ${results.length - 5}건` : "";
                alert(
                    `구글 시트 등록이 완료되었습니다!\n(신규 등록: ${successCount}건 · 중복 건너뜀: ${duplicateCount}건 · 노란 음영 적용)\n\n${detailLines}${moreLine}`
                );
                onClose();
            }
        } catch (err: any) {
            alert(`구글 시트 등록 실패: ${err?.message || "알 수 없는 오류"}`);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AdminDrawer
            title={
                defaultTargetApp
                    ? `구글 시트 등록 · ${defaultTargetApp.customerName}`
                    : "구글 시트 신규 접수 등록"
            }
            subtitle="전화번호 자동 마스킹(010-####-0000) 검증 및 신규 행 노란색 음영 자동 적용"
            maxWidth="1040px"
            zIndex={80}
            onClose={onClose}
            footerCaption={`선택 ${selectedRows.length}명 · 마스킹 오류 ${invalidMaskRows.length}명`}
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        className="adm-btn"
                        disabled={isSubmitting}
                    >
                        닫기
                    </button>
                    <button
                        type="button"
                        onClick={handleRegister}
                        disabled={
                            isSubmitting ||
                            selectedRows.length === 0 ||
                            invalidMaskRows.length > 0
                        }
                        className="adm-btn primary"
                    >
                        <AdminIcon name="upload" />
                        <span>
                            {isSubmitting
                                ? "구글 시트 등록 중..."
                                : `구글 시트 등록 (${selectedRows.length}명)`}
                        </span>
                    </button>
                </>
            }
        >
            <div className="space-y-4">
                {/* 연결 상태 & 안내 배너 */}
                <div
                    className={`rounded-xl border p-4 text-xs ${
                        sheetMeta?.success
                            ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                            : sheetMeta && !sheetMeta.success
                            ? "border-red-200 bg-red-50 text-red-900"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold">
                            {statusLoading
                                ? "구글 시트 연결 상태 확인 중..."
                                : sheetMeta?.success
                                ? `연결됨: ${sheetMeta.title || "라이프앤조이_ 비즈이노 현황표"}`
                                : "구글 시트 연결 확인 필요"}
                        </div>
                        <div className="flex items-center gap-2">
                            {spreadsheetId && (
                                <a
                                    href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="underline font-medium"
                                >
                                    구글 시트 열기 ↗
                                </a>
                            )}
                            <button
                                type="button"
                                onClick={() => loadSheetStatus()}
                                disabled={statusLoading}
                                className="adm-btn small !py-0.5 !px-2 !min-h-[24px]"
                            >
                                다시 확인
                            </button>
                        </div>
                    </div>

                    {sheetMeta && !sheetMeta.success && (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/85 p-2.5 border border-red-200">
                            <p className="text-red-700">{sheetMeta.error}</p>
                            <button
                                type="button"
                                onClick={handleOAuthLogin}
                                disabled={loggingIn}
                                className="adm-btn primary small !py-1 !px-3 !min-h-[26px]"
                            >
                                {loggingIn
                                    ? "로그인 중..."
                                    : `구글 계정 로그인 (${targetEmail})`}
                            </button>
                        </div>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                        <span>• 전화번호는 <strong>010-####-0000</strong> 형식으로 자동 마스킹됩니다.</span>
                        <span>• 등록된 행은 시트에 <strong className="bg-yellow-200 px-1 rounded">노란색 음영</strong>으로 표시됩니다.</span>
                        <span>• 등록 후 담당자에게 카카오톡으로 접수 완료 사실만 전달해 주세요.</span>
                    </div>
                </div>

                {/* 결과 배너 */}
                {submitResults && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-2">
                        <div className="text-xs font-bold text-blue-950">
                            구글 시트 등록 처리 결과
                        </div>
                        <div className="space-y-1.5 max-h-48 overflow-y-auto">
                            {submitResults.map((res, idx) => (
                                <div
                                    key={idx}
                                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs ${
                                        res.success
                                            ? res.skippedDuplicate
                                                ? "bg-amber-50 text-amber-900 border border-amber-200"
                                                : "bg-white text-emerald-900 border border-emerald-200"
                                            : "bg-red-50 text-red-900 border border-red-200"
                                    }`}
                                >
                                    <div className="font-semibold">
                                        {res.customerName}{" "}
                                        {res.maskedPhone && (
                                            <span className="font-mono font-normal text-slate-600">
                                                ({res.maskedPhone})
                                            </span>
                                        )}
                                    </div>
                                    <div>
                                        {res.success ? (
                                            res.skippedDuplicate ? (
                                                <span>
                                                    이미 등록됨 ({res.sheetName} {res.rowIndex}행 · 건너뜀)
                                                </span>
                                            ) : (
                                                <span>
                                                    등록 완료 · {res.sheetName} {res.rowIndex}행
                                                    {res.yellowHighlighted ? " (노란 음영 적용)" : ""}
                                                </span>
                                            )
                                        ) : (
                                            <span>실패: {res.error}</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* 옵션 바 */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700">
                        <input
                            type="checkbox"
                            checked={allowDuplicate}
                            onChange={(e) => setAllowDuplicate(e.target.checked)}
                            className="rounded border-slate-300"
                        />
                        <span>시트에 동일 고객(이름+전화번호)이 있어도 중복 등록 허용</span>
                    </label>
                    {rows.length > 1 && (
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedNos(rows.map((r) => r.applicationNo))}
                                className="adm-btn small !py-1 !px-2.5 !min-h-[26px]"
                            >
                                전체 선택
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedNos([])}
                                className="adm-btn small !py-1 !px-2.5 !min-h-[26px]"
                            >
                                선택 해제
                            </button>
                        </div>
                    )}
                </div>

                {/* 등록 대상 편집 테이블 */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                                <th className="p-2.5 text-center w-9">선택</th>
                                <th className="p-2.5 text-left min-w-[145px]">대상 시트</th>
                                <th className="p-2.5 text-left min-w-[105px]">신청일</th>
                                <th className="p-2.5 text-left min-w-[130px]">채널명</th>
                                <th className="p-2.5 text-left min-w-[76px]">모집인</th>
                                <th className="p-2.5 text-left min-w-[80px]">가입자</th>
                                <th className="p-2.5 text-left min-w-[155px]">전화번호 (마스킹 필수)</th>
                                <th className="p-2.5 text-center min-w-[60px]">구좌</th>
                                <th className="p-2.5 text-left min-w-[85px]">영업인</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {rows.map((row) => {
                                const checked = selectedNos.includes(row.applicationNo);
                                const maskOk = isValidMaskedPhone(row.maskedPhone);
                                return (
                                    <tr
                                        key={row.applicationNo}
                                        className={checked ? "bg-yellow-50/40" : "bg-white"}
                                    >
                                        <td className="p-2 text-center">
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleSelect(row.applicationNo)}
                                                className="rounded border-slate-300"
                                            />
                                        </td>
                                        <td className="p-2">
                                            {availableSheetTitles.length > 0 ? (
                                                <select
                                                    value={row.sheetName}
                                                    onChange={(e) =>
                                                        updateRow(row.applicationNo, {
                                                            sheetName: e.target.value,
                                                        })
                                                    }
                                                    className="w-full rounded border border-slate-200 px-2 py-1 text-xs bg-white"
                                                >
                                                    {!availableSheetTitles.includes(row.sheetName) && (
                                                        <option value={row.sheetName}>
                                                            {row.sheetName}
                                                        </option>
                                                    )}
                                                    {availableSheetTitles.map((t) => (
                                                        <option key={t} value={t}>
                                                            {t}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <input
                                                    type="text"
                                                    value={row.sheetName}
                                                    onChange={(e) =>
                                                        updateRow(row.applicationNo, {
                                                            sheetName: e.target.value,
                                                        })
                                                    }
                                                    className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                                                />
                                            )}
                                            {row.alreadyRegisteredSheet && (
                                                <div className="mt-0.5 text-[10px] text-emerald-700">
                                                    기등록: {row.alreadyRegisteredSheet}
                                                    {row.alreadyRegisteredRow
                                                        ? ` (${row.alreadyRegisteredRow}행)`
                                                        : ""}
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={row.applicationDate}
                                                onChange={(e) =>
                                                    updateRow(row.applicationNo, {
                                                        applicationDate: e.target.value,
                                                    })
                                                }
                                                className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-mono"
                                                placeholder="YYYY-MM-DD"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={row.channelName}
                                                onChange={(e) =>
                                                    updateRow(row.applicationNo, {
                                                        channelName: e.target.value,
                                                    })
                                                }
                                                className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={row.recruiterName}
                                                onChange={(e) =>
                                                    updateRow(row.applicationNo, {
                                                        recruiterName: e.target.value,
                                                    })
                                                }
                                                className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                                            />
                                        </td>
                                        <td className="p-2 font-semibold text-slate-900">
                                            {row.customerName}
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={row.maskedPhone}
                                                onChange={(e) =>
                                                    updateRow(row.applicationNo, {
                                                        maskedPhone: e.target.value,
                                                    })
                                                }
                                                className={`w-full rounded border px-2 py-1 text-xs font-mono ${
                                                    maskOk
                                                        ? "border-emerald-300 bg-emerald-50/40 text-emerald-900"
                                                        : "border-red-400 bg-red-50 text-red-900"
                                                }`}
                                                placeholder="010-####-0000"
                                            />
                                            <div className="mt-0.5 flex items-center justify-between text-[10px]">
                                                <span
                                                    className={
                                                        maskOk ? "text-emerald-700" : "text-red-600 font-semibold"
                                                    }
                                                >
                                                    {maskOk ? "마스킹 확인됨" : "010-####-0000 형식 필요"}
                                                </span>
                                                {row.rawPhone && (
                                                    <span className="text-slate-400">
                                                        원본: {row.rawPhone}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={row.appliedSlots}
                                                onChange={(e) =>
                                                    updateRow(row.applicationNo, {
                                                        appliedSlots: e.target.value,
                                                    })
                                                }
                                                className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-center"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="text"
                                                value={row.salesPerson}
                                                onChange={(e) =>
                                                    updateRow(row.applicationNo, {
                                                        salesPerson: e.target.value,
                                                    })
                                                }
                                                className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                                                placeholder="영업인"
                                            />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </AdminDrawer>
    );
}
