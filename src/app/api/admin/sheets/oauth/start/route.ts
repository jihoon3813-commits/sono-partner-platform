import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../../../../convex/_generated/api";

export const dynamic = "force-dynamic";

const SHEETS_SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

function renderPopupErrorHtml(message: string) {
    const safeMsg = JSON.stringify(message);
    return new NextResponse(
        `<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><title>Google OAuth 오류</title></head>
<body style="font-family:sans-serif;padding:24px;line-height:1.6;">
  <h3>Google 시트 장기 연결 설정 필요</h3>
  <p>${message.replace(/</g, "&lt;")}</p>
  <script>
    if (window.opener) {
      window.opener.postMessage({ type: "SHEETS_OAUTH_ERROR", error: ${safeMsg} }, window.location.origin);
    }
  </script>
  <button onclick="window.close()" style="margin-top:12px;padding:8px 16px;cursor:pointer;">창 닫기</button>
</body>
</html>`,
        { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
}

export async function GET(req: NextRequest) {
    const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
    if (!clientSecret) {
        return renderPopupErrorHtml(
            "서버 환경변수 GOOGLE_OAUTH_CLIENT_SECRET이 설정되지 않았습니다. .env.local(로컬) 및 Vercel 환경변수에 클라이언트 보안 비밀번호(GOCSPX-...)를 추가해 주세요."
        );
    }

    let clientId = req.nextUrl.searchParams.get("clientId")?.trim() || "";
    let loginHint = req.nextUrl.searchParams.get("loginHint")?.trim() || "";

    if (!clientId && process.env.NEXT_PUBLIC_CONVEX_URL) {
        const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL);
        const cfg: any = await convex
            .query(api.googleSheets.getSheetConfig, {})
            .catch(() => null);
        clientId = (cfg?.oauthClientId || process.env.GOOGLE_OAUTH_CLIENT_ID || "").trim();
        if (!loginHint) loginHint = (cfg?.targetEmail || "").trim();
    }

    if (!clientId) {
        return renderPopupErrorHtml(
            "Google OAuth 클라이언트 ID가 설정되지 않았습니다. 환경설정 > 구글 시트 연동에서 클라이언트 ID를 먼저 저장해 주세요."
        );
    }

    const origin = req.nextUrl.origin;
    const redirectUri = `${origin}/api/admin/sheets/oauth/callback`;
    const state = Buffer.from(
        JSON.stringify({ clientId, origin, ts: Date.now() }),
        "utf8"
    ).toString("base64url");

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", SHEETS_SCOPES);
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("include_granted_scopes", "true");
    authUrl.searchParams.set("prompt", "consent select_account");
    if (loginHint) {
        authUrl.searchParams.set("login_hint", loginHint);
    }
    authUrl.searchParams.set("state", state);

    return NextResponse.redirect(authUrl.toString());
}
