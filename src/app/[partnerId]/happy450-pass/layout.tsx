import type { Metadata } from "next";

const OG_IMAGE_URL = "/images/happy450-pass-v2/leave.webp";

export const metadata: Metadata = {
    title: "군 간부를 위한 더 해피 450 ONE | 밀리패스 × 소노아임레디",
    description:
        "부모님 장례와 결혼 준비, 소노호텔앤리조트 우대까지. 밀리패스 인증 군 간부를 위한 상조상품의 구좌별 납입금과 이용 조건을 확인해 보세요.",
    openGraph: {
        title: "군 간부를 위한 더 해피 450 ONE | 밀리패스 × 소노아임레디",
        description:
            "부모님 장례와 결혼 준비, 소노호텔앤리조트 우대까지. 밀리패스 인증 군 간부를 위한 상조상품의 구좌별 납입금과 이용 조건을 확인해 보세요.",
        images: [
            {
                url: OG_IMAGE_URL,
                width: 1122,
                height: 1402,
                alt: "군 간부를 위한 더 해피 450 ONE | 밀리패스 × 소노아임레디",
            },
        ],
        type: "website",
    },
    twitter: {
        card: "summary_large_image",
        title: "군 간부를 위한 더 해피 450 ONE | 밀리패스 × 소노아임레디",
        description:
            "부모님 장례와 결혼 준비, 소노호텔앤리조트 우대까지. 밀리패스 인증 군 간부를 위한 상조상품의 구좌별 납입금과 이용 조건을 확인해 보세요.",
        images: [OG_IMAGE_URL],
    },
};

export default function PartnerDirectHappy450PassLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
