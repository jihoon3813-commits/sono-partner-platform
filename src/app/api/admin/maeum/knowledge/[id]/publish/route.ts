import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/maeum-v2/adminAuth";
import { convexMutation } from "@/lib/maeum-v2/convex";

export const dynamic = "force-dynamic";

export async function POST(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const { id } = await context.params;
        const body = await request.json().catch(() => ({}));
        const active = body.active !== false;

        const result = await convexMutation("maeumChatbot:toggleKnowledgeActive", {
            logicalId: id,
            active,
            expectedVersion:
                typeof body.expectedVersion === "number" ? body.expectedVersion : undefined,
            adminId: auth.ctx.adminId,
        });
        return NextResponse.json({ success: true, result });
    } catch (error) {
        const msg = error instanceof Error ? error.message : "게시 실패";
        return NextResponse.json(
            { success: false, message: msg },
            { status: msg === "conflict" ? 409 : msg === "not_found" ? 404 : 500 }
        );
    }
}
