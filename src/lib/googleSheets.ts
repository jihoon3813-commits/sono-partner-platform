import crypto from "crypto";
import fs from "fs";
import path from "path";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api";
import {
    DEFAULT_SPREADSHEET_ID,
    DEFAULT_RECRUITER_NAME,
    maskPhoneForSheet,
    isValidMaskedPhone,
    phonesMatch,
    normalizeSheetDate,
    classifySheetTab,
    getKSTToday,
} from "./googleSheetsUtils";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";

interface ServiceAccountCreds {
    clientEmail: string;
    privateKey: string;
}

interface CachedAccessToken {
    token: string;
    expiresAt: number;
    clientEmail: string;
}

let cachedToken: CachedAccessToken | null = null;
let cachedOAuthToken: {
    token: string;
    expiresAt: number;
    email: string;
    refreshToken: string;
} | null = null;

export function clearServerOAuthAccessCache(): void {
    cachedOAuthToken = null;
}

async function getAccessTokenFromRefreshToken(): Promise<{
    accessToken: string;
    clientEmail: string;
} | null> {
    const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
    const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();
    if (!clientSecret || !convexUrl) return null;

    const convex = new ConvexHttpClient(convexUrl);
    const saved = await convex
        .query(api.googleSheets.getOAuthRefreshToken, {})
        .catch(() => null);

    const refreshToken = saved?.refreshToken?.trim();
    const clientId = (
        saved?.oauthClientId ||
        process.env.GOOGLE_OAUTH_CLIENT_ID ||
        ""
    ).trim();

    if (!refreshToken || !clientId) return null;

    if (
        cachedOAuthToken &&
        cachedOAuthToken.refreshToken === refreshToken &&
        cachedOAuthToken.expiresAt > Date.now() + 60_000
    ) {
        return {
            accessToken: cachedOAuthToken.token,
            clientEmail: cachedOAuthToken.email || "OAuth 사용자 계정",
        };
    }

    const res = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            refresh_token: refreshToken,
            grant_type: "refresh_token",
        }).toString(),
        cache: "no-store",
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) {
        const errCode = data?.error || "";
        if (errCode === "invalid_grant") {
            cachedOAuthToken = null;
            throw new Error(
                "Google OAuth 장기 연결(Refresh Token)이 만료되었거나 취소되었습니다. 환경설정 > 구글 시트 연동에서 다시 로그인해 주세요."
            );
        }
        throw new Error(
            `Google OAuth 토큰 자동 갱신 실패 (${res.status}): ${
                data?.error_description || errCode || "unknown"
            }`
        );
    }

    const email = saved?.connectedEmail || "OAuth 사용자 계정";
    cachedOAuthToken = {
        token: data.access_token,
        expiresAt: Date.now() + Number(data.expires_in || 3500) * 1000,
        email,
        refreshToken,
    };

    return {
        accessToken: data.access_token,
        clientEmail: email,
    };
}

/**
 * 서비스 계정 인증 정보 로드 (환경변수 우선, 로컬 JSON 파일 fallback)
 */
export function getServiceAccountCredentials(): ServiceAccountCreds | null {
    const envEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
    const envKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();

    if (envEmail && envKey) {
        return { clientEmail: envEmail, privateKey: envKey };
    }

    // 로컬 개발 환경 fallback: 프로젝트 루트의 서비스 계정 JSON 파일 탐색
    try {
        const rootDir = process.cwd();
        const files = fs.readdirSync(rootDir);
        const saFile = files.find(
            (f) => f.startsWith("sono-partner-platform-") && f.endsWith(".json")
        );
        if (saFile) {
            const raw = fs.readFileSync(path.join(rootDir, saFile), "utf8");
            const parsed = JSON.parse(raw);
            if (parsed.client_email && parsed.private_key) {
                return {
                    clientEmail: String(parsed.client_email).trim(),
                    privateKey: String(parsed.private_key).trim(),
                };
            }
        }
    } catch {
        // ignore fs errors on serverless
    }

    return null;
}

