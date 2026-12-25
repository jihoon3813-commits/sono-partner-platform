import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/maeum-v2/adminAuth";
import { convexMutation, convexQuery } from "@/lib/maeum-v2/convex";
import {
    callOpenAIResponsesJSON,
    generateMaeumReply,
    normalizeConvexKnowledge,
    signSession,
    verifySession,
} from "@/lib/maeum-v2/server";
import { ALLOWLISTED_OPENAI_MODELS, MAEUM_PLAN, MAEUM_STAGES } from "@/lib/maeum-v2/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const body = await request.json().catch(() => null);
        const action = body?.action === "connection" ? "connection" : "chat";

        const [settings, monthlyUsage] = await Promise.all([
            convexQuery<any>("maeumChatbot:getSettings", {}),
            convexQuery<{ totalTokens: number }>("maeumChatbot:getMonthlyUsageTotal", {}),
        ]);

        const apiKey = (process.env.OPENAI_API_KEY || "").trim();
        const model = ALLOWLISTED_OPENAI_MODELS.some((m) => m.id === settings?.model)
            ? settings.model
            : "gpt-4o-mini";

        if (action === "connection") {
            const nowIso = new Date().toISOString();
            if (!apiKey) {
                await convexMutation("maeumChatbot:saveSettings", {
                    aiEnabled: Boolean(settings?.aiEnabled),
                    model,
                    budget: Number(settings?.budget || 2_000_000),
                    alertThreshold: Number(settings?.alertThreshold ?? 80),
                    hardLimit: settings?.hardLimit !== false,
                    lastTestedAt: nowIso,
                    lastTestStatus: "unconfigured",
                    adminId: auth.ctx.adminId,
                });
                return NextResponse.json({
                    success: false,
                    status: "unconfigured",
                    message: "서버 환경변수 OPENAI_API_KEY가 아직 설정되지 않았습니다. 현재는 승인된 기본 안내 모드로 안전하게 동작합니다.",
                });
            }

            try {
                const ping = await callOpenAIResponsesJSON<{ ok: boolean }>(
                    { model, apiKey, limit: 40, timeoutMs: 8000 },
                    "Return {ok:true}.",
                    { ping: "health" },
                    {
                        format: {
                            type: "json_schema",
                            name: "ping",
                            strict: true,
                            schema: {
                                type: "object",
                                properties: { ok: { type: "boolean" } },
                                required: ["ok"],
                                additionalProperties: false,
                            },
                        },
                    }
                );
                await Promise.all([
                    convexMutation("maeumChatbot:saveSettings", {
                        aiEnabled: Boolean(settings?.aiEnabled),
                        model,
                        budget: Number(settings?.budget || 2_000_000),
                        alertThreshold: Number(settings?.alertThreshold ?? 80),
                        hardLimit: settings?.hardLimit !== false,
                        lastTestedAt: nowIso,
                        lastTestStatus: ping.value.ok ? "ok" : "error",
                        adminId: auth.ctx.adminId,
                    }),
                    convexMutation("maeumChatbot:recordUsage", {
                        feature: "test",
                        model,
                        responseMode: "openai_selected",
                        inputTokens: ping.usage.input,
                        outputTokens: ping.usage.output,
                    }),
                ]);
                return NextResponse.json({
                    success: true,
                    status: "ok",
                    model,
                    usage: ping.usage,
                    message: `OpenAI (${model}) 연결 정상 · 입력 ${ping.usage.input} / 출력 ${ping.usage.output} 토큰`,
                });
            } catch (err) {
                const msg = err instanceof Error ? err.message : "connection_failed";
                await convexMutation("maeumChatbot:saveSettings", {
                    aiEnabled: Boolean(settings?.aiEnabled),
                    model,
                    budget: Number(settings?.budget || 2_000_000),
                    alertThreshold: Number(settings?.alertThreshold ?? 80),
                    hardLimit: settings?.hardLimit !== false,
                    lastTestedAt: nowIso,
                    lastTestStatus: "error",
                    adminId: auth.ctx.adminId,
                });
                return NextResponse.json({
                    success: false,
                    status: "error",
                    message: `OpenAI 연결 확인 실패 (${msg}). 기본 안내 모드로 자동 대체됩니다.`,
                });
            }
        }

        // 관리자 연속 답변 테스트
        const question = typeof body?.question === "string" ? body.question.trim() : "";
        if (!question) {
            return NextResponse.json({ success: false, message: "테스트 질문을 입력해 주세요." }, { status: 400 });
        }

        const rawPublished = await convexQuery<any[]>("maeumChatbot:getPublishedKnowledge", {
            product: "maeum5",
        });
        const rows = normalizeConvexKnowledge(rawPublished || []);
        const session = verifySession(body?.sessionToken);

        const budgetAvailable =
            settings?.hardLimit === false ||
            Number(monthlyUsage?.totalTokens || 0) < Number(settings?.budget || 2_000_000);

        const out = await generateMaeumReply(
            { question, rows, session },
            {
                productReviewed: true,
                aiEnabled: Boolean(settings?.aiEnabled),
                apiKey: apiKey || undefined,
                model,
                transmissionAllowed: true,
                budgetAvailable,
            }
        );

        if (out.usage && (out.usage.input > 0 || out.usage.output > 0)) {
            await convexMutation("maeumChatbot:recordUsage", {
                feature: "test",
                model,
                responseMode: out.mode,
                inputTokens: out.usage.input,
                outputTokens: out.usage.output,
                failureCode: out.mode === "handoff" ? out.reason : undefined,
            }).catch(() => {});
        }

        return NextResponse.json({
            success: true,
            id: out.id,
            mode: out.mode,
            reason: out.reason,
            category: out.category,
            source: out.source,
            answer: out.answer,
            follow: out.follow,
            stage: out.state.stage,
            stageLabel: MAEUM_STAGES[out.state.stage],
            person: out.state.person,
            paid: out.state.paid,
            time: out.state.time,
            noCall: out.state.noCall,
            offer: out.state.offer,
            sessionToken: signSession(out.state),
            activeCount: rows.length,
        });
    } catch (error) {
        console.error("Admin test error:", error);
        return NextResponse.json({ success: false, message: "테스트 실행 중 오류" }, { status: 500 });
    }
}
