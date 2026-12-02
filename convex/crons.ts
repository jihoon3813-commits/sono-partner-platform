import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// 분단위 지정 시각 자동 동기화 (매 1분마다 KST 시각 체크 후 해당 분 시각 설정 플랜 자동 실행)
crons.interval(
    "minute-level-auto-update-checker",
    { minutes: 1 },
    internal.products.runAutoUpdateCron,
    {}
);

// 매 1분마다 발송대기(pending/processing) 상태에 멈춘 문자를 점검하여 클라우드 자동백업 발송 또는 복구 수행
crons.interval(
    "sweep stuck sms outbox",
    { minutes: 1 },
    internal.sms.sweepStuckOutbox,
    {}
);

// 매 5분마다 본사 구글 시트(라이프앤조이_비즈이노 현황표) 변경/해약 사항을 자동 동기화
crons.interval(
    "sync lifejoy google sheets",
    { minutes: 5 },
    internal.googleSheets.syncFromGoogleSheetsCron,
    {}
);

export default crons;
