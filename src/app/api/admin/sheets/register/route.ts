import { NextRequest, NextResponse } from "next/server";
import {
    getDefaultSpreadsheetId,
    registerCustomerToSheet,
    clearYellowExceptRows,
    RegisterCustomerToSheetInput,
} from "@/lib/googleSheets";
import { isValidMaskedPhone, maskPhoneForSheet } from "@/lib/googleSheetsUtils";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const accessToken =
            req.headers.get("x-google-access-token")?.trim() ||
            (typeof body.accessToken === "string" ? body.accessToken.trim() : undefined) ||
            undefined;
        const spreadsheetId =
            String(body.spreadsheetId || "").trim() || getDefaultSpreadsheetId();

        const rawItems: any[] = Array.isArray(body.items)
            ? body.items
            : body.item
            ? [body.item]
            : [body];

        if (rawItems.length === 0) {
            return NextResponse.json(
                { success: false, error: "등록할 고객 데이터가 없습니다." },
                { status: 400 }
            );
        }

        const results: Array<{
            applicationNo?: string;
            customerName: string;
            success: boolean;
            sheetName?: string;
            rowIndex?: number;
            no?: number;
            maskedPhone?: string;
            skippedDuplicate?: boolean;
            yellowHighlighted?: boolean;
            error?: string;
        }> = [];

        const newYellowRowsBySheet = new Map<string, number[]>();

        for (const raw of rawItems) {
            const customerName = String(raw.customerName || "").trim();
            const rawPhone = String(raw.customerPhone || "").trim();
            const maskedPhone = maskPhoneForSheet(rawPhone);

            if (!customerName) {
                results.push({
                    applicationNo: raw.applicationNo,
                    customerName: "(미입력)",
                    success: false,
                    error: "가입자명이 비어 있습니다.",
                });
                continue;
            }

            if (!isValidMaskedPhone(maskedPhone)) {
                results.push({
                    applicationNo: raw.applicationNo,
                    customerName,
                    success: false,
                    maskedPhone,
                    error: `전화번호 마스킹(010-####-0000) 검증 실패: "${rawPhone}"`,
                });
                continue;
            }

            const input: RegisterCustomerToSheetInput = {
                spreadsheetId,
                accessToken,
                sheetName: String(raw.sheetName || "").trim(),
                applicationDate: raw.applicationDate,
                channelName: String(raw.channelName || "라이프앤조이_직영").trim(),
                recruiterName: String(raw.recruiterName || "김지훈").trim(),
                customerName,
                customerPhone: maskedPhone,
                appliedSlots: raw.appliedSlots ? String(raw.appliedSlots) : "1",
                salesPerson: raw.salesPerson !== undefined ? String(raw.salesPerson) : "",
                appliance: raw.appliance ? String(raw.appliance) : "",
                preferredTime: raw.preferredTime ? String(raw.preferredTime) : "",
                remarks: raw.remarks ? String(raw.remarks) : "",
                allowDuplicate: Boolean(raw.allowDuplicate),
                overwriteExisting: Boolean(raw.overwriteExisting),
                existingSheetName: raw.existingSheetName
                    ? String(raw.existingSheetName).trim()
                    : undefined,
                existingRowIndex: raw.existingRowIndex
                    ? Number(raw.existingRowIndex)
                    : undefined,
            };

            try {
                const res = await registerCustomerToSheet(input);
                if (!res.skippedDuplicate && !res.updatedExisting && res.rowIndex) {
                    const list = newYellowRowsBySheet.get(res.sheetName) || [];
                    list.push(res.rowIndex);
                    newYellowRowsBySheet.set(res.sheetName, list);
                } else if (!newYellowRowsBySheet.has(res.sheetName) && res.updatedExisting) {
                    newYellowRowsBySheet.set(res.sheetName, []);
                }
                results.push({
                    applicationNo: raw.applicationNo,
                    customerName,
                    success: true,
                    ...res,
                });
            } catch (itemErr: any) {
                results.push({
                    applicationNo: raw.applicationNo,
                    customerName,
                    success: false,
                    maskedPhone,
                    error: itemErr?.message || "시트 등록 실패",
                });
            }
        }

        // 신규 등록된 행을 제외한 기존 고객 행들의 노란 음영을 흰색으로 자동 정리
        for (const [sheetName, keepRows] of newYellowRowsBySheet.entries()) {
            await clearYellowExceptRows(
                spreadsheetId,
                sheetName,
                keepRows,
                accessToken
            ).catch((err) => {
                console.warn(`Failed to clear yellow on ${sheetName}:`, err);
            });
        }

        const successCount = results.filter((r) => r.success && !r.skippedDuplicate).length;
        const duplicateCount = results.filter((r) => r.success && r.skippedDuplicate).length;
        const failedCount = results.filter((r) => !r.success).length;

        return NextResponse.json({
            success: failedCount < results.length,
            spreadsheetId,
            successCount,
            duplicateCount,
            failedCount,
            results,
        });
    } catch (error: any) {
        console.error("[API /api/admin/sheets/register] Error:", error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || "구글 시트 등록 중 오류가 발생했습니다.",
            },
            { status: 500 }
        );
    }
}
