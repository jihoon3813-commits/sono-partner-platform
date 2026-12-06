import type { Metadata } from "next";

const OG_IMAGE_URL =
    "https://res.cloudinary.com/lyjyvy54/image/upload/v1795863364/%EC%9E%A5%EB%B3%91%EA%B3%BC_%ED%95%A0%EB%A8%B8%EB%8B%88_%EA%B7%A4%EB%A1%9C_%EC%9D%B4%EC%96%B4%EC%A7%84_%EB%A7%88%EC%9D%8C-2_sqsqxw.png";

export const metadata: Metadata = {
    title: "소노아임레디 | 더 해피 450 ONE(MILI) · 군장병 전용",
    description:
        "월 6,000원(제휴카드 30만 원 시)으로 준비하는 할머니·부모님 GC헬스케어 무료 케어와 소노호텔앤리조트 연 10박 회원가! 안 쓰면 만기 시 정상가 450만 원 100% 전액 환급.",
    openGraph: {
        title: "소노아임레디 | 더 해피 450 ONE(MILI) · 군장병 전용",
        description:
            "업계 유일 GC헬스케어 무료 + 소노리조트 연 10박 무기명 회원가 + 제휴카드 시 월 6,000원! 할인받아도 만기 450만 원 100% 환급.",
        images: [
            {
                url: OG_IMAGE_URL,
                width: 1200,
                height: 630,
                alt: "소노아임레디 더 해피 450 ONE(MILI) 군장병 전용",
            },
        ],
        type: "website",
    },
    twitter: {
        card: "summary_large_image",
        title: "소노아임레디 | 더 해피 450 ONE(MILI) · 군장병 전용",
        description:
            "업계 유일 GC헬스케어 무료 + 소노리조트 연 10박 회원가 + 제휴카드 시 월 6,000원, 만기 100% 환급.",
        images: [OG_IMAGE_URL],
    },
};

export default function Happy450MiliNewProductLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
