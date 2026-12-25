import { ConvexHttpClient } from "convex/browser";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const client = convexUrl ? new ConvexHttpClient(convexUrl) : null;

export function getMaeumConvexClient(): ConvexHttpClient {
    if (!client) {
        throw new Error("NEXT_PUBLIC_CONVEX_URL 환경변수가 설정되지 않았습니다.");
    }
    return client;
}

export async function convexQuery<T = any>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    return await getMaeumConvexClient().query(name as any, args as any);
}

export async function convexMutation<T = any>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    return await getMaeumConvexClient().mutation(name as any, args as any);
}