export function getDefaultSpreadsheetId(): string {
    return (
        process.env.LIFEJOY_GOOGLE_SHEETS_ID?.trim() ||
        DEFAULT_SPREADSHEET_ID
    );
}

function base64UrlEncode(input: Buffer | string): string {
    const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
    return buf
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
}

/**
 * Google Sheets API용 Access Token 반환
 * 1순위: 브라우저에서 전달된 사용자 OAuth Access Token
 * 2순위: DB에 저장된 OAuth Refresh Token으로 자동 갱신 (1시간 만료 없이 장기 유지)
 * 3순위: 서비스 계정 JWT 인증 (시트에 서비스 계정이 공유된 경우)
 */
export async function getGoogleSheetsAccessToken(overrideAccessToken?: string): Promise<{
    accessToken: string;
    clientEmail: string;
    authMode: "oauth" | "oauth_refresh" | "service_account";
}> {
    if (overrideAccessToken && overrideAccessToken.trim().length > 10) {
        return {
            accessToken: overrideAccessToken.trim(),
            clientEmail: "OAuth 사용자 계정",
            authMode: "oauth",
        };
    }

    const refreshed = await getAccessTokenFromRefreshToken();
    if (refreshed) {
        return {
            accessToken: refreshed.accessToken,
            clientEmail: refreshed.clientEmail,
            authMode: "oauth_refresh",
        };
    }

    const creds = getServiceAccountCredentials();
    if (!creds) {
        throw new Error(
            "Google 계정 로그인이 필요합니다. [구글 계정 로그인] 버튼으로 시트 권한이 있는 계정(예: lifenjoy0296@gmail.com)을 연결해 주세요."
        );
    }

    if (
        cachedToken &&
        cachedToken.clientEmail === creds.clientEmail &&
        cachedToken.expiresAt > Date.now() + 60_000
    ) {
        return {
            accessToken: cachedToken.token,
            clientEmail: creds.clientEmail,
            authMode: "service_account",
        };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claimSet = base64UrlEncode(
        JSON.stringify({
            iss: creds.clientEmail,
            scope: SHEETS_SCOPE,
            aud: TOKEN_URL,
            exp: nowSec + 3600,
            iat: nowSec,
        })
    );
    const unsignedJwt = `${header}.${claimSet}`;
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(unsignedJwt);
    signer.end();
    const signature = base64UrlEncode(signer.sign(creds.privateKey));
    const assertion = `${unsignedJwt}.${signature}`;

    const res = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
            assertion,
        }).toString(),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Google OAuth 토큰 발급 실패 (${res.status}): ${text}`);
    }

    const data = await res.json();
    if (!data.access_token) {
        throw new Error("Google OAuth 응답에 access_token이 없습니다.");
    }

    cachedToken = {
        token: data.access_token,
        expiresAt: Date.now() + Number(data.expires_in || 3500) * 1000,
        clientEmail: creds.clientEmail,
    };

    return {
        accessToken: data.access_token,
        clientEmail: creds.clientEmail,
        authMode: "service_account",
    };
}

export interface SheetTabMeta {
    sheetId: number;
    title: string;
    rowCount: number;
    columnCount: number;
}

export interface SpreadsheetMeta {
    spreadsheetId: string;
    title: string;
    sheets: SheetTabMeta[];
    serviceAccountEmail: string;
}

/**
 * 스프레드시트 메타데이터(제목, 시트 탭 목록) 조회
 */
export async function getSpreadsheetMeta(
    spreadsheetId: string = getDefaultSpreadsheetId(),
    overrideAccessToken?: string
): Promise<SpreadsheetMeta> {
    const { accessToken, clientEmail, authMode } = await getGoogleSheetsAccessToken(
        overrideAccessToken
    );
    const url = `${SHEETS_API_BASE}/${encodeURIComponent(
        spreadsheetId
    )}?fields=properties.title,sheets.properties(sheetId,title,gridProperties)`;

    const res = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
    });

    if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const msg = errBody?.error?.message || `HTTP ${res.status}`;
        if (res.status === 401) {
            throw new Error(
                "Google 로그인 인증이 만료되었습니다. [구글 계정 로그인] 버튼으로 다시 로그인해 주세요."
            );
        }
        if (res.status === 403) {
            if (authMode === "oauth" || authMode === "oauth_refresh") {
                throw new Error(
                    `현재 로그인된 Google 계정에 해당 시트 접근 권한이 없습니다. 시트를 공유받은 계정(예: lifenjoy0296@gmail.com)으로 다시 로그인해 주세요. (${msg})`
                );
            }
            throw new Error(
                `구글 시트 접근 권한이 없습니다. 상단의 [구글 계정 로그인] 버튼으로 시트를 공유받은 본인 계정(예: lifenjoy0296@gmail.com)을 연결해 주세요.`
            );
        }
        throw new Error(`구글 시트 메타데이터 조회 실패: ${msg}`);
    }

    const data = await res.json();
    const sheets: SheetTabMeta[] = (data.sheets || []).map((s: any) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title ?? "",
        rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
        columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    }));

    return {
        spreadsheetId,
        title: data.properties?.title || "",
        sheets,
        serviceAccountEmail: clientEmail,
    };
}

/**
 * 특정 시트 범위 값 조회 (2D 문자열 배열)
 */
export async function readSheetValues(
    spreadsheetId: string,
    sheetName: string,
    rangeA1: string = "A1:Z1000",
    overrideAccessToken?: string
): Promise<string[][]> {
    const { accessToken, authMode } = await getGoogleSheetsAccessToken(overrideAccessToken);
    const fullRange = `'${sheetName.replace(/'/g, "''")}'!${rangeA1}`;
    const url = `${SHEETS_API_BASE}/${encodeURIComponent(
        spreadsheetId
    )}/values/${encodeURIComponent(fullRange)}?valueRenderOption=FORMATTED_VALUE`;

    const res = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
    });

    if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const msg = errBody?.error?.message || `HTTP ${res.status}`;
        if (res.status === 401) {
            throw new Error(
                "Google 로그인 인증이 만료되었습니다. [구글 계정 로그인]으로 다시 연결해 주세요."
            );
        }
        if (res.status === 403) {
            throw new Error(
                authMode === "oauth" || authMode === "oauth_refresh"
                    ? "현재 로그인된 Google 계정에 시트 읽기 권한이 없습니다. lifenjoy0296@gmail.com 등 권한이 있는 계정으로 로그인해 주세요."
                    : "구글 시트 접근 권한이 없습니다. [구글 계정 로그인] 버튼으로 시트를 공유받은 계정을 연결해 주세요."
            );
        }
        throw new Error(`시트 '${sheetName}' 읽기 실패: ${msg}`);
    }

    const data = await res.json();
    return Array.isArray(data.values) ? data.values : [];
}

