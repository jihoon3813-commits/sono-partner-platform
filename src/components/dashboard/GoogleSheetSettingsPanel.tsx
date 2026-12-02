"use client";

import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { DEFAULT_SPREADSHEET_ID } from "@/lib/googleSheetsUtils";
import { formatDateTime } from "@/lib/dateUtils";
import {
    getStoredGoogleSheetsToken,
    requestGoogleSheetsToken,
    openServerOAuthPopup,
    clearGoogleSheetsToken,
    StoredSheetsOAuthToken,
} from "@/utils/googleSheetsAuth";

interface GoogleSheetSettingsPanelProps {
    onManualSync?: () => Promise<void>;
    isSyncing?: boolean;
}

export default function GoogleSheetSettingsPanel({
    onManualSync,
    isSyncing = false,
}: GoogleSheetSettingsPanelProps) {
    const config = useQuery(api.googleSheets.getSheetConfig);
    const smsSettings = useQuery(api.sms.getSmsSettings, {});
    const saveConfig = useMutation(api.googleSheets.saveSheetConfig);
    const clearRefreshToken = useMutation(api.googleSheets.clearOAuthRefreshToken);

    const [spreadsheetId, setSpreadsheetId] = useState(DEFAULT_SPREADSHEET_ID);
    const [defaultRecruiter, setDefaultRecruiter] = useState("김지훈");
    const [oauthClientId, setOauthClientId] = useState("");
    const [targetEmail, setTargetEmail] = useState("lifenjoy0296@gmail.com");
    const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
    const [autoSyncIntervalMin, setAutoSyncIntervalMin] = useState(3);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [loggingIn, setLoggingIn] = useState(false);
    const [statusInfo, setStatusInfo] = useState<any>(null);
    const [oauthToken, setOauthToken] = useState<StoredSheetsOAuthToken | null>(null);

    const fallbackClientId = smsSettings?.googleContacts?.clientId || "";
    const effectiveClientId = (oauthClientId || fallbackClientId).trim();

    useEffect(() => {
        if (config) {
            setSpreadsheetId(config.spreadsheetId || DEFAULT_SPREADSHEET_ID);
            setDefaultRecruiter(config.defaultRecruiter || "김지훈");
            setOauthClientId(config.oauthClientId || "");
            setTargetEmail(config.targetEmail || "lifenjoy0296@gmail.com");
            setAutoSyncEnabled(config.autoSyncEnabled !== false);
            setAutoSyncIntervalMin(config.autoSyncIntervalMin || 3);
        }
    }, [config]);

    useEffect(() => {
        setOauthToken(getStoredGoogleSheetsToken(effectiveClientId || undefined));
    }, [effectiveClientId]);

    const handleTestConnection = useCallback(
        async (targetId?: string, tokenOverride?: string) => {
            setTesting(true);
            try {
                const idToUse = (targetId ?? spreadsheetId).trim() || DEFAULT_SPREADSHEET_ID;
                const token =
                    tokenOverride ||
                    getStoredGoogleSheetsToken(effectiveClientId || undefined)?.accessToken;
                const res = await fetch(
                    `/api/admin/sheets/status?spreadsheetId=${encodeURIComponent(idToUse)}`,
                    {
                        headers: token ? { "x-google-access-token": token } : undefined,
                    }
                );
                const data = await res.json();
                setStatusInfo(data);
            } catch (err: any) {
                setStatusInfo({
                    success: false,
                    error: err?.message || "연결 테스트 중 오류가 발생했습니다.",
                });
            } finally {
                setTesting(false);
            }
        },
        [spreadsheetId, effectiveClientId]
    );

    useEffect(() => {
        if (config?.spreadsheetId) {
            handleTestConnection(config.spreadsheetId);
        }
    }, [config?.spreadsheetId, handleTestConnection]);

    const handleGoogleLogin = async () => {
        if (!effectiveClientId) {
            alert(
                "Google OAuth 클라이언트 ID를 먼저 입력해 주세요.\n(문자(SMS) 관리 > 구글 주소록에 이미 등록된 클라이언트 ID가 있으면 자동으로 불러옵니다.)"
            );
            return;
        }
        setLoggingIn(true);
        try {
            clearGoogleSheetsToken();
            if (statusInfo?.hasClientSecret === false) {
                const token = await requestGoogleSheetsToken(effectiveClientId, {
                    loginHint: targetEmail || "lifenjoy0296@gmail.com",
                    forceAccountSelect: true,
                });
                setOauthToken(token);
                await handleTestConnection(spreadsheetId, token.accessToken);
            } else {
                await openServerOAuthPopup(
                    effectiveClientId,
                    targetEmail || "lifenjoy0296@gmail.com"
                );
                await handleTestConnection(spreadsheetId);
            }
        } catch (err: any) {
            alert(`Google 로그인 실패: ${err?.message || "알 수 없는 오류"}`);
        } finally {
            setLoggingIn(false);
        }
    };

    const handleGoogleLogout = async () => {
        clearGoogleSheetsToken();
        setOauthToken(null);
        await clearRefreshToken({}).catch(() => {});
        setStatusInfo(null);
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await saveConfig({
                spreadsheetId: spreadsheetId.trim() || DEFAULT_SPREADSHEET_ID,
                defaultRecruiter: defaultRecruiter.trim() || "김지훈",
                oauthClientId: oauthClientId.trim(),
                targetEmail: targetEmail.trim() || "lifenjoy0296@gmail.com",
                autoSyncEnabled,
                autoSyncIntervalMin,
            });
            alert("구글 시트 연동 설정이 저장되었습니다.");
            await handleTestConnection(spreadsheetId);
        } catch (err: any) {
            alert(`저장 실패: ${err?.message || "알 수 없는 오류"}`);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h3 className="text-base font-bold text-slate-900">
                            본사 구글 시트 연동 설정 (라이프앤조이_ 비즈이노 현황표)
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                            시트 소유권이 없어도 본사 시트를 공유받은 본인 Google 계정(예: lifenjoy0296@gmail.com)으로 로그인하면 바로 시트 등록·자동 동기화가 가능합니다.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <a
                            href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
                            target="_blank"
                            rel="noreferrer"
                            className="adm-btn small"
                        >
                            시트 열기 ↗
                        </a>
                        {onManualSync && (
                            <button
                                type="button"
                                onClick={onManualSync}
                                disabled={isSyncing}
                                className="adm-btn sage small"
                            >
                                {isSyncing ? "동기화 중..." : "지금 동기화"}
                            </button>
                        )}
                    </div>
                </div>

                {/* 본인 Google 계정 OAuth 로그인 카드 */}
                <div
                    className={`rounded-xl border p-4 text-xs space-y-3 ${
                        statusInfo?.success
                            ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                            : "border-blue-200 bg-blue-50/60 text-blue-950"
                    }`}
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <div className="font-bold text-sm">
                                {config?.hasRefreshToken
                                    ? `Google 계정 장기 연결됨 (자동 갱신): ${
                                          config.oauthConnectedEmail || targetEmail
                                      }`
                                    : oauthToken
                                    ? `Google 계정 연결됨 (임시 1시간): ${
                                          oauthToken.email || targetEmail
                                      }`
                                    : "Google 계정 로그인이 필요합니다"}
                            </div>
                            <div className="text-[11px] opacity-80 mt-0.5">
                                {statusInfo?.success
                                    ? `시트 연결 확인됨 · ${statusInfo.title}`
                                    : statusInfo?.error ||
                                      "본사 시트를 공유받은 Google 계정으로 로그인해 주세요. (별도 시트 공유 설정 불필요)"}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={handleGoogleLogin}
                                disabled={loggingIn}
                                className="adm-btn primary small"
                            >
                                {loggingIn
                                    ? "로그인 중..."
                                    : config?.hasRefreshToken || oauthToken
                                    ? "계정 변경 / 재로그인"
                                    : "구글 계정 로그인"}
                            </button>
                            {(config?.hasRefreshToken || oauthToken) && (
                                <button
                                    type="button"
                                    onClick={handleGoogleLogout}
                                    className="adm-btn small"
                                >
                                    연결 해제
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => handleTestConnection()}
                                disabled={testing}
                                className="adm-btn small"
                            >
                                {testing ? "확인 중..." : "연결 테스트"}
                            </button>
                        </div>
                    </div>

                    {statusInfo?.success && Array.isArray(statusInfo.sheets) && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {statusInfo.sheets.map((s: any) => (
                                <span
                                    key={s.sheetId}
                                    className="rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
                                >
                                    {s.title}
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                {/* 설정 폼 */}
                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Google OAuth 클라이언트 ID
                            {!oauthClientId && fallbackClientId && (
                                <span className="ml-2 font-normal text-emerald-700">
                                    (문자 관리에 등록된 기존 클라이언트 ID 자동 사용 중)
                                </span>
                            )}
                        </label>
                        <input
                            type="text"
                            value={oauthClientId}
                            onChange={(e) => setOauthClientId(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                            placeholder={
                                fallbackClientId ||
                                "xxxx.apps.googleusercontent.com (비워두면 문자 관리 설정값 자동 사용)"
                            }
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            연동할 Google 계정 이메일 (로그인 힌트)
                        </label>
                        <input
                            type="email"
                            value={targetEmail}
                            onChange={(e) => setTargetEmail(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                            placeholder="lifenjoy0296@gmail.com"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            기본 모집인명
                        </label>
                        <input
                            type="text"
                            value={defaultRecruiter}
                            onChange={(e) => setDefaultRecruiter(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Google Spreadsheet ID
                        </label>
                        <input
                            type="text"
                            value={spreadsheetId}
                            onChange={(e) => setSpreadsheetId(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                            placeholder={DEFAULT_SPREADSHEET_ID}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            어드민 자동 동기화 주기 (분)
                        </label>
                        <input
                            type="number"
                            min={1}
                            max={60}
                            value={autoSyncIntervalMin}
                            onChange={(e) => setAutoSyncIntervalMin(Number(e.target.value) || 3)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                    </div>

                    <div className="sm:col-span-2 flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
                        <div>
                            <div className="text-xs font-bold text-slate-800">
                                시트 변경사항 자동 동기화 & 총괄관리자 팝업 알림
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                                본사 담당자가 시트를 수정하거나 ~26.09 해약건 / 26.10월~ 해약건을 기록하면 자동으로 반영하고 팝업을 띄웁니다.
                            </div>
                        </div>
                        <input
                            type="checkbox"
                            checked={autoSyncEnabled}
                            onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300"
                        />
                    </div>
                </div>

                {/* 최근 동기화 기록 */}
                {config?.lastSyncedAt && (
                    <div className="text-xs text-slate-500 border-t border-slate-100 pt-3">
                        최근 동기화: <strong>{formatDateTime(config.lastSyncedAt)}</strong>
                        {config.lastSyncSummary ? ` · ${config.lastSyncSummary}` : ""}
                    </div>
                )}

                <div className="flex justify-end">
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="adm-btn primary"
                    >
                        {saving ? "저장 중..." : "설정 저장"}
                    </button>
                </div>
            </div>
        </div>
    );
}
