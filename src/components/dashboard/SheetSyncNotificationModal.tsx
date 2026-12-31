"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import { AdminIcon } from "./AdminIcons";
import { formatDateTime } from "@/lib/dateUtils";
import { useEscapeKey } from "@/lib/useEscapeKey";

export interface SheetSyncNotificationItem {
    _id: Id<"sheetSyncNotifications">;
    eventType: string;
    sheetName: string;
    sheetRowIndex?: number;
    applicationNo?: string;
    customerName: string;
    customerPhone?: string;
    summary: string;
    changes: Array<{
        field: string;
        label: string;
        before: string;
        after: string;
    }>;
    isRead: boolean;
    readBy?: string;
    readAt?: string;
    createdAt: string;
}

interface SheetSyncNotificationModalProps {
    isOpen: boolean;
    onClose: () => void;
    unreadNotifications: SheetSyncNotificationItem[];
    recentNotifications: SheetSyncNotificationItem[];
    onManualSync?: () => Promise<void>;
    isSyncing?: boolean;
    adminName?: string;
}

function getEventBadge(eventType: string) {
    switch (eventType) {
        case "sheet_pre_sep_cancelled":
            return {
                label: "~26.09 해약건",
                className: "bg-rose-100 text-rose-800 border-rose-200",
            };
        case "sheet_cancelled":
            return {
                label: "해약/철회 반영",
                className: "bg-red-100 text-red-800 border-red-200",
            };
        case "sheet_registered":
            return {
                label: "시트 신규 등록",
                className: "bg-amber-100 text-amber-900 border-amber-300",
            };
        default:
            return {
                label: "본사 시트 수정",
                className: "bg-blue-100 text-blue-800 border-blue-200",
            };
    }
}

