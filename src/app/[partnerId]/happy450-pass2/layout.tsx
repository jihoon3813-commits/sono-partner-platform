import type { Metadata } from "next";

const OG_IMAGE_URL =
    "https://res.cloudinary.com/lyjyvy54/image/upload/v1796699927/%ED%95%A0%EB%A8%B8%EB%8B%88%EC%99%80_%EC%86%90%EC%9E%90%EC%9D%98_%EB%94%B0%EB%9C%BB%ED%95%9C_%ED%95%B4%EB%B3%80_%EC%82%B0%EC%B1%85_iek3zx.png";

export const metadata: Metadata = {
    title: "소노아임레디 | 더 해피 450 ONE",
    description:
        "군장병 전용 제휴 혜택! 소노호텔앤리조트 멤버십과 GC헬스케어 서비스를 이용하고도 만기 시 납입금 100% 환급 보장되는 더 해피 450 ONE.",
    openGraph: {
        title: "소노아임레디 | 더 해피 450 ONE",
        description:
            "군장병 전용 제휴 혜택! 소노호텔앤리조트 멤버십과 GC헬스케어 서비스를 이용하고도 만기 시 납입금 100% 환급 보장되는 더 해피 450 ONE.",
        images: [
            {
                url: OG_IMAGE_URL,
                width: 1200,
                height: 630,
                alt: "소노아임레디 | 더 해피 450 ONE",
            },
        ],
        type: "website",
    },
    twitter: {
        card: "summary_large_image",
        title: "소노아임레디 | 더 해피 450 ONE",
        description:
            "군장병 전용 제휴 혜택! 소노호텔앤리조트 멤버십과 GC헬스케어 서비스를 이용하고도 만기 시 납입금 100% 환급 보장되는 더 해피 450 ONE.",
        images: [OG_IMAGE_URL],
    },
};

export default function PartnerDirectHappy450Pass2Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
