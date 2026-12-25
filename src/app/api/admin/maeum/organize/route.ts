import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/maeum-v2/adminAuth";
import { convexMutation, convexQuery } from "@/lib/maeum-v2/convex";
import { organizeFaqDraft } from "@/lib/maeum-v2/server";
import { ALLOWLISTED_OPENAI_MODELS } from "@/lib/maeum-v2/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const body = await request.json().catch(() => null);
        const text = typeof body?.text === "string" ? body.text.trim() : "";
        if (!text) {
            return NextResponse.json({ success: false, message: "안내 문구를 입력해 주세요." }, { status: 400 });
        }

        const [settings, monthlyUsage] = await Promise.all([
            convexQuery<any>("maeumChatbot:getSettings", {}),
            convexQuery<{ totalTokens: number }>("maeumChatbot:getMonthlyUsageTotal", {}),
        ]);

        const apiKey = (process.env.OPENAI_API_KEY || "").trim();
        const model = ALLOWLISTED_OPENAI_MODELS.some((m) => m.id === settings?.model)
            ? settings.model
            : "gpt-4o-mini";
        const budgetAvailable =
            settings?.hardLimit === false ||
            Number(monthlyUsage?.totalTokens || 0) < Number(settings?.budget || 2_000_000);

        const result = await organizeFaqDraft(text, {
            apiKey: apiKey || undefined,
            model,
            aiEnabled: Boolean(settings?.aiEnabled),
            budgetAvailable,
        });

        if (result.usage && (result.usage.input > 0 || result.usage.output > 0)) {
            await convexMutation("maeumChatbot:recordUsage", {
                feature: "organize",
                model,
                responseMode: "organize_ok",
                inputTokens: result.usage.input,
                outputTokens: result.usage.output,
            }).catch(() => {});
        }

        return NextResponse.json({ success: true, ...result });
    } catch (error) {
        const msg = error instanceof Error ? error.message : "정리 실패";
        return NextResponse.json(
            {
                success: false,
                message:
                    msg === "unsafe_draft"
                        ? "개인정보가 포함되었거나 문구 길이가 허용 범위(1~1,000자)를 벗어났습니다."
                        : msg,
            },
            { status: msg === "unsafe_draft" ? 422 : 500 }
        );
    }
}
