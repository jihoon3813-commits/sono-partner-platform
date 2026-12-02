const GIS_SCRIPT_URL = "https://accounts.google.com/gsi/client";
const SHEETS_SCOPE =
    "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/userinfo.email";
const TOKEN_STORAGE_KEY = "sono_google_sheets_oauth_token_v1";

export interface StoredSheetsOAuthToken {
    accessToken: string;
    expiresAt: number;
    clientId: string;
    email?: string;
    loginHint?: string;
}

let memoryToken: StoredSheetsOAuthToken | null = null;
let gisLoadPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
    if (typeof window === "undefined") {
        return Promise.reject(new Error("브라우저 환경에서만 Google 로그인이 가능합니다."));
    }
    if ((window as any).google?.accounts?.oauth2) {
        return Promise.resolve();
    }
    if (gisLoadPromise) return gisLoadPromise;

    gisLoadPromise = new Promise<void>((resolve, reject) => {
        const existing = document.querySelector(`script[src="${GIS_SCRIPT_URL}"]`);
        if (existing) {
            existing.addEventListener("load", () => resolve());
            existing.addEventListener("error", () =>
                reject(new Error("Google 인증 스크립트를 불러오지 못했습니다."))
            );
            return;
        }
        const script = document.createElement("script");
        script.src = GIS_SCRIPT_URL;
        script.async = true;
        script.defer = true;
        script.onload = () => resolve();
        script.onerror = () =>
            reject(new Error("Google 인증 스크립트를 불러오지 못했습니다."));
        document.head.appendChild(script);
    });

    return gisLoadPromise;
}

function saveToken(data: StoredSheetsOAuthToken | null): void {
    memoryToken = data;
    if (typeof window === "undefined") return;
    try {
        if (data) {
            sessionStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(data));
            localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(data));
        } else {
            sessionStorage.removeItem(TOKEN_STORAGE_KEY);
            localStorage.removeItem(TOKEN_STORAGE_KEY);
        }
    } catch {
        // ignore storage errors
    }
}

export function clearGoogleSheetsToken(): void {
    saveToken(null);
}

/**
 * 현재 유효한(만료 60초 이상 남은) 구글 시트 OAuth 토큰 조회
 */
export function getStoredGoogleSheetsToken(
    expectedClientId?: string
): StoredSheetsOAuthToken | null {
    const checkValid = (t: StoredSheetsOAuthToken | null) => {
        if (!t || !t.accessToken) return null;
        if (t.expiresAt <= Date.now() + 60_000) return null;
        if (expectedClientId && t.clientId && t.clientId !== expectedClientId.trim()) {
            return null;
        }
        return t;
    };

    const mem = checkValid(memoryToken);
    if (mem) return mem;

    if (typeof window === "undefined") return null;
    try {
        const raw =
            sessionStorage.getItem(TOKEN_STORAGE_KEY) ||
            localStorage.getItem(TOKEN_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as StoredSheetsOAuthToken;
        const valid = checkValid(parsed);
        if (valid) {
            memoryToken = valid;
            return valid;
        }
    } catch {
        // ignore
    }
    return null;
}

async function fetchUserEmail(accessToken: string): Promise<string | undefined> {
    try {
        const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!res.ok) return undefined;
        const data = await res.json();
        return typeof data?.email === "string" ? data.email : undefined;
    } catch {
        return undefined;
    }
}

/**
 * 구글 시트 접근용 OAuth Access Token 요청 (본사 시트를 공유받은 본인 Google 계정 로그인)
 */
