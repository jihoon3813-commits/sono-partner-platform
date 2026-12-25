import crypto from "crypto";
import { NextResponse } from "next/server";
import { convexMutation } from "@/lib/maeum-v2/convex";
import { verifySession } from "@/lib/maeum-v2/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        if (!body || !body.sessionToken) {
            return NextResponse.json({ success: false }, { status: 400 });
        }
        const state = verifySession(body.sessionToken);
        if (state.noCall || state.stage === "urgent" || state.stage === "support") {
            return NextResponse.json({ success: true, recorded: false });
        }
        const eventKey =
            typeof body.eventKey === "string" && body.eventKey.trim()
                ? body.eventKey.trim().slice(0, 100)
                : crypto.randomUUID();
        await convexMutation("maeumChatbot:recordSignal", {
            eventKey,
            stage: state.stage,
            person: state.person !== "미선택" ? state.person : undefined,
            callWindow: state.time || undefined,
            exampleRound: state.paid ?? undefined,
            convertedToLead: Boolean(body.convertedToLead),
            applicationNo:
                typeof body.applicationNo === "string" ? body.applicationNo.slice(0, 64) : undefined,
            campaignCode:
                typeof body.campaignCode === "string" ? body.campaignCode.slice(0, 64) : undefined,
        });
        return NextResponse.json({ success: true, recorded: true });
    } catch (error) {
        console.error("Maeum signal API error:", error);
        return NextResponse.json({ success: false }, { status: 500 });
    }
}
