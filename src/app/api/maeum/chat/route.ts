import crypto from "crypto";
import { NextResponse } from "next/server";
import { convexMutation, convexQuery } from "@/lib/maeum-v2/convex";
import { maskPII, sensitive } from "@/lib/maeum-v2/dialogue";
import { extractKeywords } from "@/lib/maeum-v2/importer";
import {
    buildLeadSummary,
    generateMaeumReply,
    normalizeConvexKnowledge,
    signFeedbackToken,
    signSession,
    verifySession,
} from "@/lib/maeum-v2/server";
import { ALLOWLISTED_OPENAI_MODELS, MAEUM_CATEGORIES, MAEUM_PLAN } from "@/lib/maeum-v2/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        if (!body || typeof body.question !== "string") {
            return NextResponse.json(
                { success: false, message: "질문을 입력해 주세요." },
                { status: 400 }
            );
        }

        const question = body.question.trim();
        const manualId = typeof body.manualId === "string" ? body.manualId.trim() : undefined;
        const selectedRound =
            typeof body.selectedRound === "number" && Number.isInteger(body.selectedRound)
                ? body.selectedRound
                : undefined;
        const transmissionAllowed = body.transmissionAllowed !== false;
        const session = verifySession(body.sessionToken);

        const [rawPublished, productVersion, settings, monthlyUsage] = await Promise.all([
            convexQuery<any[]>("maeumChatbot:getPublishedKnowledge", { product: "maeum5" }),
            convexQuery<any>("maeumChatbot:getActiveProductVersion", { product: "maeum5" }),
            convexQuery<any>("maeumChatbot:getSettings", {}),
            convexQuery<{ totalTokens: number }>("maeumChatbot:getMonthlyUsageTotal", {}),
        ]);

        const rows = normalizeConvexKnowledge(rawPublished || []);
        const productReviewed = Boolean(
            productVersion &&
                productVersion.approvalStatus === "approved" &&
                productVersion.monthly === MAEUM_PLAN.monthly &&
                productVersion.months === MAEUM_PLAN.months &&
                productVersion.benefitStart === MAEUM_PLAN.start &&
                productVersion.benefitEnd === MAEUM_PLAN.end
        );

        const apiKey = (process.env.OPENAI_API_KEY || "").trim();
        const envModel = (process.env.OPENAI_MODEL || "").trim();
        const configuredModel = ALLOWLISTED_OPENAI_MODELS.some((m) => m.id === settings?.model)
            ? settings.model
            : ALLOWLISTED_OPENAI_MODELS.some((m) => m.id === envModel)
            ? envModel
            : "gpt-4o-mini";

        const budget = Number(settings?.budget || 2_000_000);
        const hardLimit = settings?.hardLimit !== false;
        const budgetAvailable = !hardLimit || Number(monthlyUsage?.totalTokens || 0) < budget;

        const out = await generateMaeumReply(
            {
                question,
                manualId,
                selectedRound,
                rows,
                session,
            },
            {
                productReviewed,
                aiEnabled: Boolean(settings?.aiEnabled),
                apiKey: apiKey || undefined,
                model: configuredModel,
                transmissionAllowed,
                budgetAvailable,
            }
        );

        // API 호출 사용량 기록 (원문 미저장)
        if (out.usage && (out.usage.input > 0 || out.usage.output > 0)) {
            await convexMutation("maeumChatbot:recordUsage", {
                feature: "chat",
                model: configuredModel,
                responseMode: out.mode,
                inputTokens: out.usage.input,
                outputTokens: out.usage.output,
                failureCode: out.mode === "handoff" ? out.reason : undefined,
            }).catch((err) => console.error("recordUsage failed:", err));
        }

        // 고객이 직접 입력한 질문 자동 기록 (개인정보 마스킹 및 잔존 검증 후 검수함에 적재)
        if (
            !manualId &&
            question.length >= 2 &&
            out.id !== "welcome" &&
            out.id !== "urgent" &&
            out.id !== "privacyBlock"
        ) {
            const maskedQuestion = maskPII(question).slice(0, 100).trim();
            if (maskedQuestion.length >= 2 && !sensitive(maskedQuestion)) {
                const normQ = maskedQuestion
                    .normalize("NFKC")
                    .toLowerCase()
                    .replace(/[\s.,?!·…~。]/g, "");
                const dedupeId = `cust_${crypto
                    .createHash("sha256")
                    .update(normQ)
                    .digest("hex")
                    .slice(0, 20)}`;
                const safeCategory = (MAEUM_CATEGORIES as readonly string[]).includes(out.category)
                    ? out.category
                    : "가입·상담";
                const modeLabel =
                    out.mode === "handoff"
                        ? "미응답(확인 필요)"
                        : out.mode === "openai_selected"
                        ? "AI 선택 안내"
                        : out.mode === "calculator"
                        ? "잔금 계산"
                        : out.mode === "faq"
                        ? "기본 안내"
                        : "안내 응답";
                const maskedAnswer =
                    out.mode === "handoff" ? "" : maskPII(out.answer || "").slice(0, 800).trim();

                await convexMutation("maeumChatbot:recordCustomerQuestion", {
                    dedupeId,
                    maskedQuestion,
                    maskedAnswer: sensitive(maskedAnswer) ? "" : maskedAnswer,
                    category: safeCategory,
                    keywords: extractKeywords(maskedQuestion) || maskedQuestion.slice(0, 40),
                    responseMode: out.mode,
                    reasonCode: out.reason,
                    sourceLabel: `고객 직접 질문 · ${modeLabel}`,
                    priority: out.mode === "handoff" ? 90 : 70,
                }).catch((err) => console.error("recordCustomerQuestion failed:", err));
            }
        }

        const nextToken = signSession(out.state);
        const feedbackToken =
            out.id !== "urgent" && out.id !== "privacyBlock" && out.id !== "welcome"
                ? signFeedbackToken({
                      intent: out.category || "확인 필요",
                      mode: out.mode === "openai_selected" ? "AI 선택 안내" : out.mode === "calculator" ? "잔금 계산" : out.mode === "faq" ? "기본 안내" : "상담 전환",
                      knowledgeId: out.knowledgeId,
                      knowledgeVersion: out.version,
                  })
                : null;

        return NextResponse.json({
            success: true,
            id: out.id,
            mode: out.mode,
            category: out.category,
            answer: out.answer,
            source: out.source,
            follow: out.follow,
            choices: out.choices,
            cta: out.cta,
            reason: out.reason,
            calculation: out.calculation,
            leadSummary: buildLeadSummary(out.state, rows),
            sessionToken: nextToken,
            feedbackToken,
            state: {
                person: out.state.person,
                stage: out.state.stage,
                noCall: out.state.noCall,
                paid: out.state.paid,
                time: out.state.time,
                offer: out.state.offer,
            },
            aiConfigured: Boolean(apiKey && settings?.aiEnabled),
        });
    } catch (error) {
        console.error("Maeum chat API error:", error);
        return NextResponse.json(
            {
                success: false,
                id: "handoff",
                mode: "handoff",
                answer: "죄송합니다. 해당 문의는 상담 시 확인 가능합니다. 잠시 후 다시 시도하시거나 전화 상담을 신청해 주세요.",
                choices: [],
            },
            { status: 500 }
        );
    }
}
