import { NextResponse } from "next/server";
import { convexQuery } from "@/lib/maeum-v2/convex";
import { filterApprovedKnowledge, normalizeConvexKnowledge } from "@/lib/maeum-v2/server";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
        const raw = await convexQuery<any[]>("maeumChatbot:getPublishedKnowledge", {
            product: "maeum5",
        });
        const approved = filterApprovedKnowledge(normalizeConvexKnowledge(raw || [])).map((r) => ({
            id: r.id,
            category: r.category,
            title: r.title,
            answer: r.answer,
            source: r.source,
            priority: r.priority,
            version: r.version,
        }));
        return NextResponse.json({ success: true, items: approved });
    } catch (error) {
        console.error("Maeum public FAQ error:", error);
        return NextResponse.json({ success: true, items: [] });
    }
}
