import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/maeum-v2/adminAuth";
import { convexMutation, convexQuery } from "@/lib/maeum-v2/convex";
import { ALLOWLISTED_OPENAI_MODELS } from "@/lib/maeum-v2/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const [settings, usage] = await Promise.all([
            convexQuery<any>("maeumChatbot:getSettings", {}),
            convexQuery<any>("maeumChatbot:getMonthlyUsageTotal", {}),
        ]);
        const keyConfigured = Boolean((process.env.OPENAI_API_KEY || "").trim());
        const slackConfigured = Boolean((process.env.MAEUM_SLACK_WEBHOOK_SECRET || "").trim());

        return NextResponse.json({
            success: true,
            settings: {
                aiEnabled: Boolean(settings?.aiEnabled),
                model: settings?.model || "gpt-4o-mini",
                budget: Number(settings?.budget || 2_000_000),
                alertThreshold: Number(settings?.alertThreshold ?? 80),
                hardLimit: settings?.hardLimit !== false,
                lastTestedAt: settings?.lastTestedAt || "",
                lastTestStatus: settings?.lastTestStatus || "",
                updatedAt: settings?.updatedAt || "",
                updatedBy: settings?.updatedBy || "",
            },
            keyConfigured, // 비밀키 원문은 절대 반환하지 않음
            slackConfigured,
            models: ALLOWLISTED_OPENAI_MODELS,
            monthlyUsage: usage,
        });
    } catch (error) {
        console.error("Admin settings GET error:", error);
        return NextResponse.json({ success: false, message: "설정 조회 실패" }, { status: 500 });
    }
}

export async function PATCH(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const body = await request.json().catch(() => null);
        if (!body) {
            return NextResponse.json({ success: false, message: "잘못된 요청" }, { status: 400 });
        }

        const model = String(body.model || "gpt-4o-mini");
        if (!ALLOWLISTED_OPENAI_MODELS.some((m) => m.id === model)) {
            return NextResponse.json({ success: false, message: "허용되지 않은 모델입니다." }, { status: 400 });
        }

        const budget = Number(body.budget || 2_000_000);
        if (!Number.isFinite(budget) || budget < 1000 || budget > 100_000_000) {
            return NextResponse.json({ success: false, message: "예산 범위를 확인해 주세요 (1,000 ~ 100,000,000)." }, { status: 400 });
        }

        const saved = await convexMutation("maeumChatbot:saveSettings", {
            aiEnabled: Boolean(body.aiEnabled),
            model,
            budget: Math.round(budget),
            alertThreshold: Number(body.alertThreshold ?? 80),
            hardLimit: body.hardLimit !== false,
            adminId: auth.ctx.adminId,
        });

        return NextResponse.json({ success: true, settings: saved });
    } catch (error) {
        console.error("Admin settings PATCH error:", error);
        return NextResponse.json({ success: false, message: "설정 저장 실패" }, { status: 500 });
    }
}
