import crypto from "crypto";
import { NextResponse } from "next/server";
import { convexMutation } from "@/lib/maeum-v2/convex";
import { maskPII, sensitive } from "@/lib/maeum-v2/dialogue";
import { extractKeywords } from "@/lib/maeum-v2/importer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
    try {
        const expectedSecret = (process.env.MAEUM_SLACK_WEBHOOK_SECRET || "").trim();
        const providedSecret = (request.headers.get("x-slack-ingest-secret") || "").trim();
        if (!expectedSecret || providedSecret !== expectedSecret) {
            return NextResponse.json(
                { success: false, message: "웹훅 서명 검증에 실패했습니다." },
                { status: 401 }
            );
        }

        const body = await request.json().catch(() => null);
        const text = typeof body?.text === "string" ? body.text.trim() : "";
        const sourceLabel = maskPII(String(body?.source || "슬랙 채널").trim()).slice(0, 70);
        if (!text || text.length > 200_000) {
            return NextResponse.json({ success: false, message: "전사 내용이 올바르지 않습니다." }, { status: 400 });
        }

        const matches = Array.from(
            text.matchAll(/질문\s*[:：]\s*([\s\S]+?)\s*답변\s*[:：]\s*([\s\S]+?)(?=\s*질문\s*[:：]|$)/g)
        ) as RegExpMatchArray[];
        if (!matches.length || matches.length > 50) {
            return NextResponse.json(
                { success: false, message: "질문/답변 쌍 1~50건이 필요합니다." },
                { status: 400 }
            );
        }

        const items = matches.map((m) => {
            const maskedQuestion = maskPII(m[1].trim()).slice(0, 100);
            const maskedAnswer = maskPII(m[2].trim()).slice(0, 1200);
            const dedupeId = crypto
                .createHash("sha256")
                .update(`${sourceLabel}|${maskedQuestion}|${maskedAnswer}`)
                .digest("hex")
                .slice(0, 24);
            return {
                sourceType: "slack",
                dedupeId,
                sourceLabel,
                maskedQuestion,
                maskedAnswer,
                category: "가입·상담",
                keywords: extractKeywords(maskedQuestion),
                priority: 70,
            };
        });

        if (items.some((x) => sensitive(x.maskedQuestion) || sensitive(x.maskedAnswer))) {
            return NextResponse.json(
                { success: false, message: "개인정보가 완전히 제거되지 않아 반려되었습니다." },
                { status: 422 }
            );
        }

        const result = await convexMutation("maeumChatbot:enqueueReviews", { items });
        return NextResponse.json({ success: true, ...result });
    } catch (error) {
        console.error("Slack ingest error:", error);
        return NextResponse.json({ success: false, message: "처리 중 오류가 발생했습니다." }, { status: 500 });
    }
}
