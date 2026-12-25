import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
    // 파트너(지사/대리점) 테이블
    partners: defineTable({
        partnerId: v.string(), // P-12345
        companyName: v.string(),
        businessNumber: v.string(),
        ceoName: v.string(),
        managerName: v.string(),
        managerPhone: v.string(),
        managerEmail: v.string(),
        inquiryPhone: v.optional(v.string()), // 랜딩페이지 하단 상담바 노출 대표번호
        shopUrl: v.optional(v.string()),
        shopType: v.string(),
        memberCount: v.string(),
        partnerGroup: v.optional(v.string()), // 'ALL' (전체 상품 판매) | 'COMBINED' (결합 상품 판매)
        showLandingUrl: v.optional(v.boolean()),
        landingVisibility: v.optional(
            v.object({
                smartcare: v.optional(v.boolean()),
                happy450: v.optional(v.boolean()),
                maeum: v.optional(v.boolean()),
                maeumAd: v.optional(v.boolean()),
                smartcareAd: v.optional(v.boolean()),
                maeumNew: v.optional(v.boolean()),
                maeumMili: v.optional(v.boolean()),
                happy450Mili: v.optional(v.boolean()),
                happy450MiliNew: v.optional(v.boolean()),
                happy450Pass: v.optional(v.boolean()),
                happy450New: v.optional(v.boolean()),
            })
        ),
        customUrl: v.string(), // 도메인/p/뒤에 붙는 url
        logoUrl: v.optional(v.string()),
        logoText: v.optional(v.string()),
        landingTitle: v.optional(v.string()),
        pointInfo: v.string(),
        brandColor: v.string(),
        loginId: v.string(),
        loginPassword: v.string(),
        status: v.string(), // 'active', 'inactive'
        parentPartnerId: v.optional(v.string()),
        parentPartnerName: v.optional(v.string()),
        role: v.optional(v.string()), // 'master', 'tm'
        sonoAuthCode: v.optional(v.string()), // 소노접수 인증코드 (예: BIZI0011)
        affiliation: v.optional(v.string()), // 소속 (마음든든 파트너용)
        employeeNumber: v.optional(v.string()), // 사원번호 (마음든든 파트너용)
        departmentName: v.optional(v.string()), // 부서(팀)명 (마음든든 파트너용)
        autoSmsSettings: v.optional(v.object({ products: v.optional(v.any()) })),
        createdAt: v.string(),
        approvedAt: v.optional(v.string()),
        approvedBy: v.optional(v.string()),
    })
        .index("by_partnerId", ["partnerId"])
        .index("by_loginId", ["loginId"])
        .index("by_customUrl", ["customUrl"])
        .index("by_parentPartnerId", ["parentPartnerId"]),

    // 고객 신청서 테이블
    applications: defineTable({
        applicationNo: v.string(), // SA-날짜-랜덤
        partnerId: v.string(),
        partnerName: v.optional(v.string()),
        productType: v.optional(v.string()),
        planType: v.optional(v.string()),
        products: v.optional(v.string()),
        customerName: v.optional(v.string()),
        customerBirth: v.optional(v.string()),
        customerGender: v.optional(v.string()),
        customerPhone: v.optional(v.string()),
        customerEmail: v.optional(v.string()),
        customerAddress: v.optional(v.string()),
        customerZipcode: v.optional(v.string()),
        partnerMemberId: v.optional(v.string()),
        preferredContactTime: v.optional(v.string()),
        inquiry: v.optional(v.string()),
        accessPath: v.optional(v.string()), // 'H' for Homepage, 'D' for Direct
        landingKey: v.optional(v.string()), // 유입 랜딩 키 (예: happy450-pass, happy450-new, smartcare 등)
        landingUrl: v.optional(v.string()), // 유입 랜딩 경로 (예: /products/happy450-pass)
        status: v.string(), // '접수', '상담중', '가입완료', '취소' 등
        assignedTo: v.optional(v.string()),
        createdAt: v.string(),
        updatedAt: v.string(),
        contractDate: v.optional(v.string()),
        deliveryDate: v.optional(v.string()),
        settlement_date: v.optional(v.string()),
        settlementDate: v.optional(v.string()),
        // 추가 필드
        firstPaymentDate: v.optional(v.string()), // 초회납입일
        registrationDate: v.optional(v.string()), // 신규등록일
        paymentMethod: v.optional(v.string()), // 납입방법
        cancellationProcessing: v.optional(v.string()), // 해약처리
        withdrawalProcessing: v.optional(v.string()), // 청약철회
        remarks: v.optional(v.string()), // 비고(사유)
        statusUpdatedAt: v.optional(v.string()), // 상태값 변경일시
        duplicateConfirmed: v.optional(v.boolean()), // 중복 확인 완료 여부
        isAdditionalRegistration: v.optional(v.boolean()), // 추가 접수 여부
        // 소노아임레디(THEHAPPYONE) 자동 접수 관련 필드
        sonoRegisterStatus: v.optional(v.string()), // 'SUCCESS', 'DUPLICATE', 'FAILED'
        sonoRegisteredAt: v.optional(v.string()), // 접수 시도/성공 일시
        sonoRegisterMessage: v.optional(v.string()), // 접수 결과 메시지 (예: '상담 신청 완료', '오늘 접수된 내용입니다' 등)
        sonoAuthCodeUsed: v.optional(v.string()), // 전송 시 사용된 소노 인증코드
        // 마음든든 전자계약 관련 필드
        contractTemplateId: v.optional(v.string()), // 전자계약 양식 ID
        contractData: v.optional(v.any()), // 전자계약 입력 데이터
        contractSignatureDataUrl: v.optional(v.string()), // 전자서명 이미지 데이터 URL
        contractPdfStorageId: v.optional(v.id("_storage")), // 생성된 전자계약 PDF 파일 ID
        contractSignedAt: v.optional(v.string()), // 전자서명 일시
        // 마음든든 사은품 선택 필드
        selectedGift: v.optional(v.string()), // 선택한 사은품 제품명
        selectedGiftId: v.optional(v.string()), // 선택한 사은품 ID
        // 구글 시트(라이프앤조이_비즈이노 현황표) 연동 관련 필드
        googleSheetRegisteredAt: v.optional(v.string()), // 구글 시트 등록 일시
        googleSheetName: v.optional(v.string()), // 등록/동기화된 시트 탭명 (예: 26.12월 일반상조)
        googleSheetRowIndex: v.optional(v.number()), // 시트 행 번호 (1-based)
        googleSheetSyncedAt: v.optional(v.string()), // 최근 시트 동기화 일시
        googleSheetCallResult: v.optional(v.string()), // 통화결과
        googleSheetSalesPerson: v.optional(v.string()), // 영업인
        googleSheetJoinedSlots: v.optional(v.string()), // 가입구좌
        googleSheetTransferDate: v.optional(v.string()), // 이체일자
        googleContactsSyncedAt: v.optional(v.number()), // 구글 주소록 동기화 일시
        idempotencyKey: v.optional(v.string()), // 중복 접수 방지 키
    })
        .index("by_applicationNo", ["applicationNo"])
        .index("by_partnerId", ["partnerId"])
        .index("by_createdAt", ["createdAt"])
        .index("by_customer_sync", ["customerName", "customerPhone", "partnerName"])
        .index("by_idempotencyKey", ["idempotencyKey"]),

    // 상품 테이블 
    products: defineTable({
        brand: v.string(),
        model: v.string(),
        name: v.string(),
        category: v.optional(v.string()),
        slotCount: v.optional(v.number()), // 구좌수 (2, 3, 4, 6 등)
        monthlyPayment: v.optional(v.number()), // 월 납입금
        cardDiscountPayment: v.optional(v.number()), // 카드 할인시 납입금
        image: v.string(),
        isVisible: v.optional(v.boolean()), // 노출 여부
        hasGift: v.optional(v.boolean()), // 사은품 제공 여부
        isBest: v.optional(v.boolean()), // 베스트 상품 여부
        order: v.optional(v.number()), // 정렬 순서
        promotionId: v.optional(v.union(v.id("promotions"), v.null())), // 프로모션 연결
        careProductId: v.optional(v.union(v.id("careProducts"), v.null())), // 연결된 스마트케어 상품 (플랜)
        createdAt: v.optional(v.string()),
        updatedAt: v.optional(v.string()),
        tag: v.optional(v.string()), // Old field for compatibility during migration
    })
        .index("by_category", ["category"])
        .index("by_brand", ["brand"])
        .index("by_slotCount", ["slotCount"])
        .index("by_careProductId", ["careProductId"])
        .index("by_isVisible", ["isVisible"]),

    // 파트너 신청서 (Legacy/Backup)
    partnerApplications: defineTable({
        requestId: v.string(),
        companyName: v.string(),
        businessNumber: v.string(),
        ceoName: v.string(),
        companyAddress: v.optional(v.string()),
        companyPhone: v.optional(v.string()),
        managerName: v.string(),
        managerDepartment: v.optional(v.string()),
        managerPhone: v.string(),
        managerEmail: v.string(),
        shopType: v.string(),
        shopUrl: v.optional(v.string()),
        monthlyVisitors: v.optional(v.string()),
        memberCount: v.optional(v.string()),
        mainProducts: v.optional(v.string()),
        expectedMonthlySales: v.optional(v.string()),
        pointRate: v.optional(v.string()),
        additionalRequest: v.optional(v.string()),
        parentPartnerId: v.optional(v.string()),
        parentPartnerName: v.optional(v.string()),
        status: v.string(),
        createdAt: v.string(),
        reviewedBy: v.optional(v.string()),
        reviewedAt: v.optional(v.string()),
    }),

    // 고객 (Legacy or Extra)
    customers: defineTable({
        col1: v.optional(v.string()),
        col2: v.optional(v.string()),
        col3: v.optional(v.string()),
        col4: v.optional(v.string()),
        col5: v.optional(v.string()),
        col6: v.optional(v.string()),
        col7: v.optional(v.string()),
        col8: v.optional(v.string()),
        rawData: v.optional(v.any()),
    }),

    // 파트너 신청 요청 테이블 (Active)
    partnerRequests: defineTable({
        requestId: v.string(),
        companyName: v.string(),
        businessNumber: v.string(),
        ceoName: v.string(),
        companyAddress: v.optional(v.string()),
        companyPhone: v.optional(v.string()),
        managerName: v.string(),
        managerDepartment: v.optional(v.string()),
        managerPhone: v.string(),
        managerEmail: v.string(),
        // Mall Info (Requested)
        loginId: v.optional(v.string()),
        loginPassword: v.optional(v.string()),
        customUrl: v.optional(v.string()), // Subdomain

        shopType: v.string(),
        shopUrl: v.optional(v.string()),
        partnerGroup: v.optional(v.string()),
        monthlyVisitors: v.optional(v.string()),
        memberCount: v.optional(v.string()),
        mainProducts: v.optional(v.string()),
        expectedMonthlySales: v.optional(v.string()),
        pointRate: v.optional(v.string()),
        additionalRequest: v.optional(v.string()),
        parentPartnerId: v.optional(v.string()),
        parentPartnerName: v.optional(v.string()),
        status: v.string(), // 'pending', 'approved', 'rejected'
        createdAt: v.string(),
        reviewedBy: v.optional(v.string()),
        reviewedAt: v.optional(v.string()),
    })
        .index("by_requestId", ["requestId"])
        .index("by_status", ["status"]),

    // 관리자 테이블
    admins: defineTable({
        adminId: v.string(),
        email: v.string(),
        password: v.string(),
        role: v.string(),
        adminName: v.string(),
        lastLogin: v.optional(v.string()),
    })
        .index("by_adminId", ["adminId"])
        .index("by_email", ["email"]),

    // 상태 변경 이력 테이블
    statusHistory: defineTable({
        historyId: v.string(),
        applicationNo: v.string(),
        previousStatus: v.string(),
        newStatus: v.string(),
        changedBy: v.string(),
        changedAt: v.string(),
        memo: v.optional(v.string()),
    })
        .index("by_applicationNo", ["applicationNo"]),

    // 시스템 설정 테이블 (양식 다운로드 링크 등)
    settings: defineTable({
        key: v.string(), // 'standard_template_url', 'admin_template_url'
        value: v.string(),
        updatedAt: v.string(),
    }).index("by_key", ["key"]),

    // 자료실 테이블
    resources: defineTable({
        title: v.string(),
        description: v.optional(v.string()),
        type: v.string(), // 'image', 'video', 'file'
        fileUrl: v.string(), // Storage ID (as string) or external URL
        storageId: v.optional(v.id("_storage")),
        thumbnailUrl: v.optional(v.string()),
        thumbnailStorageId: v.optional(v.id("_storage")),
        isExternalUrl: v.boolean(), // true if fileUrl is an external link
        createdAt: v.string(),
        updatedBy: v.optional(v.string()),
    }).index("by_type", ["type"]),

    // 통계(방문자/페이지뷰) 테이블
    analytics: defineTable({
        partnerId: v.string(), // 파트너 ID (customUrl 또는 partnerId)
        date: v.string(), // YYYY-MM-DD
        path: v.string(), // 접속 경로
        visitorId: v.string(), // 방문자 식별자 (세션/쿠키 기반)
        userAgent: v.optional(v.string()),
        referrer: v.optional(v.string()), // 유입 경로 / 사이트 URL
        ip: v.optional(v.string()), // 방문자 IP 주소
        createdAt: v.string(),
    })
        .index("by_partnerId", ["partnerId"])
        .index("by_date", ["date"])
        .index("by_partner_date", ["partnerId", "date"])
        .index("by_path", ["path"]),

    // 프로모션 테이블
    promotions: defineTable({
        title: v.string(),
        period: v.string(),
        description: v.optional(v.string()), // 혜택 텍스트
        imageUrl: v.optional(v.string()), // 혜택 이미지 URL or Storage ID
        externalUrl: v.optional(v.string()), // 혜택 외부 링크 URL
        isActive: v.boolean(),
        createdAt: v.string(),
    }).index("by_isActive", ["isActive"]),

    // 진행 상태 설정 테이블
    applicationStatuses: defineTable({
        label: v.string(), // 표시 명칭 (예: 접수, 대기 등)
        color: v.optional(v.string()), // 테마 색상 (hex or tailwind class)
        order: v.number(), // 정렬 순서
        isActive: v.boolean(), // 활성화 여부
        isSystem: v.optional(v.boolean()), // 시스템 기본값 여부 (삭제 방지용)
        isPartnerVisible: v.optional(v.boolean()), // 파트너에게 노출 및 변경 허용 여부
    }).index("by_order", ["order"]),

    // 유지율 관리 데이터 테이블
    retentionRecords: defineTable({
        certNo: v.string(), // 증권번호
        memberNo: v.string(), // 회원번호
        joinDate: v.string(), // 가입일자
        customerName: v.string(), // 고객명
        birth: v.string(), // 생년월일
        phone: v.string(), // 휴대전화
        productName: v.string(), // 가입상품
        joinStatus: v.string(), // 가입상태
        b2bCompany: v.string(), // B2B회사명
        paymentStatus: v.string(), // 납입상태
        modelName: v.optional(v.string()), // 모델분류명
        transferDate: v.optional(v.string()), // 이체일자
        paymentMethod: v.string(), // 납입방법
        cancelStatus: v.optional(v.string()), // 해약처리
        approvalStatus: v.string(), // 승인상태
        b2bId: v.optional(v.string()), // B2B사번
        idNo: v.string(), // ID_NO (R열 - 매핑 기준)
        discountCount: v.number(), // 특별할인회차
        actualPaymentCount: v.number(), // 실납입회차
        uploadedAt: v.string(),
    }).index("by_idNo", ["idNo"]),

    // 파트너별 유지율 ID_NO 매핑 테이블
    partnerRetentionMappings: defineTable({
        partnerId: v.string(),
        idNos: v.array(v.string()), // ['김지훈', '김현진' 등]
        updatedAt: v.string(),
    }).index("by_partnerId", ["partnerId"]),

    // 유지율 관리 메모/이력 테이블
    retentionMemos: defineTable({
        customerKey: v.string(), // 고객명 + 생년월일 + 휴대전화 (고유 식별자)
        content: v.string(),
        createdBy: v.string(),
        createdAt: v.string(),
    }).index("by_customerKey", ["customerKey"]),

    // 유지율2 관리 데이터 테이블
    retentionRecords2: defineTable({
        memberNo: v.string(), // 회원번호 (Col A)
        uniqueNo: v.optional(v.string()), // 고유번호 (Col B)
        customerName: v.string(), // 고객명 (Col C)
        birth: v.string(), // 생년월일 (Col D)
        phone: v.string(), // 휴대전화 (Col E)
        productName: v.string(), // 가입상품 (Col F)
        paymentStatus: v.string(), // 납입상태 (Col G)
        joinStatus: v.string(), // 가입상태 (Col H)
        joinDate: v.string(), // 가입일자 (Col I)
        transferDate: v.optional(v.string()), // 이체일자 (Col J)
        paymentMethod: v.string(), // 납입방법 (Col K)
        cancelStatus: v.optional(v.string()), // 해약처리 (Col L)
        cancelDate: v.optional(v.string()), // 해약처리일 (Col M)
        approvalStatus: v.string(), // 승인상태 (Col N)
        b2bCompany: v.string(), // B2B회사명 (Col O)
        idNo: v.string(), // ID_NO (Col P)
        discountCount: v.number(), // 특별할인회차 (Col Q)
        actualPaymentCount: v.number(), // 실납입회차 (Col R)
        subCompany: v.optional(v.string()), // 소속(업체명) (Col S)
        transferorName: v.optional(v.string()), // 전해자명 (Col T)

        // 매칭된 파트너 정보 (업로드 시/동기화 시 자동 바인딩 저장)
        partnerId: v.optional(v.string()),
        partnerName: v.optional(v.string()),
        parentPartnerId: v.optional(v.string()),
        parentPartnerName: v.optional(v.string()),

        // 수동 선택 상태
        refundStatus: v.optional(v.string()), // 환수여부 (100%~40%, 선택없음)
        refundUpdatedAt: v.optional(v.string()),
        revivalStatus: v.optional(v.string()), // 부활여부 (부활완료, 부활예정, 취소, 선택없음)
        revivalUpdatedAt: v.optional(v.string()),
        delinquencyResolveStatus: v.optional(v.string()), // 연체해결 (해결함, 미해결)
        delinquencyResolveUpdatedAt: v.optional(v.string()),

        uploadedAt: v.string(),
    }).index("by_idNo", ["idNo"])
      .index("by_partnerId", ["partnerId"])
      .index("by_parentPartnerId", ["parentPartnerId"]),

    // 파트너별 유지율2 ID_NO 매핑 테이블
    partnerRetentionMappings2: defineTable({
        partnerId: v.string(),
        idNos: v.array(v.string()), // ['김지훈', '김현진' 등]
        updatedAt: v.string(),
    }).index("by_partnerId", ["partnerId"]),

    // 유지율2 관리 메모/이력 테이블
    retentionMemos2: defineTable({
        customerKey: v.string(), // 고객명 + 생년월일 + 휴대전화 (고유 식별자)
        content: v.string(),
        createdBy: v.string(),
        createdAt: v.string(),
    }).index("by_customerKey", ["customerKey"]),

    // 유지율(8월 이후 가입) 관리 데이터 테이블
    retentionRecords3: defineTable({
        memberNo: v.string(), // 회원번호 (Col A)
        uniqueNo: v.optional(v.string()), // 고유번호 (Col B)
        customerName: v.string(), // 고객명 (Col C)
        birth: v.string(), // 생년월일 (Col D)
        phone: v.string(), // 휴대전화 (Col E)
        productName: v.string(), // 가입상품 (Col F)
        paymentStatus: v.string(), // 납입상태 (Col G)
        joinStatus: v.string(), // 가입상태 (Col H)
        joinDate: v.string(), // 가입일자 (Col I)
        transferDate: v.optional(v.string()), // 이체일자 (Col J)
        paymentMethod: v.string(), // 납입방법 (Col K)
        cancelStatus: v.optional(v.string()), // 해약처리 (Col L)
        cancelDate: v.optional(v.string()), // 해약처리일 (Col M)
        approvalStatus: v.string(), // 승인상태 (Col N)
        b2bCompany: v.string(), // B2B회사명 (Col O)
        idNo: v.string(), // ID_NO (Col P)
        discountCount: v.number(), // 특별할인회차 (Col Q)
        actualPaymentCount: v.number(), // 실납입회차 (Col R)
        subCompany: v.optional(v.string()), // 소속(업체명) (Col S)
        transferorName: v.optional(v.string()), // 전해자명 (Col T)

        // 매칭된 파트너 정보 (업로드 시/동기화 시 자동 바인딩 저장)
        partnerId: v.optional(v.string()),
        partnerName: v.optional(v.string()),
        parentPartnerId: v.optional(v.string()),
        parentPartnerName: v.optional(v.string()),

        // 수동 선택 상태
        refundStatus: v.optional(v.string()), // 환수여부 (100%~40%, 선택없음)
        refundUpdatedAt: v.optional(v.string()),
        revivalStatus: v.optional(v.string()), // 부활여부 (부활완료, 부활예정, 취소, 선택없음)
        revivalUpdatedAt: v.optional(v.string()),
        delinquencyResolveStatus: v.optional(v.string()), // 연체해결 (해결함, 미해결)
        delinquencyResolveUpdatedAt: v.optional(v.string()),

        uploadedAt: v.string(),
    }).index("by_idNo", ["idNo"])
      .index("by_partnerId", ["partnerId"])
      .index("by_parentPartnerId", ["parentPartnerId"]),

    // 파트너별 유지율(8월 이후 가입) ID_NO 매핑 테이블
    partnerRetentionMappings3: defineTable({
        partnerId: v.string(),
        idNos: v.array(v.string()),
        updatedAt: v.string(),
    }).index("by_partnerId", ["partnerId"]),

    // 유지율(8월 이후 가입) 관리 메모/이력 테이블
    retentionMemos3: defineTable({
        customerKey: v.string(),
        content: v.string(),
        createdBy: v.string(),
        createdAt: v.string(),
    }).index("by_customerKey", ["customerKey"]),


    // 스마트케어/상조 상품정보 테이블
    careProducts: defineTable({
        name: v.string(), // 상품명 (예: 스마트케어 4더블, 더해피450 ONE)
        productType: v.optional(v.string()), // 'combination' (결합상품) | 'standard' (일반상품)
        slotCount: v.number(), // 구좌수 (예: 4)
        target: v.string(), // 대상 (예: 일반 가전 / 대형 가전)
        monthlyPayment: v.number(), // 월 납입금 (예: 66000)
        cardDiscountPayment: v.optional(v.number()), // 제휴카드 할인금액
        features: v.array(v.string()), // 특장점 3개
        syncUrl: v.optional(v.string()), // 제품 동기화 URL
        backupSyncUrl: v.optional(v.string()), // 이전 동기화 URL 백업 (예: 비즈이노 복구용)
        paymentCount: v.optional(v.string()), // 납입회차
        defermentPeriod: v.optional(v.string()), // 거치기간
        maturityCount: v.optional(v.string()), // 만기회차
        order: v.optional(v.number()), // 정렬 순서
        autoUpdate: v.optional(v.boolean()), // 자동 업데이트 On/Off
        autoUpdateSchedule: v.optional(v.string()), // "00:00" (매일 0시) | "12:00" (매일 12시) | "both" (0시 & 12시)
        lastSyncedAt: v.optional(v.string()), // 최근 동기화 수행 시각
        createdAt: v.optional(v.string()),
        updatedAt: v.optional(v.string()),
    }).index("by_slotCount", ["slotCount"]),

    // 상담 녹취 음성파일 테이블
    recordings: defineTable({
        applicationNo: v.string(), // 고객 신청번호
        storageId: v.id("_storage"), // Convex Storage ID
        fileName: v.string(), // 원본 파일명
        fileSize: v.number(), // 바이트 단위 크기
        fileType: v.string(), // 파일 MIME 타입 (예: audio/mpeg, audio/m4a)
        duration: v.optional(v.number()), // 재생시간(초)
        uploadedAt: v.string(), // 업로드 일시 (KST string)
        uploadedBy: v.optional(v.string()), // 업로드한 사용자명/파트너명
        memo: v.optional(v.string()), // 녹취 메모 (예: 계약안내 동의, 1차 상담 등)
        transcript: v.optional(v.string()), // STT 변환된 녹취 텍스트 전문
        transcribedAt: v.optional(v.string()), // 텍스트 변환/수정 일시 (KST string)
    })
        .index("by_applicationNo", ["applicationNo"])
        .index("by_uploadedAt", ["uploadedAt"]),
    // 마음든든 전자계약서 양식 테이블
    maeumContractTemplates: defineTable({
        name: v.string(),
        storageId: v.id("_storage"),
        fileName: v.string(),
        pageCount: v.number(),
        fields: v.array(
            v.object({
                id: v.string(),
                type: v.string(), // 'text' | 'checkbox' | 'signature' | 'date'
                fieldKey: v.string(),
                label: v.string(),
                placeholder: v.optional(v.string()),
                required: v.optional(v.boolean()),
                page: v.number(),
                xRatio: v.number(),
                yRatio: v.number(),
                widthRatio: v.number(),
                heightRatio: v.number(),
                fontSize: v.optional(v.number()),
                checkedValue: v.optional(v.string()),
                groupName: v.optional(v.string()),
            })
        ),
        isActive: v.boolean(),
        createdAt: v.string(),
        updatedAt: v.string(),
    }).index("by_isActive", ["isActive"]),

    // 마음든든 연체 관리 데이터 테이블
    maeumRetentionRecords: defineTable({
        memberNo: v.string(),
        uniqueNo: v.optional(v.string()),
        customerName: v.string(),
        birth: v.string(),
        phone: v.string(),
        productName: v.string(),
        paymentStatus: v.string(),
        joinStatus: v.string(),
        joinDate: v.string(),
        transferDate: v.optional(v.string()),
        paymentMethod: v.string(),
        cancelStatus: v.optional(v.string()),
        cancelDate: v.optional(v.string()),
        approvalStatus: v.string(),
        b2bCompany: v.string(),
        idNo: v.string(),
        discountCount: v.number(),
        actualPaymentCount: v.number(),
        subCompany: v.optional(v.string()),
        transferorName: v.optional(v.string()),
        partnerId: v.optional(v.string()),
        partnerName: v.optional(v.string()),
        parentPartnerId: v.optional(v.string()),
        parentPartnerName: v.optional(v.string()),
        refundStatus: v.optional(v.string()),
        refundUpdatedAt: v.optional(v.string()),
        revivalStatus: v.optional(v.string()),
        revivalUpdatedAt: v.optional(v.string()),
        delinquencyResolveStatus: v.optional(v.string()),
        delinquencyResolveUpdatedAt: v.optional(v.string()),
        uploadedAt: v.string(),
    })
        .index("by_idNo", ["idNo"])
        .index("by_partnerId", ["partnerId"])
        .index("by_parentPartnerId", ["parentPartnerId"]),

    // 마음든든 파트너별 연체 ID_NO 매핑 테이블
    maeumPartnerRetentionMappings: defineTable({
        partnerId: v.string(),
        idNos: v.array(v.string()),
        updatedAt: v.string(),
    }).index("by_partnerId", ["partnerId"]),

    // 마음든든 연체 관리 메모/이력 테이블
    maeumRetentionMemos: defineTable({
        customerKey: v.string(),
        content: v.string(),
        createdBy: v.string(),
        createdAt: v.string(),
    }).index("by_customerKey", ["customerKey"]),

    // 마음든든(광고) 사은품 증정 이벤트 설정 테이블
    maeumGiftEventConfig: defineTable({
        landingKey: v.string(), // 'maeum-ad'
        isEnabled: v.boolean(),
        badgeText: v.optional(v.string()),
        title: v.string(),
        subtitle: v.optional(v.string()),
        startDate: v.optional(v.string()), // YYYY-MM-DD
        endDate: v.optional(v.string()), // YYYY-MM-DD
        commonNotice: v.optional(v.string()),
        slideIntervalMs: v.optional(v.number()), // 자동 슬라이드 속도 (ms, 기본 1500)
        updatedAt: v.string(),
    }).index("by_landingKey", ["landingKey"]),

    // 마음든든(광고) 사은품 목록 테이블
    maeumGifts: defineTable({
        landingKey: v.string(), // 기본 랜딩 키 ('maeum-ad' 등)
        landingKeys: v.optional(v.array(v.string())), // 연결된 랜딩 키 목록 (다중 연결 지원)
        name: v.string(), // 제품명
        thumbnailUrl: v.string(), // 섬네일 이미지 URL (외부 URL 또는 fallback)
        thumbnailStorageId: v.optional(v.id("_storage")), // 섬네일 업로드 파일 ID
        thumbnailImages: v.optional(
            v.array(
                v.object({
                    url: v.optional(v.string()),
                    storageId: v.optional(v.id("_storage")),
                })
            )
        ), // 다중 섬네일 이미지 목록 (좌우 슬라이드용)
        detailImageUrl: v.optional(v.string()), // 상세 이미지 URL
        detailImageStorageId: v.optional(v.id("_storage")), // 상세 이미지 업로드 파일 ID
        notice: v.optional(v.string()), // 사은품 유의사항
        startDate: v.optional(v.string()), // 개별 진행 시작일 (YYYY-MM-DD)
        endDate: v.optional(v.string()), // 개별 진행 종료일 (YYYY-MM-DD)
        isActive: v.boolean(), // 노출 여부
        order: v.number(), // 정렬 순서
        createdAt: v.string(),
        updatedAt: v.string(),
    })
        .index("by_landingKey", ["landingKey"])
        .index("by_order", ["order"]),

    // 문자(SMS/LMS) 발송 및 수신 내역 테이블
    sms_logs: defineTable({
        applicationId: v.optional(v.id("applications")),
        applicationNo: v.optional(v.string()),
        customerName: v.optional(v.string()),
        customerPhone: v.string(),
        smsType: v.string(), // "자유문자", "상품안내", "접수안내", "자동안내", "일괄발송", "고객답장", "휴대폰발신", "테스트"
        title: v.optional(v.string()),
        message: v.string(),
        status: v.string(), // "성공", "실패", "수신", "발송대기"
        errorMessage: v.optional(v.string()),
        senderName: v.optional(v.string()),
        direction: v.optional(v.union(v.literal("outbound"), v.literal("inbound"))),
        isRead: v.optional(v.boolean()),
        receiverNumber: v.optional(v.string()),
        createdAt: v.number(),
    })
        .index("by_applicationId_and_createdAt", ["applicationId", "createdAt"])
        .index("by_customerPhone_and_createdAt", ["customerPhone", "createdAt"])
        .index("by_direction_and_isRead", ["direction", "isRead"])
        .index("by_createdAt", ["createdAt"]),

    // 회사폰 브릿지 발송 대기열 테이블
    sms_outbox: defineTable({
        smsLogId: v.optional(v.id("sms_logs")),
        applicationId: v.optional(v.id("applications")),
        receiverPhone: v.string(),
        title: v.optional(v.string()),
        message: v.string(),
        status: v.union(
            v.literal("pending"),
            v.literal("processing"),
            v.literal("fallback_sending"),
            v.literal("sent"),
            v.literal("failed")
        ),
        errorMessage: v.optional(v.string()),
        createdAt: v.number(),
        updatedAt: v.number(),
    })
        .index("by_status_and_createdAt", ["status", "createdAt"])
        .index("by_smsLogId", ["smsLogId"])
        .index("by_createdAt", ["createdAt"]),

    // 전자계약 휴대폰 본인인증(OTP) 테이블
    phone_verifications: defineTable({
        phone: v.string(),
        name: v.string(),
        code: v.string(),
        attempts: v.number(),
        verified: v.boolean(),
        expiresAt: v.number(),
        createdAt: v.number(),
    }).index("by_phone_and_createdAt", ["phone", "createdAt"]),

    // 구글 시트 연동 변경/등록 알림 테이블 (총괄관리자 팝업 알림용)
    sheetSyncNotifications: defineTable({
        eventType: v.string(), // 'sheet_updated' | 'sheet_cancelled' | 'sheet_pre_sep_cancelled' | 'sheet_registered' | 'sheet_created'
        sheetName: v.string(),
        sheetRowIndex: v.optional(v.number()),
        applicationNo: v.optional(v.string()),
        applicationId: v.optional(v.id("applications")),
        customerName: v.string(),
        customerPhone: v.optional(v.string()),
        summary: v.string(),
        changes: v.array(
            v.object({
                field: v.string(),
                label: v.string(),
                before: v.string(),
                after: v.string(),
            })
        ),
        isRead: v.boolean(),
        readBy: v.optional(v.string()),
        readAt: v.optional(v.string()),
        createdAt: v.string(),
    })
        .index("by_isRead", ["isRead"])
        .index("by_createdAt", ["createdAt"])
        .index("by_applicationNo", ["applicationNo"]),

    // 마음든든 5 AI 챗봇 승인 상품 버전 테이블
    maeumChatProductVersions: defineTable({
        product: v.string(),
        version: v.string(),
        monthly: v.number(),
        months: v.number(),
        benefitStart: v.number(),
        benefitEnd: v.number(),
        total: v.number(),
        sourceVersion: v.string(),
        approvalStatus: v.string(),
        approvedBy: v.optional(v.string()),
        validFrom: v.string(),
        isActive: v.boolean(),
        updatedAt: v.string(),
    }).index("by_product", ["product"]),

    // 마음든든 5 AI 챗봇 지식베이스 테이블
    maeumChatKnowledge: defineTable({
        product: v.string(),
        logicalId: v.string(),
        version: v.number(),
        category: v.string(),
        title: v.string(),
        keywords: v.string(),
        answer: v.string(),
        source: v.string(),
        priority: v.number(),
        status: v.string(),
        active: v.boolean(),
        fromSlack: v.optional(v.boolean()),
        authoredBy: v.optional(v.string()),
        approvedBy: v.optional(v.string()),
        approvedAt: v.optional(v.string()),
        effectiveFrom: v.optional(v.string()),
        effectiveUntil: v.optional(v.string()),
        createdAt: v.string(),
        updatedAt: v.string(),
    })
        .index("by_product", ["product"])
        .index("by_product_logicalId", ["product", "logicalId"])
        .index("by_product_status", ["product", "status"]),

    // 마음든든 5 슬랙/외부 상담 전사 검수함
    maeumChatReviews: defineTable({
        product: v.string(),
        sourceType: v.string(),
        dedupeId: v.string(),
        sourceLabel: v.string(),
        maskedQuestion: v.string(),
        maskedAnswer: v.string(),
        category: v.string(),
        keywords: v.string(),
        priority: v.number(),
        state: v.string(),
        reviewerId: v.optional(v.string()),
        reasonCode: v.optional(v.string()),
        reviewedAt: v.optional(v.string()),
        knowledgeLogicalId: v.optional(v.string()),
        askCount: v.optional(v.number()),
        lastAskedAt: v.optional(v.string()),
        responseMode: v.optional(v.string()),
        createdAt: v.string(),
    })
        .index("by_product_state", ["product", "state"])
        .index("by_source_dedupe", ["sourceType", "dedupeId"]),

    // 마음든든 5 익명 답변 만족도 피드백 (원문/PII 저장 금지)
    maeumChatFeedback: defineTable({
        product: v.string(),
        eventKey: v.string(),
        dayKST: v.string(),
        intent: v.string(),
        mode: v.string(),
        campaignCode: v.optional(v.string()),
        rating: v.number(),
        reasonTag: v.optional(v.string()),
        knowledgeId: v.optional(v.string()),
        knowledgeVersion: v.optional(v.number()),
        createdAt: v.string(),
    })
        .index("by_eventKey", ["eventKey"])
        .index("by_product_day", ["product", "dayKST"]),

    // 마음든든 5 명시적 가입 의향/상담 전환 신호 (원문/PII 저장 금지)
    maeumChatSignals: defineTable({
        product: v.string(),
        eventKey: v.string(),
        dayKST: v.string(),
        stage: v.string(),
        person: v.optional(v.string()),
        callWindow: v.optional(v.string()),
        exampleRound: v.optional(v.number()),
        convertedToLead: v.boolean(),
        applicationNo: v.optional(v.string()),
        campaignCode: v.optional(v.string()),
        createdAt: v.string(),
    })
        .index("by_eventKey", ["eventKey"])
        .index("by_product_day", ["product", "dayKST"]),

    // 마음든든 5 AI 설정 (비밀키 저장 금지)
    maeumChatSettings: defineTable({
        product: v.string(),
        aiEnabled: v.boolean(),
        model: v.string(),
        budget: v.number(),
        alertThreshold: v.number(),
        hardLimit: v.boolean(),
        lastTestedAt: v.optional(v.string()),
        lastTestStatus: v.optional(v.string()),
        updatedAt: v.string(),
        updatedBy: v.optional(v.string()),
    }).index("by_product", ["product"]),

    // 마음든든 5 AI 토큰 사용량 일별 집계 (원문 제외)
    maeumChatUsageDaily: defineTable({
        product: v.string(),
        dayKST: v.string(),
        monthKST: v.string(),
        feature: v.string(),
        model: v.string(),
        responseMode: v.string(),
        inputTokens: v.number(),
        outputTokens: v.number(),
        requestCount: v.number(),
        failureCode: v.optional(v.string()),
        updatedAt: v.string(),
    })
        .index("by_product_month", ["product", "monthKST"])
        .index("by_product_day", ["product", "dayKST"]),

    // 마음든든 5 지식/설정 감사 로그
    maeumChatAudit: defineTable({
        product: v.string(),
        adminId: v.string(),
        operation: v.string(),
        entityId: v.string(),
        oldVersion: v.optional(v.number()),
        newVersion: v.optional(v.number()),
        reasonCode: v.optional(v.string()),
        createdAt: v.string(),
    }).index("by_product", ["product"]),
});

