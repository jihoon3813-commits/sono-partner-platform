"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Application } from "@/lib/types";
import { getDefaultCallDateTime, getSonoBusinessHoursStatus } from "@/lib/callTimeUtils";
import { formatPhoneNumber } from "@/lib/phoneUtils";
import AdminDrawer from "./AdminDrawer";
import { AdminIcon } from "./AdminIcons";

const SONO_WEB_WRITE_URL = "https://direct.sonoimready.com/THEHAPPYONE/write";
const DEFAULT_SELLER_NAME = "김지훈";
const DEFAULT_SELLER_PHONE = "01043223813";
const DEFAULT_SELLER_BIRTHDAY = "19811115";

interface SonoRegisterModalProps {
    isOpen: boolean;
    onClose: () => void;
    application: Application;
    onSuccess: () => void;
}



export default function SonoRegisterModal({
    isOpen,
    onClose,
    application,
    onSuccess,
}: SonoRegisterModalProps) {
    const partnersData = useQuery(api.partners.getAllPartners);
    const updateSonoStatusMutation = useMutation(api.applications.updateSonoRegisterStatus);
    const [authCode, setAuthCode] = useState("BIZI0011");
    const [partnerBadgeText, setPartnerBadgeText] = useState("");
    const [orderQty, setOrderQty] = useState("1");
    const [callDate, setCallDate] = useState("");
    const [callTime, setCallTime] = useState("10:00 ~ 11:00");
    const [memo, setMemo] = useState("");
    const [allowDuplicate, setAllowDuplicate] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isMarkingManual, setIsMarkingManual] = useState(false);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [resultBanner, setResultBanner] = useState<{ type: 'success' | 'duplicate' | 'error'; message: string } | null>(null);

    const businessHours = useMemo(() => getSonoBusinessHoursStatus(), [isOpen]);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, []);

    useEffect(() => {
        if (isOpen && application) {
            const { callDate: defDate, callTime: defTime } = getDefaultCallDateTime(application.preferredContactTime);
            setCallDate(defDate);
            setCallTime(defTime);

            // 당일 기접수 고객인 경우 기본으로 재접수 허용 플래그 설정
            setAllowDuplicate(application.sonoRegisterStatus === 'DUPLICATE' || application.sonoRegisterStatus === 'SUCCESS');

            // 구좌 수 초기화
            if (application.planType) {
                if (application.planType.includes("2")) setOrderQty("2");
                else if (application.planType.includes("3")) setOrderQty("3");
                else setOrderQty("1");
            } else {
                setOrderQty("1");
            }

            // 메모 초기화: 비고란에는 기본값을 넣지 않음 (사용자 요청)
            setMemo("");

            setResultBanner(null);

            // 파트너 목록에서 유효 인증코드 계산
            if (partnersData && partnersData.length > 0) {
                const targetId = String(application.partnerId || '').trim().toLowerCase();
                const targetName = String(application.partnerName || '').trim().toLowerCase();

                const matchedPartner = partnersData.find(p => 
                    (p.partnerId && p.partnerId.toLowerCase() === targetId) ||
                    (p.loginId && p.loginId.toLowerCase() === targetId) ||
                    (p.customUrl && p.customUrl.toLowerCase() === targetId) ||
                    (targetName && p.companyName && p.companyName.toLowerCase() === targetName) ||
                    (targetId && p.companyName && p.companyName.toLowerCase() === targetId)
                );

                let resolvedCode = "";
                let inheritedFrom = "";
                let curr = matchedPartner;
                const visited = new Set<string>();

                while (curr && !visited.has(curr.partnerId)) {
                    visited.add(curr.partnerId);
                    if (curr.sonoAuthCode && curr.sonoAuthCode.trim() !== '') {
                        resolvedCode = curr.sonoAuthCode.trim();
                        if (curr !== matchedPartner) {
                            inheritedFrom = curr.companyName || curr.partnerId;
                        }
                        break;
                    }
                    if (curr.parentPartnerId && curr.parentPartnerId.trim() !== '') {
                        const parentId = curr.parentPartnerId.trim().toLowerCase();
                        curr = partnersData.find(p =>
                            (p.partnerId && p.partnerId.toLowerCase() === parentId) ||
                            (p.loginId && p.loginId.toLowerCase() === parentId) ||
                            (p.customUrl && p.customUrl.toLowerCase() === parentId) ||
                            (p.companyName && p.companyName.toLowerCase() === parentId)
                        );
                    } else {
                        break;
                    }
                }

                const pName = matchedPartner ? `${matchedPartner.companyName} (${matchedPartner.loginId})` : (application.partnerName || application.partnerId);
                setPartnerBadgeText(inheritedFrom ? `${pName} [상위: ${inheritedFrom} 상속]` : pName);
                setAuthCode(resolvedCode || "BIZI0011");
            } else {
                setPartnerBadgeText(application.partnerName || application.partnerId || "");
                // API fallback
                (async () => {
                    try {
                        const res = await fetch(`/api/partners/${application.partnerId}`);
                        const data = await res.json();
                        if (data?.data?.sonoAuthCode) {
                            setAuthCode(data.data.sonoAuthCode);
                        }
                    } catch {
                        // 기본값 BIZI0011 유지
                    }
                })();
            }
        }
    }, [isOpen, application, partnersData]);

    if (!isOpen || !application) return null;

    const formattedCustomerPhone = formatPhoneNumber(application.customerPhone || "");

    const handleCopy = async (key: string, value: string) => {
        const text = (value || "").trim();
        if (!text) return;

        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
            } else {
                const ta = document.createElement("textarea");
                ta.value = text;
                ta.style.position = "fixed";
                ta.style.opacity = "0";
                document.body.appendChild(ta);
                ta.focus();
                ta.select();
                document.execCommand("copy");
                document.body.removeChild(ta);
            }
            setCopiedKey(key);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1500);
        } catch {
            alert("복사에 실패했습니다. 직접 선택해 복사해 주세요.");
        }
    };

    const renderCopyBtn = (key: string, value: string, ariaLabel: string) => {
        const isCopied = copiedKey === key;
        const isEmpty = !(value || "").trim();
        return (
            <button
                type="button"
                onClick={() => handleCopy(key, value)}
                disabled={isEmpty}
                aria-label={`${ariaLabel} 복사`}
                title={isEmpty ? "복사할 내용이 없습니다" : `${ariaLabel} 복사`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold transition-colors shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
                    isCopied
                        ? "bg-[#e6f4ea] border-[#cce8d5] text-[#137333]"
                        : "bg-white border-[#d6dde6] text-[#3b4a5e] hover:bg-[#f2f5f9]"
                }`}
            >
                <AdminIcon name={isCopied ? "check" : "copy"} className="w-3 h-3" />
                <span>{isCopied ? "복사됨" : "복사"}</span>
            </button>
        );
    };

    const handleMarkManualComplete = async () => {
        if (!confirm(`${application.customerName} 고객의 소노 수동 접수를 완료 처리하시겠습니까?\n\n(소노 웹 접수 페이지에서 직접 접수를 끝낸 경우에만 눌러 주세요.)`)) {
            return;
        }

        setIsMarkingManual(true);
        setResultBanner(null);
        try {
            const usedCode = authCode.trim() || "BIZI0011";
            const nowIso = new Date(Date.now() + 9 * 3600000).toISOString().replace("Z", "+09:00");
            await updateSonoStatusMutation({
                applicationNo: application.applicationNo,
                status: "SUCCESS",
                message: "소노 웹 페이지에서 수동 접수 완료 처리됨",
                authCodeUsed: usedCode,
                registeredAt: nowIso,
            });
            setResultBanner({
                type: "success",
                message: `✅ 수동 접수 완료 처리되었습니다. (인증코드: ${usedCode})`
            });
            onSuccess();
        } catch (err: any) {
            setResultBanner({
                type: "error",
                message: `⚠️ 수동 접수 완료 처리 중 오류: ${err.message || String(err)}`
            });
        } finally {
            setIsMarkingManual(false);
        }
    };

    const handleSubmit = async () => {
        setIsLoading(true);
        setResultBanner(null);

        try {
            const res = await fetch("/api/sono/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    applicationNo: application.applicationNo,
                    authCode: authCode.trim(),
                    orderQty,
                    callDate,
                    callTime,
                    memo: memo.trim(),
                    allowDuplicate
                })
            });

            const data = await res.json();

            if (data.status === 'SUCCESS') {
                setResultBanner({
                    type: 'success',
                    message: `✅ ${data.message} (인증코드: ${data.authCodeUsed || authCode}${data.agentNm ? ` / 소속: ${data.agentNm}` : ''})`
                });
                onSuccess();
            } else if (data.status === 'DUPLICATE') {
                setResultBanner({
                    type: 'duplicate',
                    message: `🟡 ${data.message}`
                });
                onSuccess();
            } else {
                setResultBanner({
                    type: 'error',
                    message: `❌ 접수 실패: ${data.message || '알 수 없는 오류'}`
                });
            }
        } catch (err: any) {
            setResultBanner({
                type: 'error',
                message: `⚠️ 통신 중 오류가 발생했습니다: ${err.message || String(err)}`
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <AdminDrawer
            title="소노아임레디 웹 접수 확인"
            subtitle="direct.sonoimready.com/THEHAPPYONE/write 전송"
            maxWidth="580px"
            zIndex={75}
            onClose={onClose}
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isLoading || isMarkingManual}
                        className="adm-btn"
                    >
                        취소
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isLoading || isMarkingManual || !businessHours.isOpen}
                        title={!businessHours.isOpen ? businessHours.reason : undefined}
                        className="adm-btn primary"
                    >
                        {isLoading ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                                <span>소노아임레디로 전송 중...</span>
                            </>
                        ) : !businessHours.isOpen ? (
                            <>
                                <AdminIcon name="clock" />
                                <span>접수 가능 시간 외 (평일 09:00~18:00)</span>
                            </>
                        ) : (
                            <>
                                <AdminIcon name="check" />
                                <span>소노아임레디로 최종 접수</span>
                            </>
                        )}
                    </button>
                </>
            }
        >
            <div className="space-y-4">
                    {/* 접수 가능 시간 외 경고 배너 */}
                    {!businessHours.isOpen && (
                        <div className="adm-note-card text-xs font-bold !bg-[#fbeef0] !border-[#eccfd2] text-[#a33d46]">
                            <p className="leading-relaxed">⏰ {businessHours.reason}</p>
                        </div>
                    )}

                    {/* 결과 배너 (성공/실패 시 표시) */}
                    {resultBanner && (
                        <div className={`adm-note-card text-xs font-bold ${
                            resultBanner.type === 'success'
                                ? '!bg-[#edf2fa] !border-[#cfdcf0] text-[#163a6b]'
                                : resultBanner.type === 'duplicate'
                                ? '!bg-[#f7f1e2] !border-[#e8d9b8] text-[#9a7840]'
                                : '!bg-[#fbeef0] !border-[#eccfd2] text-[#a33d46]'
                        }`}>
                            <p className="leading-relaxed whitespace-pre-line">{resultBanner.message}</p>
                        </div>
                    )}

                    {/* 안내 문구 */}
                    <div className="adm-section-note !mb-0">
                        <AdminIcon name="info" />
                        <span>
                            <strong>소노아임레디 상담 접수 자동 전송 (평일 09:00 ~ 18:00 운영):</strong> 전송할 고객 정보 및 통화 요청 시간을 확인하신 후 하단의 최종 접수 버튼을 클릭하세요.
                        </span>
                    </div>

                    {/* 수동 접수 보조 도구 (본인 PC 브라우저) */}
                    <div className="adm-note-card !bg-[#f6f8fb] !border-[#d8e0eb] space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="text-xs font-bold text-[#162438]">
                                직접 수동 접수 (방화벽 차단 시 비상용)
                            </div>
                            <span className="text-[11px] text-[#5c6b7e]">
                                본인 PC 브라우저에서 열면 서버 IP 차단 영향을 받지 않습니다.
                            </span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <a
                                href={SONO_WEB_WRITE_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="adm-btn small !bg-[#dce7f7] !border-[#c4d5ee] !text-[#0c2340]"
                            >
                                <AdminIcon name="external" />
                                <span>소노 웹 접수 페이지 열기</span>
                            </a>
                            <button
                                type="button"
                                onClick={handleMarkManualComplete}
                                disabled={isLoading || isMarkingManual}
                                className="adm-btn small !bg-[#e6f4ea] !border-[#cce8d5] !text-[#137333]"
                            >
                                <AdminIcon name="check-circle" />
                                <span>{isMarkingManual ? "처리 중..." : "수동 접수 완료 처리"}</span>
                            </button>
                        </div>
                    </div>

                    {/* 섹션 1: 판매사(대리점) 인증 정보 */}
                    <div className="adm-section-label">1. 판매사 정보 (소노 인증 계정)</div>
                    <div className="adm-details-list">
                        <div className="adm-detail-item">
                            <span>판매사원 성명</span>
                            <div className="flex items-center gap-2">
                                <strong>{DEFAULT_SELLER_NAME}</strong>
                                {renderCopyBtn("sellerName", DEFAULT_SELLER_NAME, "판매사원 성명")}
                            </div>
                        </div>
                        <div className="adm-detail-item">
                            <span>판매자 연락처</span>
                            <div className="flex items-center gap-2">
                                <strong className="font-mono">{DEFAULT_SELLER_PHONE}</strong>
                                {renderCopyBtn("sellerPhone", DEFAULT_SELLER_PHONE, "판매자 연락처")}
                            </div>
                        </div>
                        <div className="adm-detail-item">
                            <span>생년월일</span>
                            <div className="flex items-center gap-2">
                                <strong className="font-mono">{DEFAULT_SELLER_BIRTHDAY}</strong>
                                {renderCopyBtn("sellerBirthDay", DEFAULT_SELLER_BIRTHDAY, "판매자 생년월일")}
                            </div>
                        </div>
                    </div>

                    {/* 섹션 2: 웹 접수 인증코드 (authCd) */}
                    <div className="adm-field">
                        <div className="flex items-center justify-between gap-2">
                            <label>2. 소노접수 인증코드 (authCd)</label>
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[11px] text-[#163a6b] font-bold truncate max-w-[230px]" title={partnerBadgeText}>
                                    파트너: {partnerBadgeText || application.partnerName || application.partnerId}
                                </span>
                                {renderCopyBtn("authCode", authCode, "인증코드")}
                            </div>
                        </div>
                        <input
                            type="text"
                            value={authCode}
                            onChange={(e) => setAuthCode(e.target.value)}
                            className="adm-input font-mono font-bold"
                            placeholder="예: BIZI0011"
                        />
                    </div>

                    {/* 섹션 3: 고객 및 접수 정보 확인 */}
                    <div className="adm-section-label">3. 전송할 고객 정보 및 통화 요청 설정</div>
                    <div className="adm-details-list">
                        <div className="adm-detail-item">
                            <span>고객명</span>
                            <div className="flex items-center gap-2">
                                <strong>{application.customerName}</strong>
                                {renderCopyBtn("customerName", application.customerName || "", "고객명")}
                            </div>
                        </div>
                        <div className="adm-detail-item">
                            <span>고객 연락처</span>
                            <div className="flex items-center gap-2">
                                <strong className="font-mono text-[#163a6b]">{formattedCustomerPhone}</strong>
                                {renderCopyBtn("customerPhone", formattedCustomerPhone, "고객 연락처")}
                            </div>
                        </div>
                        <div className="adm-detail-item">
                            <span>상품명 (고정)</span>
                            <strong>더해피 450 ONE_R1</strong>
                        </div>
                        <div className="adm-detail-item">
                            <span>가입 방법</span>
                            <strong>전자계약</strong>
                        </div>
                    </div>

                    <div className="adm-field-grid">
                        <div className="adm-field full">
                            <label>구좌 수</label>
                            <div className="adm-segmented w-full grid grid-cols-3">
                                {["1", "2", "3"].map((qty) => (
                                    <button
                                        key={qty}
                                        type="button"
                                        onClick={() => setOrderQty(qty)}
                                        className={`justify-center ${orderQty === qty ? "active" : ""}`}
                                    >
                                        {qty}구좌
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="adm-field">
                            <div className="flex items-center justify-between gap-2">
                                <label>통화 요청 날짜</label>
                                {renderCopyBtn("callDate", callDate, "통화 요청 날짜")}
                            </div>
                            <input
                                type="date"
                                value={callDate}
                                onChange={(e) => setCallDate(e.target.value)}
                                className="adm-input font-mono"
                            />
                        </div>

                        <div className="adm-field">
                            <div className="flex items-center justify-between gap-2">
                                <label>통화 요청 시간</label>
                                {renderCopyBtn("callTime", callTime, "통화 요청 시간")}
                            </div>
                            <select
                                value={callTime}
                                onChange={(e) => setCallTime(e.target.value)}
                                className="adm-select"
                            >
                                <option value="10:00 ~ 11:00">10:00 ~ 11:00</option>
                                <option value="11:00 ~ 12:00">11:00 ~ 12:00</option>
                                <option value="14:00 ~ 15:00">14:00 ~ 15:00</option>
                                <option value="15:00 ~ 16:00">15:00 ~ 16:00</option>
                                <option value="16:00 ~ 17:00">16:00 ~ 17:00</option>
                                <option value="17:00 ~ 18:00">17:00 ~ 18:00</option>
                            </select>
                        </div>

                        <div className="adm-field full">
                            <div className="flex items-center justify-between gap-2">
                                <label>특이사항 (비고)</label>
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-[#788699] font-mono">{memo.length}/240</span>
                                    {renderCopyBtn("memo", memo, "특이사항")}
                                </div>
                            </div>
                            <textarea
                                value={memo}
                                onChange={(e) => setMemo(e.target.value.substring(0, 240))}
                                placeholder="특이사항 기재"
                                rows={2}
                                className="adm-textarea !min-h-[68px]"
                            />
                        </div>
                    </div>

                    {/* 당일 재접수/중복 체크 해제 옵션 */}
                    <div className="adm-note-card flex items-center justify-between">
                        <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-[#162438]">
                            <input
                                type="checkbox"
                                checked={allowDuplicate}
                                onChange={(e) => setAllowDuplicate(e.target.checked)}
                                className="w-4 h-4 rounded cursor-pointer accent-[#163a6b]"
                            />
                            <span>당일 재접수 허용 (소노 전산 중복 체크 해제)</span>
                        </label>
                        {allowDuplicate && (
                            <span className="adm-pill orange">
                                기접수 건 덮어쓰기 전송
                            </span>
                        )}
                    </div>
            </div>
        </AdminDrawer>
    );
}
