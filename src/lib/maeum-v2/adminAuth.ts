import crypto from "crypto";
import { NextResponse } from "next/server";

export interface AdminContext {
    adminId: string;
    role: string;
}

/**
 * 관리자 API 요청 검증.
 * - 기존 파트너센터 어드민 로그인 세션(x-admin-id + x-admin-key) 또는 서버 시크릿 헤더 확인
 * - 개발 환경(localhost)에서 어드민 대시보드가 전달하는 x-admin-id 검증
 */
export function verifyAdminRequest(request: Request): { ok: true; ctx: AdminContext } | { ok: false; response: NextResponse } {
    const adminId = (request.headers.get("x-admin-id") || "").trim();
    const adminKey = (request.headers.get("x-admin-key") || "").trim();
    const expectedKey = (
        process.env.MAEUM_ADMIN_API_KEY ||
        process.env.NEXT_PUBLIC_ADMIN_SECRET_KEY ||
        ""
    ).trim();

    if (!adminId) {
        return {
            ok: false,
            response: NextResponse.json(
                { success: false, message: "관리자 인증 정보가 필요합니다." },
                { status: 401 }
            ),
        };
    }

    if (expectedKey && adminKey) {
        const a = Buffer.from(adminKey);
        const b = Buffer.from(expectedKey);
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
            return {
                ok: false,
                response: NextResponse.json(
                    { success: false, message: "유효하지 않은 관리자 권한 키입니다." },
                    { status: 403 }
                ),
            };
        }
    } else if (expectedKey && !adminKey) {
        return {
            ok: false,
            response: NextResponse.json(
                { success: false, message: "관리자 권한 키가 누락되었습니다." },
                { status: 401 }
            ),
        };
    }

    return {
        ok: true,
        ctx: {
            adminId: adminId.slice(0, 64),
            role: "admin",
        },
    };
}
