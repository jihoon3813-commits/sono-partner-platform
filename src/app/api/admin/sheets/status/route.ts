import { NextRequest, NextResponse } from "next/server";
import {
    getDefaultSpreadsheetId,
    getServiceAccountCredentials,
    getSpreadsheetMeta,
} from "@/lib/googleSheets";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    const accessToken = req.headers.get("x-google-access-token")?.trim() || undefined;
    try {
        const creds = getServiceAccountCredentials();
        const spreadsheetId =
            req.nextUrl.searchParams.get("spreadsheetId")?.trim() ||
            getDefaultSpreadsheetId();

        if (!accessToken && !creds) {
            return NextResponse.json(
                {
                    success: false,
                    configured: false,
                    needsOAuth: true,
                    spreadsheetId,
                    serviceAccountEmail: null,
                    error: "시트를 공유받은 본인 Google 계정(예: lifenjoy0296@gmail.com)으로 로그인해 주세요.",
                },
                { status: 200 }
            );
        }

        const meta = await getSpreadsheetMeta(spreadsheetId, accessToken);
        return NextResponse.json({
            success: true,
            configured: true,
            authMode: accessToken ? "oauth" : "service_account",
            spreadsheetId: meta.spreadsheetId,
            title: meta.title,
            serviceAccountEmail: meta.serviceAccountEmail,
            sheets: meta.sheets,
        });
    } catch (error: any) {
        const creds = getServiceAccountCredentials();
        return NextResponse.json(
            {
                success: false,
                configured: Boolean(accessToken || creds),
                needsOAuth: true,
                spreadsheetId:
                    req.nextUrl.searchParams.get("spreadsheetId")?.trim() ||
                    getDefaultSpreadsheetId(),
                serviceAccountEmail: creds?.clientEmail || null,
                error: error?.message || "구글 시트 연결 확인에 실패했습니다.",
            },
            { status: 200 }
        );
    }
}