export default function SheetSyncNotificationModal({
    isOpen,
    onClose,
    unreadNotifications,
    recentNotifications,
    onManualSync,
    isSyncing = false,
    adminName = "총괄관리자",
}: SheetSyncNotificationModalProps) {
    const markRead = useMutation(api.googleSheets.markSheetNotificationRead);
    const markAllRead = useMutation(api.googleSheets.markAllSheetNotificationsRead);

    const [activeTab, setActiveTab] = useState<"unread" | "all">(
        unreadNotifications.length > 0 ? "unread" : "all"
    );
    const [busyId, setBusyId] = useState<string | null>(null);
    const [markingAll, setMarkingAll] = useState(false);
    useEscapeKey(isOpen, onClose);

    if (!isOpen) return null;

    const displayList =
        activeTab === "unread" ? unreadNotifications : recentNotifications;

    const handleMarkRead = async (id: Id<"sheetSyncNotifications">) => {
        setBusyId(String(id));
        try {
            await markRead({ notificationId: id, readBy: adminName });
        } finally {
            setBusyId(null);
        }
    };

    const handleMarkAllRead = async () => {
        setMarkingAll(true);
        try {
            await markAllRead({ readBy: adminName });
        } finally {
            setMarkingAll(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-4"
        >
            <div
                className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-gradient-to-r from-[#163a6b] to-[#1e4d8c] px-6 py-4 text-white">
                    <div>
                        <div className="text-[11px] uppercase tracking-wider text-blue-200 font-semibold">
                            GOOGLE SHEETS SYNC ALERT
                        </div>
                        <h2 className="text-lg font-bold mt-0.5 flex items-center gap-2">
                            <span>구글 시트 변경·등록 알림</span>
                            {unreadNotifications.length > 0 && (
                                <span className="rounded-full bg-amber-400 text-slate-950 text-xs font-bold px-2.5 py-0.5">
                                    미확인 {unreadNotifications.length}건
                                </span>
                            )}
                        </h2>
                        <p className="text-xs text-blue-100 mt-1">
                            본사 담당자가 구글 시트에서 상담결과·해약처리 등을 변경하거나 신규 등록된 내역을 확인하세요.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition"
                        aria-label="닫기"
                    >
                        <AdminIcon name="close" />
                    </button>
                </div>

                {/* Sub-bar: Tabs & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-6 py-3">
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setActiveTab("unread")}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                activeTab === "unread"
                                    ? "bg-[#163a6b] text-white"
                                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                            }`}
                        >
                            미확인 알림 ({unreadNotifications.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab("all")}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                activeTab === "all"
                                    ? "bg-[#163a6b] text-white"
                                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                            }`}
                        >
                            최근 전체 이력 ({recentNotifications.length})
                        </button>
                    </div>

                    <div className="flex items-center gap-2">
                        {onManualSync && (
                            <button
                                type="button"
                                onClick={onManualSync}
                                disabled={isSyncing}
                                className="adm-btn small !py-1 !px-3 !min-h-[28px]"
                            >
                                <span>{isSyncing ? "동기화 중..." : "지금 시트 다시 확인"}</span>
                            </button>
                        )}
                        {unreadNotifications.length > 0 && (
                            <button
                                type="button"
                                onClick={handleMarkAllRead}
                                disabled={markingAll}
                                className="adm-btn primary small !py-1 !px-3 !min-h-[28px]"
                            >
                                <AdminIcon name="check" />
                                <span>{markingAll ? "처리 중..." : "전체 확인 완료"}</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-6 space-y-3 bg-slate-50/40">
                    {displayList.length === 0 ? (
                        <div className="py-14 text-center text-sm text-slate-500">
                            {activeTab === "unread"
                                ? "확인하지 않은 구글 시트 변경 알림이 없습니다."
                                : "최근 구글 시트 연동 이력이 없습니다."}
                        </div>
                    ) : (
                        displayList.map((item) => {
                            const badge = getEventBadge(item.eventType);
                            return (
                                <div
                                    key={String(item._id)}
                                    className={`rounded-xl border p-4 transition ${
                                        item.isRead
                                            ? "border-slate-200 bg-white/80"
                                            : "border-blue-200 bg-white shadow-sm ring-1 ring-blue-100"
                                    }`}
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span
                                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                                            >
                                                {badge.label}
                                            </span>
                                            <span className="text-sm font-bold text-slate-900">
                                                {item.customerName}
                                            </span>
                                            {item.customerPhone && (
                                                <span className="text-xs font-mono text-slate-500">
                                                    {item.customerPhone}
                                                </span>
                                            )}
                                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                                {item.sheetName}
                                                {item.sheetRowIndex
                                                    ? ` · ${item.sheetRowIndex}행`
                                                    : ""}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <span className="text-[11px] text-slate-400">
                                                {formatDateTime(item.createdAt)}
                                            </span>
                                            {!item.isRead ? (
                                                <button
                                                    type="button"
                                                    onClick={() => handleMarkRead(item._id)}
                                                    disabled={busyId === String(item._id)}
                                                    className="adm-btn small !py-0.5 !px-2.5 !min-h-[24px] !text-[11px]"
                                                >
                                                    {busyId === String(item._id)
                                                        ? "처리중"
                                                        : "확인"}
                                                </button>
                                            ) : (
                                                <span className="text-[11px] text-emerald-600 font-medium">
                                                    확인됨
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {item.changes && item.changes.length > 0 ? (
                                        <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                                            {item.changes.map((ch, idx) => (
                                                <div
                                                    key={idx}
                                                    className="flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-100 px-2.5 py-1.5 text-xs"
                                                >
                                                    <span className="font-semibold text-slate-700 shrink-0">
                                                        {ch.label}:
                                                    </span>
                                                    <span className="text-slate-400 line-through truncate max-w-[110px]">
                                                        {ch.before}
                                                    </span>
                                                    <span className="text-slate-400">→</span>
                                                    <span className="font-bold text-[#163a6b] truncate">
                                                        {ch.after}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="mt-2 text-xs text-slate-600">
                                            {item.summary}
                                        </p>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-3">
                    <span className="text-xs text-slate-500">
                        {unreadNotifications.length > 0
                            ? "확인 완료 버튼을 누르면 팝업 알림에서 해제됩니다."
                            : "모든 변경 사항을 확인했습니다."}
                    </span>
                    <button type="button" onClick={onClose} className="adm-btn">
                        닫기
                    </button>
                </div>
            </div>
        </div>
    );
}
