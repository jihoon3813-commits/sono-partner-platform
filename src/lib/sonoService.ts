/**
 * 소노아임레디(THEHAPPYONE) 웹 접수 연동 서비스
 * 대상 사이트: https://direct.sonoimready.com/THEHAPPYONE/write
 */

import { formatPhoneNumber } from './phoneUtils';
import { getDefaultCallDateTime, getSonoBusinessHoursStatus } from './callTimeUtils';

export interface SonoRegisterInput {
    customerName: string;
    customerPhone: string;
    authCode?: string; // 파트너별 인증코드 (기본 fallback: 'BIZI0011')
    orderQty?: string | number; // 구좌수 (1, 2, 3) 기본 1
    preferredContactTime?: string; // 희망 통화 시간
    callDate?: string; // 통화 요청 날짜 (YYYY-MM-DD)
    callTime?: string; // 통화 요청 시간 (예: "10:00 ~ 11:00")
    partnerName?: string;
    inquiry?: string;
    memo?: string;
    sellerName?: string; // 판매사원 성명 (기본: 김지훈)
    sellerPhone?: string; // 판매자 연락처 (기본: 01043223813)
    sellerBirthDay?: string; // 판매자 생년월일 8자리 (기본: 19811115)
    allowDuplicate?: boolean; // 당일 재접수/중복 접수 허용 여부 (true 시 isDuplicate: 'false' 전송)
}

export const SONO_WAF_BLOCK_CODE = -429;
const SESSION_TTL_MS = 3 * 60 * 1000; // 동일 인증코드/판매자 일괄 접수 시 3분간 세션 재사용

export interface SonoRegisterResult {
    success: boolean;
    status: 'SUCCESS' | 'DUPLICATE' | 'FAILED';
    code: number;
    message: string;
    agentNm?: string;
    authCodeUsed: string;
    timestamp: string;
    wafBlocked?: boolean;
}

class SonoWafBlockError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'SonoWafBlockError';
    }
}

interface CachedSonoSession {
    cookieStr: string;
    c5r7t: string;
    createdAt: number;
    verifiedAuthCodes: Map<string, string>; // authCode -> sllrPart
    verifiedSellers: Set<string>; // `${sellerName}|${sellerPhone}|${sellerBirthDay}`
}

let cachedSession: CachedSonoSession | null = null;

function clearCachedSession() {
    cachedSession = null;
}

function isWafBlockResponse(text: string): boolean {
    if (!text) return false;
    const sample = text.slice(0, 4000);
    return /web firewall security policies have been blocked/i.test(sample)
        || /contrary to the web firewall/i.test(sample)
        || /웹\s*방화벽.*차단|보안\s*정책.*차단/.test(sample);
}

function buildWafBlockMessage(stage: string, httpStatus?: number): string {
    const statusSuffix = httpStatus ? ` (HTTP ${httpStatus})` : '';
    return `소노아임레디 웹 방화벽(WAF)에 의해 요청이 차단되었습니다 [${stage}${statusSuffix}]. 반복 호출 시 차단 시간이 길어질 수 있으므로 잠시 후 다시 시도하거나 소노 웹 페이지에서 직접 접수해 주세요.`;
}

