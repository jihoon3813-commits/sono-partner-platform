import crypto from "crypto";
import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/maeum-v2/adminAuth";
import { convexMutation, convexQuery } from "@/lib/maeum-v2/convex";
import { sensitive } from "@/lib/maeum-v2/dialogue";
import { MAEUM_CATEGORIES } from "@/lib/maeum-v2/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const rows = await convexQuery<any[]>("maeumChatbot:listKnowledge", { product: "maeum5" });
        return NextResponse.json({ success: true, items: rows || [] });
    } catch (error) {
        console.error("Admin knowledge GET error:", error);
        return NextResponse.json({ success: false, message: "지식 목록 조회 실패" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const body = await request.json().catch(() => null);
        if (!body) {
            return NextResponse.json({ success: false, message: "잘못된 요청" }, { status: 400 });
        }

        const logicalId =
            typeof body.logicalId === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(body.logicalId)
                ? body.logicalId
                : `kb_${crypto.randomUUID().slice(0, 12)}`;
        const category = String(body.category || "").trim();
        const title = String(body.title || "").trim();
        const keywords = String(body.keywords || "").trim();
        const answer = String(body.answer || "").trim();
        const source = String(body.source || "관리자 작성").trim();
        const priority = Number(body.priority || 70);

        if (
            !(MAEUM_CATEGORIES as readonly string[]).includes(category) ||
            !title || title.length > 100 ||
            !keywords || keywords.length > 250 ||
            !answer || answer.length > 1200 ||
            !source || source.length > 100 ||
            !Number.isInteger(priority) || priority < 1 || priority > 100
        ) {
            return NextResponse.json({ success: false, message: "필수 항목 형식 및 길이를 확인해 주세요." }, { status: 400 });
        }

        if ([title, keywords, answer, source].some(sensitive)) {
            return NextResponse.json({ success: false, message: "개인정보가 포함되어 저장할 수 없습니다." }, { status: 422 });
        }

        const result = await convexMutation("maeumChatbot:upsertKnowledgeDraft", {
            logicalId,
            category,
            title,
            keywords,
            answer,
            source,
            priority,
            active: Boolean(body.active),
            expectedVersion:
                typeof body.expectedVersion === "number" ? body.expectedVersion : undefined,
            authoredBy: auth.ctx.adminId,
            fromSlack: Boolean(body.fromSlack),
            reviewId: body.reviewId || undefined,
        });

        return NextResponse.json({ success: true, item: result });
    } catch (error) {
        const msg = error instanceof Error ? error.message : "저장 실패";
        const status = msg === "conflict" || msg === "review_already_processed" ? 409 : 500;
        return NextResponse.json(
            {
                success: false,
                message: msg === "conflict" ? "다른 화면에서 변경되었습니다. 새로고침 후 다시 시도해 주세요." : msg,
            },
            { status }
        );
    }
}