export interface HeaderColumnMap {
    headerRowIndex: number; // 1-based row index
    totalColumns: number;
    no?: number;
    applicationDate?: number;
    channel?: number;
    recruiter?: number;
    customerName?: number;
    phone?: number;
    appliedSlots?: number;
    joinedSlots?: number;
    joinDate?: number;
    regDate?: number;
    transferDate?: number;
    paymentMethod?: number;
    cancelProcessing?: number;
    withdrawalProcessing?: number;
    consultResult?: number;
    callResult?: number;
    remarks?: number;
    salesPerson?: number;
    appliance?: number;
    preferredTime?: number;
}

/**
 * 시트 상단(1~6행)에서 헤더 행과 컬럼 인덱스(0-based)를 자동 감지
 */
export function detectHeaderColumns(rows: string[][]): HeaderColumnMap | null {
    const maxScan = Math.min(rows.length, 6);
    for (let r = 0; r < maxScan; r++) {
        const row = rows[r] || [];
        const normalized = row.map((c) => String(c || "").replace(/\s+/g, "").trim());
        const hasName = normalized.some((c) => c === "가입자" || c === "이름" || c === "고객명");
        const hasPhone = normalized.some((c) => c === "전화번호" || c === "연락처");
        if (!hasName || !hasPhone) continue;

        const map: HeaderColumnMap = {
            headerRowIndex: r + 1,
            totalColumns: row.length,
        };

        normalized.forEach((col, idx) => {
            if (col === "NO" || col === "NO." || col === "번호") map.no = idx;
            else if (col === "신청일" || col === "요청일") map.applicationDate = idx;
            else if (col === "채널명" || col === "판매채널") map.channel = idx;
            else if (col === "모집인" || col === "판매자") map.recruiter = idx;
            else if (col === "가입자" || col === "이름" || col === "고객명") map.customerName = idx;
            else if (col === "전화번호" || col === "연락처") map.phone = idx;
            else if (col === "신청구좌" || col === "구좌") map.appliedSlots = idx;
            else if (col === "가입구좌") map.joinedSlots = idx;
            else if (col === "가입일") map.joinDate = idx;
            else if (col === "등록일") map.regDate = idx;
            else if (col === "이체일자") map.transferDate = idx;
            else if (col === "납입방법") map.paymentMethod = idx;
            else if (col === "해약처리") map.cancelProcessing = idx;
            else if (col === "청약철회") map.withdrawalProcessing = idx;
            else if (col === "상담결과") map.consultResult = idx;
            else if (col === "통화결과") map.callResult = idx;
            else if (col.includes("특이사항") || col.includes("비고")) map.remarks = idx;
            else if (col === "영업인" || col === "영업자") map.salesPerson = idx;
            else if (col === "가전") map.appliance = idx;
            else if (col.includes("희망일시")) map.preferredTime = idx;
        });

        return map;
    }
    return null;
}

