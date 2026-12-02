import { NextRequest, NextResponse } from "next/server";
import {
    getDefaultSpreadsheetId,
    getServiceAccountCredentials,
    getSpreadsheetMeta,
} from "@/lib/googleSheets";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    const accessToken = req.headers.get("x-google-access-token")?.trim() || undefined;
    const hasClientSecret = Boolean(process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim());
    try {
        const creds = getServiceAccountCredentials();
        const spreadsheetId =
            req.nextUrl.searchParams.get("spreadsheetId")?.trim() ||
            getDefaultSpreadsheetId();

        const meta = await getSpreadsheetMeta(spreadsheetId, accessToken);
        return NextResponse.json({
            success: true,
            configured: true,
            hasClientSecret,
            authMode: accessToken ? "oauth" : creds ? "service_account" : "oauth_refresh",
            connectedEmail: meta.serviceAccountEmail,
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
                hasClientSecret,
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
