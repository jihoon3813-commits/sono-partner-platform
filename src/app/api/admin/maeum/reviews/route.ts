import crypto from "crypto";
import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/maeum-v2/adminAuth";
import { convexMutation, convexQuery } from "@/lib/maeum-v2/convex";
import { maskPII, sensitive } from "@/lib/maeum-v2/dialogue";
import { extractKeywords } from "@/lib/maeum-v2/importer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const { searchParams } = new URL(request.url);
        const state = searchParams.get("state") || "all";
        const items = await convexQuery<any[]>("maeumChatbot:listReviews", { state });
        return NextResponse.json({ success: true, items: items || [] });
    } catch (error) {
        console.error("Admin reviews GET error:", error);
        return NextResponse.json({ success: false, message: "검수함 조회 실패" }, { status: 500 });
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

        // 거절(제외) 처리
        if (body.action === "reject" && body.reviewId) {
            const res = await convexMutation("maeumChatbot:rejectReview", {
                reviewId: body.reviewId,
                adminId: auth.ctx.adminId,
                reasonCode: typeof body.reasonCode === "string" ? body.reasonCode.slice(0, 60) : "excluded",
            });
            return NextResponse.json({ success: true, ...res });
        }

        // 전사 텍스트 붙여넣기 / 파일 업로드 → PII 마스킹 후 검수함 적재
        let text = typeof body.text === "string" ? body.text.trim() : "";
        if (!text || text.length > 200_000) {
            return NextResponse.json({ success: false, message: "상담 예시 문구를 확인해 주세요." }, { status: 400 });
        }

        if (text.startsWith("[")) {
            try {
                const arr = JSON.parse(text);
                if (Array.isArray(arr)) {
                    text = arr
                        .map((r: any) =>
                            typeof r?.text === "string"
                                ? r.text
                                : `질문: ${r?.question || ""}\n답변: ${r?.answer || ""}`
                        )
                        .join("\n");
                }
            } catch {
                return NextResponse.json({ success: false, message: "JSON 배열 형식을 확인해 주세요." }, { status: 400 });
            }
        }

        const matches = Array.from(
            text.matchAll(/질문\s*[:：]\s*([\s\S]+?)\s*답변\s*[:：]\s*([\s\S]+?)(?=\s*질문\s*[:：]|$)/g)
        ) as RegExpMatchArray[];
        if (!matches.length || matches.length > 50) {
            return NextResponse.json(
                { success: false, message: "질문: ... 답변: ... 짝을 이루는 예문을 1~50건 입력해 주세요." },
                { status: 400 }
            );
        }

        const sourceLabel = maskPII(String(body.sourceLabel || "슬랙 전사").trim()).slice(0, 70);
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
                { success: false, message: "개인정보가 남아있어 등록할 수 없습니다." },
                { status: 422 }
            );
        }

        const res = await convexMutation("maeumChatbot:enqueueReviews", { items });
        return NextResponse.json({ success: true, ...res });
    } catch (error) {
        const msg = error instanceof Error ? error.message : "검수함 처리 실패";
        return NextResponse.json({ success: false, message: msg }, { status: 500 });
    }
}
