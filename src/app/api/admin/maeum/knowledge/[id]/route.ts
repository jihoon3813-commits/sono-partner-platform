import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/maeum-v2/adminAuth";
import { convexMutation } from "@/lib/maeum-v2/convex";

export const dynamic = "force-dynamic";

export async function PATCH(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const { id } = await context.params;
        const body = await request.json().catch(() => null);
        if (!body || typeof body.active !== "boolean") {
            return NextResponse.json({ success: false, message: "활성 여부 값이 필요합니다." }, { status: 400 });
        }

        const result = await convexMutation("maeumChatbot:toggleKnowledgeActive", {
            logicalId: id,
            active: body.active,
            expectedVersion:
                typeof body.expectedVersion === "number" ? body.expectedVersion : undefined,
            adminId: auth.ctx.adminId,
        });

        return NextResponse.json({ success: true, result });
    } catch (error) {
        const msg = error instanceof Error ? error.message : "변경 실패";
        return NextResponse.json(
            { success: false, message: msg === "conflict" ? "버전 충돌이 발생했습니다. 다시 열어 주세요." : msg },
            { status: msg === "conflict" ? 409 : msg === "not_found" ? 404 : 500 }
        );
    }
}

export async function DELETE(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    const auth = verifyAdminRequest(request);
    if (!auth.ok) return auth.response;

    try {
        const { id } = await context.params;
        const result = await convexMutation("maeumChatbot:archiveKnowledge", {
            logicalId: id,
            adminId: auth.ctx.adminId,
            reasonCode: "admin_delete",
        });
        return NextResponse.json({ success: true, result });
    } catch (error) {
        const msg = error instanceof Error ? error.message : "보관 처리 실패";
        return NextResponse.json({ success: false, message: msg }, { status: msg === "not_found" ? 404 : 500 });
    }
}
