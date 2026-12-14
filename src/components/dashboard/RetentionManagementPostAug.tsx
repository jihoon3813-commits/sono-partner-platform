import { api } from "../../../convex/_generated/api";
import { Partner } from "@/lib/types";
import RetentionBoard, { RetentionBoardConfig } from "./RetentionBoard";

interface RetentionManagementPostAugProps {
    isAdmin?: boolean;
    partnerId?: string;
    partners?: Partner[];
}

const CONFIG: RetentionBoardConfig = {
    apiModule: api.retention3,
    eyebrow: "SONO I'M READY · RETENTION (POST-AUG)",
    title: "연체 관리 · 8월 이후 가입",
    description:
        "8월 이후 신규 가입 고객의 납입 회차·연체 해결·환수 및 부활 진행 상태를 관리합니다.",
    totalCardTrend: "8월 이후 가입",
    uploadSuccessMessage:
        "연체 관리(8월 이후 가입) 데이터가 성공적으로 업로드되었습니다.",
    excelSheetName: "연체관리_8월이후가입",
    excelFilePrefix: "연체관리_8월이후가입",
};

export default function RetentionManagementPostAug(
    props: RetentionManagementPostAugProps
) {
    return <RetentionBoard config={CONFIG} {...props} />;
}
