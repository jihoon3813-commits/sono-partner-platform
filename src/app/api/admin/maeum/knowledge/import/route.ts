import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/maeum-v2/adminAuth";
import { convexMutation, convexQuery } from "@/lib/maeum-v2/convex";
import { parseFaqBatch } from "@/lib/maeum-v2/importer";

export const dynamic = "force-dynamic";

function loadDefaultFaq100Text(): string {
    const filePath = path.join(process.cwd(), "src", "lib", "maeum-v2", "faq-drafts.json");
    return fs.readFileSync(filePath, "utf8");
}

export async function GET(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const rawText = loadDefaultFaq100Text();
        return new NextResponse(rawText, {
            status: 200,
            headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Content-Disposition": 'attachment; filename="Maeum5-FAQ-100.json"',
            },
        });
    } catch (error) {
        console.error("Default FAQ download error:", error);
        return NextResponse.json({ success: false, message: "기본 100문답 파일 로드 실패" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const body = await request.json().catch(() => null);
        const mode = body?.mode === "commit" ? "commit" : "preflight";
        const rawText = body?.useDefaultFaq100
            ? loadDefaultFaq100Text()
            : typeof body?.rawText === "string"
            ? body.rawText
            : "";

        const existingRows = await convexQuery<any[]>("maeumChatbot:listKnowledge", {
            product: "maeum5",
        });
        const existing = (existingRows || []).map((r) => ({
            id: r.logicalId,
            title: r.title,
            answer: r.answer,
        }));

        const batch = parseFaqBatch(rawText, existing);

        if (mode === "preflight") {
            return NextResponse.json({
                success: true,
                mode: "preflight",
                total: batch.total,
                newCount: batch.rows.length,
                duplicates: batch.duplicates,
                conflicts: batch.conflicts,
                errors: batch.errors,
                firstTitle: batch.rows[0]?.title || "",
            });
        }

        if (batch.errors.length > 0) {
            return NextResponse.json(
                {
                    success: false,
                    message: `형식 오류가 ${batch.errors.length}건 있어 등록할 수 없습니다.`,
                    errors: batch.errors,
                },
                { status: 400 }
            );
        }

        if (!batch.rows.length) {
            return NextResponse.json({
                success: true,
                mode: "commit",
                inserted: 0,
                duplicates: batch.duplicates,
                conflicts: batch.conflicts,
                total: batch.total,
            });
        }

        const commitRes = await convexMutation("maeumChatbot:bulkImportDrafts", {
            rows: batch.rows.map((r) => ({
                id: r.id,
                category: r.category,
                title: r.title,
                keywords: r.keywords,
                answer: r.answer,
                source: r.source,
                priority: r.priority,
            })),
            adminId: auth.ctx.adminId,
        });

        return NextResponse.json({
            success: true,
            mode: "commit",
            ...commitRes,
        });
    } catch (error) {
        console.error("Admin FAQ import error:", error);
        return NextResponse.json({ success: false, message: "일괄 등록 처리 중 오류가 발생했습니다." }, { status: 500 });
    }
}
