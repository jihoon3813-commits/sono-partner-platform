import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export type BlogContentBlock =
    | { type: "heading"; text: string }
    | { type: "paragraph"; text: string }
    | { type: "image"; src: string }
    | { type: "quote"; text: string }
    | { type: "hr" };

function decodeHtmlEntities(text: string): string {
    return text
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, " ")
        .replace(/\u200B/g, "");
}

function stripTags(html: string): string {
    return decodeHtmlEntities(
        html
            .replace(/<br\s*\/?>/gi, "\n")
            .replace(/<[^>]+>/g, "")
            .replace(/[ \t]+\n/g, "\n")
            .replace(/\n{3,}/g, "\n\n")
            .trim()
    );
}

function parseSmartEditorBlocks(html: string): BlogContentBlock[] {
    const startIdx = html.indexOf('class="se-main-container');
    if (startIdx === -1) return [];

    const endCandidates = [
        html.indexOf("<!-- //SE-MAIN-CONTAINER -->", startIdx),
        html.indexOf('class="post_tag', startIdx),
        html.indexOf('class="btn_like', startIdx),
    ].filter((idx) => idx !== -1);

    const endIdx = endCandidates.length > 0 ? Math.min(...endCandidates) : startIdx + 80000;
    const containerHtml = html.slice(startIdx, endIdx);

    // Split by top-level se-component blocks
    const compMatches = [...containerHtml.matchAll(/<div class="se-component ([^"]+)"[^>]*>/g)];
    const blocks: BlogContentBlock[] = [];

    for (let i = 0; i < compMatches.length; i++) {
        const compStart = compMatches[i].index ?? 0;
        const compEnd = i + 1 < compMatches.length ? (compMatches[i + 1].index ?? containerHtml.length) : containerHtml.length;
        const compClass = compMatches[i][1];
        const compHtml = containerHtml.slice(compStart, compEnd);

        if (compClass.includes("se-image")) {
            const lazyMatch = compHtml.match(/data-lazy-src="([^"]+)"/i);
            const linkDataMatch = compHtml.match(/data-linkdata='([^']+)'/i);
            const srcMatch = compHtml.match(/<img[^>]+src="([^"]+)"/i);

            let imgSrc = lazyMatch?.[1] || "";
            if (!imgSrc && linkDataMatch?.[1]) {
                try {
                    const parsed = JSON.parse(decodeHtmlEntities(linkDataMatch[1]));
                    if (typeof parsed.src === "string") imgSrc = parsed.src;
                } catch {
                    // ignore invalid JSON
                }
            }
            if (!imgSrc && srcMatch?.[1] && !srcMatch[1].startsWith("data:")) {
                imgSrc = srcMatch[1];
            }

            if (imgSrc) {
                blocks.push({ type: "image", src: imgSrc });
            }
            continue;
        }

        if (compClass.includes("se-horizontalLine")) {
            blocks.push({ type: "hr" });
            continue;
        }

        if (compClass.includes("se-quotation")) {
            const text = stripTags(compHtml);
            if (text) blocks.push({ type: "quote", text });
            continue;
        }

        if (compClass.includes("se-sectionTitle")) {
            const text = stripTags(compHtml);
            if (text) blocks.push({ type: "heading", text });
            continue;
        }

        if (compClass.includes("se-text")) {
            const paragraphs = [...compHtml.matchAll(/<p class="se-text-paragraph[^"]*"[^>]*>([\s\S]*?)<\/p>/g)];
            for (const pMatch of paragraphs) {
                const pInner = pMatch[1];
                const text = stripTags(pInner);
                if (!text) continue;

                const isHeadingSize = /se-fs-fs(19|20|22|24|26|28|30|32)/.test(pInner);
                if (isHeadingSize && text.length <= 80) {
                    blocks.push({ type: "heading", text });
                } else {
                    blocks.push({ type: "paragraph", text });
                }
            }
        }
    }

    return blocks;
}

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const blogId = (searchParams.get("blogId") || "mylife0296").replace(/[^a-zA-Z0-9_-]/g, "");
    const logNo = (searchParams.get("logNo") || "").replace(/[^0-9]/g, "");

    if (!logNo) {
        return NextResponse.json({ error: "logNo가 필요합니다." }, { status: 400 });
    }

    try {
        const postUrl = `https://m.blog.naver.com/${encodeURIComponent(blogId)}/${encodeURIComponent(logNo)}`;
        const response = await fetch(postUrl, {
            cache: "no-store",
            headers: {
                "User-Agent":
                    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
            },
        });

        if (!response.ok) {
            return NextResponse.json(
                { error: "블로그 본문을 불러오지 못했습니다." },
                { status: response.status }
            );
        }

        const html = await response.text();
        const blocks = parseSmartEditorBlocks(html);

        return NextResponse.json(
            {
                blogId,
                logNo,
                postUrl: `https://blog.naver.com/${blogId}/${logNo}`,
                blocks,
            },
            {
                headers: {
                    "Cache-Control": "no-store, max-age=0",
                },
            }
        );
    } catch (error) {
        console.error("Failed to fetch Naver blog post:", error);
        return NextResponse.json(
            { error: "블로그 본문을 불러오는 중 오류가 발생했습니다." },
            { status: 500 }
        );
    }
}