function columnIndexToLetter(colIndex: number): string {
    let letter = "";
    let n = colIndex + 1;
    while (n > 0) {
        const rem = (n - 1) % 26;
        letter = String.fromCharCode(65 + rem) + letter;
        n = Math.floor((n - 1) / 26);
    }
    return letter;
}

export interface RegisterCustomerToSheetInput {
    spreadsheetId?: string;
    accessToken?: string;
    sheetName: string;
    applicationDate?: string;
    channelName: string;
    recruiterName?: string;
    customerName: string;
    customerPhone: string;
    appliedSlots?: string;
    salesPerson?: string;
    appliance?: string;
    preferredTime?: string;
    remarks?: string;
    allowDuplicate?: boolean;
    overwriteExisting?: boolean;
    existingSheetName?: string;
    existingRowIndex?: number;
}

export interface RegisterCustomerToSheetResult {
    sheetName: string;
    rowIndex: number;
    no: number;
    maskedPhone: string;
    skippedDuplicate: boolean;
    updatedExisting: boolean;
    movedFromSheet?: string;
    yellowHighlighted: boolean;
}

/**
 * 신규 고객을 지정된 구글 시트 탭에 등록하고, 전화번호 마스킹(010-####-0000) 검증 및
 * 등록된 행 전체에 노란색 음영을 적용합니다.
 */