function extractCookies(pageRes: Response): string {
    const setCookieHeaders = pageRes.headers.getSetCookie
        ? pageRes.headers.getSetCookie()
        : [pageRes.headers.get('set-cookie') || ''];

    const cookieMap = new Map<string, string>();
    setCookieHeaders.forEach(header => {
        if (!header) return;
        header.split(';').forEach(part => {
            const [key, ...val] = part.trim().split('=');
            if (key && val.length > 0 && !['path', 'domain', 'expires', 'httponly', 'samesite'].includes(key.toLowerCase())) {
                cookieMap.set(key, val.join('='));
            }
        });
    });

    return Array.from(cookieMap.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
}

function buildCommonHeaders(c5r7t: string, cookieStr: string): Record<string, string> {
    return {
        'Content-Type': 'application/json',
        'C5R7T': c5r7t,
        'Cookie': cookieStr,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
        'X-Requested-With': 'XMLHttpRequest',
        'Referer': 'https://direct.sonoimready.com/THEHAPPYONE/write',
        'Origin': 'https://direct.sonoimready.com'
    };
}

async function createFreshSonoSession(): Promise<CachedSonoSession> {
    const pageRes = await fetch('https://direct.sonoimready.com/THEHAPPYONE/write', {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
            'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
            'Cache-Control': 'no-cache',
            'Sec-Ch-Ua': '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
            'Sec-Ch-Ua-Mobile': '?0',
            'Sec-Ch-Ua-Platform': '"Windows"',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Site': 'none',
            'Sec-Fetch-User': '?1',
            'Upgrade-Insecure-Requests': '1'
        },
        cache: 'no-store'
    });

    const html = await pageRes.text();

    if (isWafBlockResponse(html)) {
        clearCachedSession();
        throw new SonoWafBlockError(buildWafBlockMessage('접수 페이지 로드', pageRes.status));
    }

    if (!pageRes.ok) {
        clearCachedSession();
        throw new Error(`페이지 접속 실패 (HTTP ${pageRes.status} ${pageRes.statusText})`);
    }

    const cookieStr = extractCookies(pageRes);
    const tokenMatch = html.match(/name=["']_c5r7t["']\s+value=["']([^"']+)["']/i)
        || html.match(/value=["']([^"']+)["']\s+name=["']_c5r7t["']/i)
        || html.match(/<input[^>]*name=["']_c5r7t["'][^>]*value=["']([^"']+)["']/i)
        || html.match(/<input[^>]*value=["']([^"']+)["'][^>]*name=["']_c5r7t["']/i)
        || html.match(/_c5r7t["']?\s*[:=]\s*["']([^"']+)["']/i);

    if (!tokenMatch || !tokenMatch[1]) {
        clearCachedSession();
        const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
        const title = titleMatch ? titleMatch[1].trim() : '제목없음';
        const cleanSnippet = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 100);
        throw new Error(`보안 토큰(_c5r7t)을 찾을 수 없습니다. (응답길이: ${html.length}, 페이지: "${title}", 본문: "${cleanSnippet}")`);
    }

    const session: CachedSonoSession = {
        cookieStr,
        c5r7t: tokenMatch[1],
        createdAt: Date.now(),
        verifiedAuthCodes: new Map(),
        verifiedSellers: new Set()
    };
    cachedSession = session;
    return session;
}

async function getOrCreateSonoSession(): Promise<{ session: CachedSonoSession; reused: boolean }> {
    if (cachedSession && (Date.now() - cachedSession.createdAt) < SESSION_TTL_MS) {
        return { session: cachedSession, reused: true };
    }
    const session = await createFreshSonoSession();
    return { session, reused: false };
}

async function readJsonChecked(res: Response, stage: string): Promise<any> {
    const rawText = await res.text();

    if (isWafBlockResponse(rawText)) {
        clearCachedSession();
        throw new SonoWafBlockError(buildWafBlockMessage(stage, res.status));
    }

    if (!res.ok) {
        clearCachedSession();
        throw new Error(`${stage} 요청 실패 (HTTP ${res.status})`);
    }

    try {
        return JSON.parse(rawText);
    } catch {
        clearCachedSession();
        const snippet = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 100);
        throw new Error(`${stage} 응답 파싱 실패 (HTTP ${res.status}, 본문: "${snippet}")`);
    }
}

async function prepareVerifiedSession(
    authCode: string,
    sellerName: string,
    sellerPhone: string,
    sellerBirthDay: string,
    nowIso: string,
    allowRetryWithFreshSession = true
): Promise<
    | { ok: true; session: CachedSonoSession; sllrPart: string; commonHeaders: Record<string, string> }
    | { ok: false; result: SonoRegisterResult }
> {
    const sellerKey = `${sellerName}|${sellerPhone}|${sellerBirthDay}`;
    const { session, reused } = await getOrCreateSonoSession();
    const commonHeaders = buildCommonHeaders(session.c5r7t, session.cookieStr);

    try {
        // Step 2: 소속 인증코드 확인 (동일 세션 내 캐시 시 생략)
        let sllrPart = session.verifiedAuthCodes.get(authCode);
        if (!sllrPart) {
            const authRes = await fetch('https://direct.sonoimready.com/service/product/selectAuthCode', {
                method: 'POST',
                headers: commonHeaders,
                body: JSON.stringify({
                    b2bStts: 'THEHAPPYONE',
                    b2bNm: '더해피원',
                    oscCd: 'THEHAPPYONE',
                    authCd: authCode
                })
            });

            const authJson = await readJsonChecked(authRes, '소속 인증');
            if (!authJson.data || !authJson.data.result) {
                return {
                    ok: false,
                    result: {
                        success: false,
                        status: 'FAILED',
                        code: -10,
                        message: `유효하지 않은 소노접수 인증코드입니다: ${authCode}`,
                        authCodeUsed: authCode,
                        timestamp: nowIso
                    }
                };
            }

            sllrPart = String(authJson.data.agentNm || '더해피원');
            session.verifiedAuthCodes.set(authCode, sllrPart);
        }

        // Step 3: 판매사원 정보 확인 (동일 세션 내 캐시 시 생략)
        if (!session.verifiedSellers.has(sellerKey)) {
            const agentRes = await fetch('https://direct.sonoimready.com/service/product/selectAgentInfo', {
                method: 'POST',
                headers: commonHeaders,
                body: JSON.stringify({
                    name: sellerName,
                    hp: sellerPhone,
                    birthDay: sellerBirthDay,
                    empNum: '',
                    agentNum: '',
                    ci: ''
                })
            });

            const agentJson = await readJsonChecked(agentRes, '판매사원 검증');
            if (!agentJson.data || agentJson.data.result !== 1) {
                return {
                    ok: false,
                    result: {
                        success: false,
                        status: 'FAILED',
                        code: -20,
                        message: `판매자 정보 검증 실패 (성명: ${sellerName}, 결과코드: ${agentJson.data?.result ?? 'null'})`,
                        authCodeUsed: authCode,
                        timestamp: nowIso
                    }
                };
            }

            session.verifiedSellers.add(sellerKey);
        }

        return { ok: true, session, sllrPart, commonHeaders };
    } catch (err) {
        if (err instanceof SonoWafBlockError) {
            throw err;
        }
        // 재사용 세션이 만료되었거나 비정상 응답인 경우에만 읽기 전용 검증 단계를 1회 재시도
        if (reused && allowRetryWithFreshSession) {
            clearCachedSession();
            return prepareVerifiedSession(authCode, sellerName, sellerPhone, sellerBirthDay, nowIso, false);
        }
        throw err;
    }
}

// 통화 요청 날짜 및 시간 계산 헬퍼
function getCallDateAndTime(preferredTime?: string) {
    return getDefaultCallDateTime(preferredTime);
}

export async function registerToSonoImready(input: SonoRegisterInput): Promise<SonoRegisterResult> {
    const authCode = (input.authCode || 'BIZI0011').trim();
    const sellerName = input.sellerName || '김지훈';
    const sellerPhone = (input.sellerPhone || '01043223813').replace(/[^0-9]/g, '');
    const sellerBirthDay = (input.sellerBirthDay || '19811115').replace(/[^0-9]/g, '');

    const cleanCustomerName = (input.customerName || '').trim();
    const rawCustomerPhone = (input.customerPhone || '').replace(/[^0-9]/g, '');

    // 소노아임레디 웹 접수 전산은 '010-XXXX-XXXX' 형태의 하이픈 포맷팅된 번호를 파싱합니다.
    // 숫자만 전송 시 소노 전산에서 3자리/3자리/4자리(010-998-0529 등)로 잘못 분할 인식되는 문제가 발생하므로 하이픈 포맷 적용
    const formattedCustomerPhone = formatPhoneNumber(rawCustomerPhone);

    const nowIso = new Date(Date.now() + 9 * 3600000).toISOString().replace('Z', '+09:00');

    if (!cleanCustomerName) {
        return {
            success: false,
            status: 'FAILED',
            code: -99,
            message: '고객명이 누락되었습니다.',
            authCodeUsed: authCode,
            timestamp: nowIso
        };
    }

    if (!rawCustomerPhone || rawCustomerPhone.length < 10) {
        return {
            success: false,
            status: 'FAILED',
            code: -99,
            message: '고객 연락처가 올바르지 않습니다.',
            authCodeUsed: authCode,
            timestamp: nowIso
        };
    }

    const businessHours = getSonoBusinessHoursStatus();
    if (!businessHours.isOpen) {
        return {
            success: false,
            status: 'FAILED',
            code: -403,
            message: businessHours.reason,
            authCodeUsed: authCode,
            timestamp: nowIso
        };
    }

    try {
        // Step 1~3: 세션 획득 및 인증코드/판매사원 검증 (동일 세션 내 중복 호출 생략)
        const prepared = await prepareVerifiedSession(authCode, sellerName, sellerPhone, sellerBirthDay, nowIso);
        if (!prepared.ok) {
            return prepared.result;
        }
        const { sllrPart, commonHeaders } = prepared;

        // Step 4: 고객 상담 데이터 전송 (insertConsultData)
        const defaultCall = getCallDateAndTime(input.preferredContactTime);
        const callDate = input.callDate || defaultCall.callDate;
        const callTime = input.callTime || defaultCall.callTime;
        const orderQty = String(input.orderQty || '1');

        // 특이사항(비고): 파트너명 등 접두사를 일절 붙이지 않고, 사용자가 직접 기재한 memo만 전송 (기본값: 빈칸)
        const memoText = (input.memo || '').trim().substring(0, 240);

        const consultPayload = {
            b2bStts: 'THEHAPPYONE',
            b2bCd: '',
            b2bNm: '더해피원',
            isDuplicate: input.allowDuplicate ? 'false' : 'true',
            sllrPart: sllrPart,
            agentEmpNm: sellerName,
            sllrCtel: sellerPhone,
            birthDay: sellerBirthDay,
            name: cleanCustomerName,
            hp: formattedCustomerPhone,
            callDate: callDate,
            callTime: callTime,
            joinType: '2', // 전자계약
            orderQty: orderQty,
            prdctCd: 'THEHAPPYONE1',
            prdctNm: '더해피 450 ONE_R1',
            memo: memoText,
            agree: 'on'
        };

        const consultRes = await fetch('https://direct.sonoimready.com/service/product/insertConsultData', {
            method: 'POST',
            headers: commonHeaders,
            body: JSON.stringify(consultPayload)
        });

        const consultJson = await readJsonChecked(consultRes, '상담 접수 전송');
        const resultCode = consultJson.data;

        if (resultCode === 1) {
            return {
                success: true,
                status: 'SUCCESS',
                code: 1,
                message: '소노아임레디 상담 신청이 정상 완료되었습니다.',
                agentNm: sllrPart,
                authCodeUsed: authCode,
                timestamp: nowIso
            };
        } else if (resultCode === -2) {
            return {
                success: true,
                status: 'DUPLICATE',
                code: -2,
                message: '오늘 이미 소노 전산에 정상 접수된 고객입니다. (당일 접수건 확인)',
                agentNm: sllrPart,
                authCodeUsed: authCode,
                timestamp: nowIso
            };
        } else {
            // 예상 외 응답 코드일 경우 다음 건은 새 세션으로 시도하도록 캐시 초기화
            clearCachedSession();
            return {
                success: false,
                status: 'FAILED',
                code: typeof resultCode === 'number' ? resultCode : -1,
                message: `소노아임레디 접수 처리 실패 (응답코드: ${resultCode})`,
                agentNm: sllrPart,
                authCodeUsed: authCode,
                timestamp: nowIso
            };
        }

    } catch (err: any) {
        if (err instanceof SonoWafBlockError) {
            console.error('[SonoService WAF Blocked]', err.message);
            return {
                success: false,
                status: 'FAILED',
                code: SONO_WAF_BLOCK_CODE,
                message: err.message,
                authCodeUsed: authCode,
                timestamp: nowIso,
                wafBlocked: true
            };
        }
        console.error('[SonoService Error]', err);
        return {
            success: false,
            status: 'FAILED',
            code: -500,
            message: `소노아임레디 통신 중 오류: ${err.message || String(err)}`,
            authCodeUsed: authCode,
            timestamp: nowIso
        };
    }
}
