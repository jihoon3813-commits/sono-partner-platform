import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../../../../convex/_generated/api";
import { clearServerOAuthAccessCache } from "@/lib/googleSheets";

export const dynamic = "force-dynamic";

function renderPopupResultHtml(opts: {
    success: boolean;
    email?: string;
    error?: string;
}) {
    const payload = JSON.stringify(
        opts.success
            ? { type: "SHEETS_OAUTH_SUCCESS", email: opts.email || "" }
            : { type: "SHEETS_OAUTH_ERROR", error: opts.error || "OAuth 인증 실패" }
    );
    const title = opts.success ? "Google 시트 연결 완료" : "Google 시트 연결 실패";
    const bodyText = opts.success
        ? `${opts.email || "Google 계정"} 연결이 완료되었습니다. 창이 자동으로 닫힙니다.`
        : (opts.error || "인증 중 오류가 발생했습니다.").replace(/</g, "&lt;");

    return new NextResponse(
        `<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><title>${title}</title></head>
<body style="font-family:sans-serif;padding:24px;line-height:1.6;">
  <h3>${title}</h3>
  <p>${bodyText}</p>
  <script>
    (function () {
      var data = ${payload};
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(data, window.location.origin);
        setTimeout(function () { window.close(); }, 350);
      } else {
        window.location.href = "/partner-center/dashboard";
      }
    })();
  </script>
</body>
</html>`,
        { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
}

export async function GET(req: NextRequest) {
    const errorParam = req.nextUrl.searchParams.get("error");
    if (errorParam) {
        return renderPopupResultHtml({
            success: false,
            error: `Google 인증이 취소되었거나 거부되었습니다. (${errorParam})`,
        });
    }

    const code = req.nextUrl.searchParams.get("code")?.trim();
    const stateRaw = req.nextUrl.searchParams.get("state")?.trim() || "";
    if (!code) {
        return renderPopupResultHtml({
            success: false,
            error: "인증 코드(code)가 전달되지 않았습니다.",
        });
    }

    const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
    const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();
    if (!clientSecret || !convexUrl) {
        return renderPopupResultHtml({
            success: false,
            error: "서버 환경변수(GOOGLE_OAUTH_CLIENT_SECRET 또는 NEXT_PUBLIC_CONVEX_URL)가 누락되었습니다.",
        });
    }

    let clientId = "";
    try {
        if (stateRaw) {
            const parsedState = JSON.parse(
                Buffer.from(stateRaw, "base64url").toString("utf8")
            );
            clientId = String(parsedState.clientId || "").trim();
        }
    } catch {
        // ignore invalid state
    }

    const convex = new ConvexHttpClient(convexUrl);
    if (!clientId) {
        const cfg: any = await convex
            .query(api.googleSheets.getSheetConfig, {})
            .catch(() => null);
        clientId = String(cfg?.oauthClientId || process.env.GOOGLE_OAUTH_CLIENT_ID || "").trim();
    }

    if (!clientId) {
        return renderPopupResultHtml({
            success: false,
            error: "OAuth 클라이언트 ID를 확인할 수 없습니다.",
        });
    }

    const redirectUri = `${req.nextUrl.origin}/api/admin/sheets/oauth/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
            grant_type: "authorization_code",
        }).toString(),
        cache: "no-store",
    });

    const tokenData: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
        return renderPopupResultHtml({
            success: false,
            error: `토큰 교환 실패 (${tokenRes.status}): ${
                tokenData?.error_description || tokenData?.error || "알 수 없는 오류"
            }`,
        });
    }

    const refreshToken = String(tokenData.refresh_token || "").trim();
    if (!refreshToken) {
        return renderPopupResultHtml({
            success: false,
            error: "Google에서 Refresh Token을 발급하지 않았습니다. Google 계정 보안 설정에서 기존 앱 액세스 권한을 해제한 뒤 다시 로그인해 주세요.",
        });
    }

    let email = "";
    try {
        const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (userRes.ok) {
            const userData: any = await userRes.json();
            email = String(userData?.email || "").trim();
        }
    } catch {
        // ignore userinfo failure
    }

    await convex.mutation(api.googleSheets.saveOAuthRefreshToken, {
        refreshToken,
        connectedEmail: email || undefined,
        oauthClientId: clientId,
    });
    clearServerOAuthAccessCache();

    return renderPopupResultHtml({
        success: true,
        email,
    });
}