export async function registerCustomerToSheet(
    input: RegisterCustomerToSheetInput
): Promise<RegisterCustomerToSheetResult> {
    const spreadsheetId = input.spreadsheetId || getDefaultSpreadsheetId();
    const maskedPhone = maskPhoneForSheet(input.customerPhone);
    if (!isValidMaskedPhone(maskedPhone)) {
        throw new Error(
            `전화번호 마스킹 형식(010-####-0000)이 올바르지 않습니다. 입력값: "${input.customerPhone}" → 변환값: "${maskedPhone}"`
        );
    }

    const customerName = input.customerName.trim();
    if (!customerName) {
        throw new Error("가입자명이 비어 있습니다.");
    }

    const meta = await getSpreadsheetMeta(spreadsheetId, input.accessToken);
    const targetTab = meta.sheets.find(
        (s) => s.title.replace(/\s+/g, "") === input.sheetName.replace(/\s+/g, "")
    );
    if (!targetTab) {
        throw new Error(
            `스프레드시트에 '${input.sheetName}' 시트가 존재하지 않습니다. (사용 가능: ${meta.sheets
                .map((s) => s.title)
                .join(", ")})`
        );
    }

    const { accessToken } = await getGoogleSheetsAccessToken(input.accessToken);
    const normCustName = customerName.replace(/\s+/g, "");
    let movedFromSheet: string | undefined;

    // 재등록 시 대상 시트가 기존 등록 시트와 다르면 기존 시트에서 해당 고객 행 삭제
    if (
        input.existingSheetName &&
        input.existingSheetName.replace(/\s+/g, "") !== targetTab.title.replace(/\s+/g, "")
    ) {
        const oldTab = meta.sheets.find(
            (s) =>
                s.title.replace(/\s+/g, "") ===
                input.existingSheetName!.replace(/\s+/g, "")
        );
        if (oldTab) {
            const oldRows = await readSheetValues(
                spreadsheetId,
                oldTab.title,
                "A1:Z1000",
                input.accessToken
            );
            const oldColMap = detectHeaderColumns(oldRows);
            if (oldColMap && oldColMap.customerName !== undefined && oldColMap.phone !== undefined) {
                let deleteRow0 = -1;
                if (
                    input.existingRowIndex &&
                    input.existingRowIndex > oldColMap.headerRowIndex &&
                    input.existingRowIndex <= oldRows.length
                ) {
                    const candidate = oldRows[input.existingRowIndex - 1] || [];
                    const cName = String(candidate[oldColMap.customerName] || "")
                        .trim()
                        .replace(/\s+/g, "");
                    const cPhone = String(candidate[oldColMap.phone] || "").trim();
                    if (cName === normCustName && phonesMatch(cPhone, maskedPhone)) {
                        deleteRow0 = input.existingRowIndex - 1;
                    }
                }
                if (deleteRow0 < 0) {
                    for (let r = oldColMap.headerRowIndex; r < oldRows.length; r++) {
                        const row = oldRows[r] || [];
                        const rName = String(row[oldColMap.customerName] || "")
                            .trim()
                            .replace(/\s+/g, "");
                        const rPhone = String(row[oldColMap.phone] || "").trim();
                        if (rName === normCustName && phonesMatch(rPhone, maskedPhone)) {
                            deleteRow0 = r;
                            break;
                        }
                    }
                }
                if (deleteRow0 >= 0) {
                    const delRes = await fetch(
                        `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
                        {
                            method: "POST",
                            headers: {
                                Authorization: `Bearer ${accessToken}`,
                                "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                                requests: [
                                    {
                                        deleteDimension: {
                                            range: {
                                                sheetId: oldTab.sheetId,
                                                dimension: "ROWS",
                                                startIndex: deleteRow0,
                                                endIndex: deleteRow0 + 1,
                                            },
                                        },
                                    },
                                ],
                            }),
                        }
                    );
                    if (delRes.ok) {
                        movedFromSheet = oldTab.title;
                    }
                }
            }
        }
    }

    const rows = await readSheetValues(
        spreadsheetId,
        targetTab.title,
        "A1:Z1000",
        input.accessToken
    );
    const colMap = detectHeaderColumns(rows);
    if (!colMap || colMap.customerName === undefined || colMap.phone === undefined) {
        throw new Error(`'${targetTab.title}' 시트에서 헤더 행(가입자/전화번호)을 찾을 수 없습니다.`);
    }

    // 마지막 실제 데이터 행(가입자 셀이 채워진 마지막 행) 및 기존 행 탐색
    let lastDataRow0 = colMap.headerRowIndex - 1; // 0-based
    let lastNo = 0;
    let existingMatchRow0 = -1;
    let existingMatchNo = 0;

    for (let r = colMap.headerRowIndex; r < rows.length; r++) {
        const row = rows[r] || [];
        const rName = String(row[colMap.customerName] || "").trim();
        const rPhone = String(row[colMap.phone] || "").trim();
        if (rName !== "") {
            lastDataRow0 = r;
            let rowNo = 0;
            if (colMap.no !== undefined) {
                const nVal = Number(String(row[colMap.no] || "").trim());
                if (!Number.isNaN(nVal) && nVal > 0) {
                    lastNo = nVal;
                    rowNo = nVal;
                }
            }

            if (
                rName.replace(/\s+/g, "") === normCustName &&
                phonesMatch(rPhone, maskedPhone)
            ) {
                if (existingMatchRow0 < 0) {
                    existingMatchRow0 = r;
                    existingMatchNo = rowNo;
                }
                if (!input.overwriteExisting && !input.allowDuplicate) {
                    return {
                        sheetName: targetTab.title,
                        rowIndex: r + 1,
                        no: rowNo || lastNo,
                        maskedPhone,
                        skippedDuplicate: true,
                        updatedExisting: false,
                        movedFromSheet,
                        yellowHighlighted: false,
                    };
                }
            }
        }
    }

    const isOverwrite = input.overwriteExisting && existingMatchRow0 >= 0;
    const targetRowIndex1 = isOverwrite ? existingMatchRow0 + 1 : lastDataRow0 + 2;
    const targetNo = isOverwrite ? existingMatchNo || lastNo : lastNo + 1;
    const totalCols = Math.max(colMap.totalColumns, 18);

    const baseRow = isOverwrite ? rows[existingMatchRow0] || [] : [];
    const newRowValues: string[] = Array.from({ length: totalCols }, (_, idx) =>
        isOverwrite && idx < baseRow.length ? String(baseRow[idx] ?? "") : ""
    );

    const appDate = normalizeSheetDate(input.applicationDate) || getKSTToday();
    if (colMap.no !== undefined && (!isOverwrite || !newRowValues[colMap.no])) {
        newRowValues[colMap.no] = String(targetNo);
    }
    if (colMap.applicationDate !== undefined) newRowValues[colMap.applicationDate] = appDate;
    if (colMap.channel !== undefined) newRowValues[colMap.channel] = input.channelName.trim();
    if (colMap.recruiter !== undefined) {
        newRowValues[colMap.recruiter] = (input.recruiterName || DEFAULT_RECRUITER_NAME).trim();
    }
    newRowValues[colMap.customerName] = customerName;
    newRowValues[colMap.phone] = maskedPhone;

    if (colMap.appliedSlots !== undefined && input.appliedSlots) {
        newRowValues[colMap.appliedSlots] = String(input.appliedSlots).trim();
    }
    if (colMap.salesPerson !== undefined && input.salesPerson !== undefined) {
        newRowValues[colMap.salesPerson] = input.salesPerson.trim();
    }
    if (colMap.appliance !== undefined && input.appliance) {
        newRowValues[colMap.appliance] = input.appliance.trim();
    }
    if (colMap.preferredTime !== undefined && input.preferredTime) {
        newRowValues[colMap.preferredTime] = input.preferredTime.trim();
    }
    if (colMap.remarks !== undefined && input.remarks) {
        newRowValues[colMap.remarks] = input.remarks.trim();
    }

    const endColLetter = columnIndexToLetter(totalCols - 1);
    const updateRange = `'${targetTab.title.replace(/'/g, "''")}'!A${targetRowIndex1}:${endColLetter}${targetRowIndex1}`;

    // 1. 행 데이터 쓰기
    const writeRes = await fetch(
        `${SHEETS_API_BASE}/${encodeURIComponent(
            spreadsheetId
        )}/values/${encodeURIComponent(updateRange)}?valueInputOption=USER_ENTERED`,
        {
            method: "PUT",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                range: updateRange,
                majorDimension: "ROWS",
                values: [newRowValues],
            }),
        }
    );

    if (!writeRes.ok) {
        const errBody = await writeRes.json().catch(() => ({}));
        throw new Error(
            `구글 시트 행 쓰기 실패: ${errBody?.error?.message || writeRes.status}`
        );
    }

    // 2. 신규 등록된 행 전체에만 노란색 음영 적용 (기존 행 덮어쓰기는 제외, 기존 음영도 유지)
    let yellowHighlighted = false;
    if (!isOverwrite) {
        const batchRes = await fetch(
            `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    requests: [
                        {
                            repeatCell: {
                                range: {
                                    sheetId: targetTab.sheetId,
                                    startRowIndex: targetRowIndex1 - 1,
                                    endRowIndex: targetRowIndex1,
                                    startColumnIndex: 0,
                                    endColumnIndex: totalCols,
                                },
                                cell: {
                                    userEnteredFormat: {
                                        backgroundColor: {
                                            red: 1,
                                            green: 0.949,
                                            blue: 0.4,
                                        },
                                    },
                                },
                                fields: "userEnteredFormat.backgroundColor",
                            },
                        },
                    ],
                }),
            }
        );

        yellowHighlighted = batchRes.ok;
        if (!batchRes.ok) {
            console.warn("Failed to apply yellow highlight:", await batchRes.text().catch(() => ""));
        }
    }

    return {
        sheetName: targetTab.title,
        rowIndex: targetRowIndex1,
        no: targetNo,
        maskedPhone,
        skippedDuplicate: false,
        updatedExisting: Boolean(isOverwrite),
        movedFromSheet,
        yellowHighlighted,
    };
}

/**
 * 지정된 시트의 데이터 행 중 신규 등록된 행(keepYellowRows1)을 제외한
 * 기존 고객 행들의 노란 음영을 흰색으로 자동 초기화합니다.
 */
export async function clearYellowExceptRows(
    spreadsheetId: string,
    sheetName: string,
    keepYellowRows1: number[],
    overrideAccessToken?: string
): Promise<void> {
    const meta = await getSpreadsheetMeta(spreadsheetId, overrideAccessToken);
    const targetTab = meta.sheets.find(
        (s) => s.title.replace(/\s+/g, "") === sheetName.replace(/\s+/g, "")
    );
    if (!targetTab) return;

    const rows = await readSheetValues(
        spreadsheetId,
        targetTab.title,
        "A1:Z1000",
        overrideAccessToken
    );
    const colMap = detectHeaderColumns(rows);
    if (!colMap) return;

    const startDataRow0 = colMap.headerRowIndex; // 0-based first data row
    let lastDataRow0 = startDataRow0 - 1;
    for (let r = startDataRow0; r < rows.length; r++) {
        const row = rows[r] || [];
        if (row.some((cell) => String(cell || "").trim() !== "")) {
            lastDataRow0 = r;
        }
    }
    if (lastDataRow0 < startDataRow0) return;

    const totalCols = Math.max(colMap.totalColumns, 18);
    const keepSet = new Set(keepYellowRows1);
    const requests: any[] = [];

    // 연속된 흰색 초기화 구간을 묶어 batchUpdate 요청 최소화
    let rangeStart0 = -1;
    for (let r0 = startDataRow0; r0 <= lastDataRow0; r0++) {
        const isKeep = keepSet.has(r0 + 1);
        if (!isKeep) {
            if (rangeStart0 < 0) rangeStart0 = r0;
        } else if (rangeStart0 >= 0) {
            requests.push({
                repeatCell: {
                    range: {
                        sheetId: targetTab.sheetId,
                        startRowIndex: rangeStart0,
                        endRowIndex: r0,
                        startColumnIndex: 0,
                        endColumnIndex: totalCols,
                    },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 1, green: 1, blue: 1 },
                        },
                    },
                    fields: "userEnteredFormat.backgroundColor",
                },
            });
            rangeStart0 = -1;
        }
    }
    if (rangeStart0 >= 0) {
        requests.push({
            repeatCell: {
                range: {
                    sheetId: targetTab.sheetId,
                    startRowIndex: rangeStart0,
                    endRowIndex: lastDataRow0 + 1,
                    startColumnIndex: 0,
                    endColumnIndex: totalCols,
                },
                cell: {
                    userEnteredFormat: {
                        backgroundColor: { red: 1, green: 1, blue: 1 },
                    },
                },
                fields: "userEnteredFormat.backgroundColor",
            },
        });
    }

    if (requests.length === 0) return;

    const { accessToken } = await getGoogleSheetsAccessToken(overrideAccessToken);
    await fetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ requests }),
    });
}

export interface ParsedSheetRow {
    sheetName: string;
    sheetKind: "pre_sep_cancel" | "monthly_general" | "combined";
    rowIndex: number; // 1-based
    applicationDate: string;
    channelName: string;
    recruiterName: string;
    customerName: string;
    customerPhone: string;
    appliedSlots: string;
    joinedSlots: string;
    joinDate: string;
    regDate: string;
    transferDate: string;
    paymentMethod: string;
    cancelProcessing: string;
    withdrawalProcessing: string;
    consultResult: string;
    callResult: string;
    remarks: string;
    salesPerson: string;
    appliance: string;
}

/**
 * 스프레드시트의 모든 동기화 대상 시트(~26.09 해약건, 26.10월~ 월별 일반상조, 결합품목 가입요청)를
 * 읽어 정규화된 행 배열로 반환합니다.
 */
export async function fetchAllSyncableSheetRows(
    spreadsheetId: string = getDefaultSpreadsheetId(),
    overrideAccessToken?: string
): Promise<{
    spreadsheetTitle: string;
    scannedSheets: string[];
    rows: ParsedSheetRow[];
}> {
    const meta = await getSpreadsheetMeta(spreadsheetId, overrideAccessToken);
    const scannedSheets: string[] = [];
    const allRows: ParsedSheetRow[] = [];

    for (const tab of meta.sheets) {
        const sheetKind = classifySheetTab(tab.title);
        if (sheetKind === "other") continue;

        scannedSheets.push(tab.title);
        const values = await readSheetValues(
            spreadsheetId,
            tab.title,
            "A1:Z1000",
            overrideAccessToken
        );
        const colMap = detectHeaderColumns(values);
        if (!colMap || colMap.customerName === undefined || colMap.phone === undefined) {
            continue;
        }

        const getCell = (row: string[], idx?: number) =>
            idx !== undefined && idx < row.length ? String(row[idx] ?? "").trim() : "";

        for (let r = colMap.headerRowIndex; r < values.length; r++) {
            const row = values[r] || [];
            const customerName = getCell(row, colMap.customerName);
            const customerPhone = getCell(row, colMap.phone);
            if (!customerName) continue;

            allRows.push({
                sheetName: tab.title,
                sheetKind,
                rowIndex: r + 1,
                applicationDate: normalizeSheetDate(getCell(row, colMap.applicationDate)),
                channelName: getCell(row, colMap.channel),
                recruiterName: getCell(row, colMap.recruiter),
                customerName,
                customerPhone,
                appliedSlots: getCell(row, colMap.appliedSlots),
                joinedSlots: getCell(row, colMap.joinedSlots),
                joinDate: normalizeSheetDate(getCell(row, colMap.joinDate)),
                regDate: normalizeSheetDate(getCell(row, colMap.regDate)),
                transferDate: getCell(row, colMap.transferDate),
                paymentMethod: getCell(row, colMap.paymentMethod),
                cancelProcessing: normalizeSheetDate(getCell(row, colMap.cancelProcessing)),
                withdrawalProcessing: normalizeSheetDate(getCell(row, colMap.withdrawalProcessing)),
                consultResult: getCell(row, colMap.consultResult),
                callResult: getCell(row, colMap.callResult),
                remarks: getCell(row, colMap.remarks),
                salesPerson: getCell(row, colMap.salesPerson),
                appliance: getCell(row, colMap.appliance),
            });
        }
    }

    return {
        spreadsheetTitle: meta.title,
        scannedSheets,
        rows: allRows,
    };
}
