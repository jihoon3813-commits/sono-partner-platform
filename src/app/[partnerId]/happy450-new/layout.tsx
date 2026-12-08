import type { Metadata } from "next";

const OG_IMAGE_URL =
    "https://res.cloudinary.com/lyjyvy54/image/upload/v1796713814/%ED%95%B4%EB%B3%80%EC%97%90%EC%84%9C_%ED%94%BC%EC%96%B4%EB%82%98%EB%8A%94_%EA%B0%80%EC%A1%B1%EC%9D%98_%ED%96%89%EB%B3%B5_jjaqiy.png";

export const metadata: Metadata = {
    title: "소노아임레디 더 해피 450 ONE | 우리 가족을 위한 상조",
    description:
        "가족 여행엔 소노리조트 회원가 혜택을, 평소엔 GC헬스케어 건강상담을 이용하세요.",
    openGraph: {
        title: "소노아임레디 더 해피 450 ONE | 우리 가족을 위한 상조",
        description:
            "가족 여행엔 소노리조트 회원가 혜택을, 평소엔 GC헬스케어 건강상담을 이용하세요.",
        images: [
            {
                url: OG_IMAGE_URL,
                width: 1200,
                height: 630,
                alt: "소노아임레디 더 해피 450 ONE | 우리 가족을 위한 상조",
            },
        ],
        type: "website",
    },
    twitter: {
        card: "summary_large_image",
        title: "소노아임레디 더 해피 450 ONE | 우리 가족을 위한 상조",
        description:
            "가족 여행엔 소노리조트 회원가 혜택을, 평소엔 GC헬스케어 건강상담을 이용하세요.",
        images: [OG_IMAGE_URL],
    },
};

export default function PartnerDirectHappy450NewLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
