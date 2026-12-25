import { NextResponse } from "next/server";
import { convexMutation } from "@/lib/maeum-v2/convex";
import { verifyFeedbackToken } from "@/lib/maeum-v2/server";

export const dynamic = "force-dynamic";

const ALLOWED_REASONS = new Set(["설명이 어려워요", "질문과 달라요", "내용이 부족해요"]);

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        if (!body) {
            return NextResponse.json({ success: false, message: "잘못된 요청입니다." }, { status: 400 });
        }

        // 질문 원문 수신 금지 원칙: 오직 서명된 평가 토큰·rating·reasonTag만 허용
        const meta = verifyFeedbackToken(body.feedbackToken);
        if (!meta) {
            return NextResponse.json({ success: false, message: "유효하지 않은 평가 토큰입니다." }, { status: 400 });
        }

        const rating = Number(body.rating);
        if (rating !== 1 && rating !== -1) {
            return NextResponse.json({ success: false, message: "유효하지 않은 평가 값입니다." }, { status: 400 });
        }

        const reasonTag =
            rating === -1 && typeof body.reasonTag === "string" && ALLOWED_REASONS.has(body.reasonTag)
                ? body.reasonTag
                : undefined;

        await convexMutation("maeumChatbot:recordFeedback", {
            eventKey: meta.eventKey,
            intent: meta.intent,
            mode: meta.mode,
            campaignCode: typeof body.campaignCode === "string" ? body.campaignCode.slice(0, 64) : undefined,
            rating,
            reasonTag,
            knowledgeId: meta.knowledgeId,
            knowledgeVersion: meta.knowledgeVersion,
        });

        return new NextResponse(null, { status: 204 });
    } catch (error) {
        console.error("Maeum feedback error:", error);
        return NextResponse.json({ success: false, message: "평가 저장에 실패했습니다." }, { status: 500 });
    }
}
