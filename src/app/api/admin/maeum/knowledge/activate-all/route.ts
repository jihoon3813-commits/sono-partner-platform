import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/maeum-v2/adminAuth";
import { convexMutation } from "@/lib/maeum-v2/convex";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const res = await convexMutation("maeumChatbot:activateAllKnowledge", {
            adminId: auth.ctx.adminId,
        });
        return NextResponse.json({ success: true, ...res });
    } catch (error) {
        console.error("Activate all knowledge error:", error);
        return NextResponse.json({ success: false, message: "일괄 활성화 실패" }, { status: 500 });
    }
}
