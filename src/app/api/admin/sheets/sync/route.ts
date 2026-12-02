import { NextRequest, NextResponse } from "next/server";
import {
    fetchAllSyncableSheetRows,
    getDefaultSpreadsheetId,
} from "@/lib/googleSheets";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json().catch(() => ({}));
        const accessToken =
            req.headers.get("x-google-access-token")?.trim() ||
            (typeof body.accessToken === "string" ? body.accessToken.trim() : undefined) ||
            undefined;
        const spreadsheetId =
            String(body.spreadsheetId || "").trim() || getDefaultSpreadsheetId();

        const result = await fetchAllSyncableSheetRows(spreadsheetId, accessToken);

        return NextResponse.json({
            success: true,
            spreadsheetId,
            spreadsheetTitle: result.spreadsheetTitle,
            scannedSheets: result.scannedSheets,
            totalRows: result.rows.length,
            rows: result.rows,
        });
    } catch (error: any) {
        console.error("[API /api/admin/sheets/sync] Error:", error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || "구글 시트 동기화 조회 중 오류가 발생했습니다.",
            },
            { status: 500 }
        );
    }
}