export async function requestGoogleSheetsToken(
    clientId: string,
    options?: {
        loginHint?: string;
        forceAccountSelect?: boolean;
        silent?: boolean;
    }
): Promise<StoredSheetsOAuthToken> {
    const trimmedClientId = clientId.trim();
    if (!trimmedClientId) {
        throw new Error(
            "Google OAuth 클라이언트 ID가 설정되지 않았습니다. 환경설정 > 구글 시트 연동(또는 문자(SMS) 관리)에서 클라이언트 ID를 입력해 주세요."
        );
    }

    if (!options?.forceAccountSelect) {
        const stored = getStoredGoogleSheetsToken(trimmedClientId);
        if (stored) return stored;
    }

    await loadGoogleIdentityScript();
    const oauth2 = (window as any).google?.accounts?.oauth2;
    if (!oauth2) {
        throw new Error("Google OAuth 모듈을 초기화할 수 없습니다.");
    }

    const trimmedHint = (options?.loginHint || "lifenjoy0296@gmail.com").trim();

    return new Promise<StoredSheetsOAuthToken>((resolve, reject) => {
        const tokenClient = oauth2.initTokenClient({
            client_id: trimmedClientId,
            scope: SHEETS_SCOPE,
            ...(trimmedHint ? { hint: trimmedHint } : {}),
            callback: async (resp: any) => {
                if (resp?.error) {
                    reject(
                        new Error(
                            resp.error_description ||
                                resp.error ||
                                "Google 로그인에 실패했습니다."
                        )
                    );
                    return;
                }
                if (!resp?.access_token) {
                    reject(new Error("Google 인증 토큰을 받지 못했습니다."));
                    return;
                }
                const expiresInSec = Number(resp.expires_in || 3500);
                const email = await fetchUserEmail(resp.access_token);
                const tokenData: StoredSheetsOAuthToken = {
                    accessToken: resp.access_token,
                    expiresAt: Date.now() + expiresInSec * 1000,
                    clientId: trimmedClientId,
                    email: email || trimmedHint || undefined,
                    loginHint: trimmedHint || undefined,
                };
                saveToken(tokenData);
                resolve(tokenData);
            },
            error_callback: (err: any) => {
                reject(
                    new Error(
                        err?.message || "Google 로그인 창이 닫혔거나 차단되었습니다."
                    )
                );
            },
        });

        tokenClient.requestAccessToken({
            prompt: options?.silent ? "" : "select_account",
            ...(trimmedHint ? { hint: trimmedHint } : {}),
        });
    });
}

/**
 * 서버 OAuth(Refresh Token 발급) 팝업 실행 — 1시간 만료 없이 DB에 장기 연결 저장
 */
export function openServerOAuthPopup(
    clientId: string,
    loginHint?: string
): Promise<{ email: string }> {
    if (typeof window === "undefined") {
        return Promise.reject(new Error("브라우저 환경에서만 실행할 수 있습니다."));
    }
    const trimmedClientId = clientId.trim();
    if (!trimmedClientId) {
        return Promise.reject(
            new Error(
                "Google OAuth 클라이언트 ID가 설정되지 않았습니다. 환경설정 > 구글 시트 연동에서 클라이언트 ID를 먼저 입력해 주세요."
            )
        );
    }

    const params = new URLSearchParams({
        clientId: trimmedClientId,
        ...(loginHint ? { loginHint: loginHint.trim() } : {}),
    });
    const url = `/api/admin/sheets/oauth/start?${params.toString()}`;
    const width = 520;
    const height = 640;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

    const popup = window.open(
        url,
        "google_sheets_oauth",
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
    );
    if (!popup) {
        return Promise.reject(
            new Error("팝업 차단이 활성화되어 있습니다. 브라우저 팝업을 허용한 뒤 다시 시도해 주세요.")
        );
    }

    return new Promise<{ email: string }>((resolve, reject) => {
        let settled = false;
        const cleanup = () => {
            window.removeEventListener("message", onMessage);
            clearInterval(closeTimer);
        };
        const onMessage = (event: MessageEvent) => {
            if (event.origin !== window.location.origin) return;
            const data = event.data;
            if (!data || typeof data !== "object") return;
            if (data.type === "SHEETS_OAUTH_SUCCESS") {
                settled = true;
                cleanup();
                resolve({ email: String(data.email || "") });
            } else if (data.type === "SHEETS_OAUTH_ERROR") {
                settled = true;
                cleanup();
                reject(new Error(String(data.error || "Google 로그인에 실패했습니다.")));
            }
        };
        const closeTimer = setInterval(() => {
            if (popup.closed && !settled) {
                settled = true;
                cleanup();
                reject(new Error("Google 로그인 창이 닫혔습니다."));
            }
        }, 400);
        window.addEventListener("message", onMessage);
    });
}
