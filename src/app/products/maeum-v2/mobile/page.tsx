import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "마음든든 5 모바일 시안 | 검수용",
    robots: { index: false, follow: false },
};

export default function MaeumV2MobilePreviewPage() {
    return (
        <div
            style={{
                minHeight: "100vh",
                margin: 0,
                background: "#eef3f4",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "24px 12px",
                gap: "14px",
                fontFamily: "'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
            }}
        >
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", justifyContent: "center", fontSize: 13, color: "#122f3f" }}>
                <strong>마음든든 5 모바일 시안 (390px)</strong>
                <Link href="/products/maeum-v2" style={{ color: "#007f72", fontWeight: 700, textDecoration: "underline" }}>
                    PC 화면으로 보기
                </Link>
                <Link href="/partner-center/dashboard" style={{ color: "#007f72", fontWeight: 700, textDecoration: "underline" }}>
                    관리자 이동
                </Link>
            </div>
            <iframe
                title="마음든든 5 모바일 화면 (390px)"
                src="/products/maeum-v2"
                style={{
                    width: 390,
                    maxWidth: "100%",
                    height: "min(844px, calc(100vh - 96px))",
                    border: "10px solid #122f3f",
                    borderRadius: 34,
                    background: "#fff",
                    boxShadow: "0 20px 60px rgba(5, 48, 68, 0.18)",
                }}
            />
        </div>
    );
}
