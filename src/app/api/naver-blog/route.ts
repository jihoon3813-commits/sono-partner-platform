import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export interface NaverBlogPost {
    id: string;
    title: string;
    link: string;
    category: string;
    excerpt: string;
    thumbnail: string | null;
    pubDate: string;
    formattedDate: string;
}

function stripCdata(value: string): string {
    return value.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1").trim();
}

function decodeHtmlEntities(text: string): string {
    return text
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, " ");
}

function extractTag(xml: string, tag: string): string {
    const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
    const match = xml.match(regex);
    return match ? stripCdata(match[1]) : "";
}

function formatKoreanDate(pubDate: string): string {
    const parsed = new Date(pubDate);
    if (Number.isNaN(parsed.getTime())) return "";
    const kst = new Date(parsed.getTime() + 9 * 60 * 60 * 1000);
    const yyyy = kst.getUTCFullYear();
    const mm = String(kst.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(kst.getUTCDate()).padStart(2, "0");
    return `${yyyy}.${mm}.${dd}`;
}

function parseRssItems(xml: string, limit: number): {
    blogTitle: string;
    blogDescription: string;
    posts: NaverBlogPost[];
} {
    const channelMatch = xml.match(/<channel>([\s\S]*?)<item>/i);
    const channelHeader = channelMatch ? channelMatch[1] : xml;

    const blogTitle = decodeHtmlEntities(extractTag(channelHeader, "title")) || "공식 네이버 블로그";
    const blogDescription = decodeHtmlEntities(extractTag(channelHeader, "description")).replace(/\s+/g, " ").trim();

    const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];

    const parsedItems: NaverBlogPost[] = itemMatches.map((match, index) => {
        const block = match[1];
        const title = decodeHtmlEntities(extractTag(block, "title"));
        const rawLink = extractTag(block, "link");
        const link = rawLink.replace(/\?fromRss=true&trackingCode=rss$/, "");
        const category = decodeHtmlEntities(extractTag(block, "category"));
        const rawDescription = extractTag(block, "description");
        const pubDate = extractTag(block, "pubDate");
        const guid = extractTag(block, "guid") || link || `post-${index}`;

        const imgMatch = rawDescription.match(/<img[^>]+src=["']([^"']+)["']/i);
        const thumbnail = imgMatch ? imgMatch[1] : null;

        const cleanExcerpt = decodeHtmlEntities(
            rawDescription
                .replace(/<[^>]+>/g, " ")
                .replace(/\s+/g, " ")
                .trim()
        );

        return {
            id: guid,
            title,
            link,
            category,
            excerpt: cleanExcerpt,
            thumbnail,
            pubDate,
            formattedDate: formatKoreanDate(pubDate),
        };
    });

    parsedItems.sort((a, b) => {
        const timeA = new Date(a.pubDate).getTime() || 0;
        const timeB = new Date(b.pubDate).getTime() || 0;
        return timeB - timeA;
    });

    return {
        blogTitle,
        blogDescription,
        posts: parsedItems.slice(0, limit),
    };
}

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const blogId = (searchParams.get("blogId") || "mylife0296").replace(/[^a-zA-Z0-9_-]/g, "");
    const rawLimit = Number(searchParams.get("limit") || "10");
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.floor(rawLimit), 1), 20) : 10;

    try {
        const rssUrl = `https://rss.blog.naver.com/${encodeURIComponent(blogId)}.xml`;
        const response = await fetch(rssUrl, {
            cache: "no-store",
            headers: {
                "User-Agent": "Mozilla/5.0 (compatible; SonoPartnerPlatform/1.0)",
            },
        });

        if (!response.ok) {
            return NextResponse.json(
                { error: "네이버 블로그 RSS를 불러오지 못했습니다." },
                { status: response.status }
            );
        }

        const xml = await response.text();
        const data = parseRssItems(xml, limit);

        return NextResponse.json(
            {
                blogId,
                blogUrl: `https://blog.naver.com/PostList.naver?blogId=${encodeURIComponent(blogId)}`,
                ...data,
            },
            {
                headers: {
                    "Cache-Control": "no-store, max-age=0",
                },
            }
        );
    } catch (error) {
        console.error("Failed to fetch Naver blog RSS:", error);
        return NextResponse.json(
            { error: "블로그 글을 불러오는 중 오류가 발생했습니다." },
            { status: 500 }
        );
    }
}
