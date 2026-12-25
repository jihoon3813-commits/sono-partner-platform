import type { Metadata } from "next";
import MaeumV2Landing from "@/components/products/MaeumV2Landing";
import "./maeum-v2.css";

export const metadata: Metadata = {
    title: "소노아임레디 마음든든 5 | 검수용 프리뷰",
    description: "소노아임레디 마음든든 5 상담 중심 개편 랜딩 검수용 페이지",
    robots: { index: false, follow: false },
};

export default function MaeumV2Page() {
    return <MaeumV2Landing showStagingBanner={true} landingKey="maeum-v2" />;
}
