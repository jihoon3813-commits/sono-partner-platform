import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/maeum-v2/adminAuth";
import { convexQuery } from "@/lib/maeum-v2/convex";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const metrics = await convexQuery("maeumChatbot:getMetrics", {});
        return NextResponse.json({ success: true, ...metrics });
    } catch (error) {
        console.error("Admin metrics GET error:", error);
        return NextResponse.json({ success: false, message: "통계 조회 실패" }, { status: 500 });
    }
}
