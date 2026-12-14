import { api } from "../../../convex/_generated/api";
import { Partner } from "@/lib/types";
import RetentionBoard, { RetentionBoardConfig } from "./RetentionBoard";

interface MaeumRetentionManagementProps {
    isAdmin?: boolean;
    partnerId?: string;
    partners?: Partner[];
}

const CONFIG: RetentionBoardConfig = {
    apiModule: api.maeumRetention,
    eyebrow: "SONO I'M READY · RETENTION",
    title: "연체 관리 (마음든든)",
    description:
        "전체 가입 고객의 납입 회차·연체 해결·환수 및 부활 진행 상태를 관리합니다.",
    totalCardTrend: "전체 가입 고객",
    uploadSuccessMessage: "연체 관리 데이터가 성공적으로 업로드되었습니다.",
    excelSheetName: "연체관리현황",
    excelFilePrefix: "연체관리현황",
};

export default function MaeumRetentionManagement(
    props: MaeumRetentionManagementProps
) {
    return <RetentionBoard config={CONFIG} {...props} />;
}
