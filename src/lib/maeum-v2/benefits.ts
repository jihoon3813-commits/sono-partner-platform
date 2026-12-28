export interface MaeumHybridCategory {
    key: string;
    label: string;
    title: string;
    subtitle: string;
    desc: string;
    img: string;
    features: string[];
    guide: {
        available: string;
        conditions: string;
        fees: string;
        method: string;
    };
    notes?: string;
    officialSlug: string;
}

export interface MaeumHybridItem {
    status?: string;
    name: string;
    desc: string;
    price: string;
    period: string;
    tags: string[];
    img?: string;
    link?: string;
}

export const MAEUM_SONO_LOGO_URL =
    "https://res.cloudinary.com/lyjyvy54/image/upload/v1793254036/%EC%86%8C%EB%85%B8%EC%95%84%EC%9E%84%EB%A0%88%EB%94%94_BI_3_ly3rxa.png";

export const MAEUM_RESORT_RESERVE_STEPS = [
    {
        step: "STEP 1",
        title: "소노아임레디 홈페이지 '개인정보 제공 동의하기' 후 '소노호텔앤리조트 가기'",
        img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913594/reserve_step_01_x5sksh.jpg",
    },
    {
        step: "STEP 2",
        title: "소노호텔앤리조트 My SONO → MENU → 회원권 연동",
        img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913596/reserve_step_02_wk7wd2.jpg",
    },
    {
        step: "STEP 3",
        title: "라이프웨이 회원권 연동 클릭 후 연동 완료",
        img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913596/reserve_step_03_gjehmo.jpg",
    },
    {
        step: "STEP 4",
        title: "비수기 주중 잔여 객실 예약 및 결제",
        sub: "※ 레디캐시 결제 희망 시 선결제 후 리조트 현장에서 결제수단 변경",
        img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785981110/reserve_step_04_eycfpo.jpg",
    },
];

export const MAEUM_MEMBERSHIP_PARTNERS = [
    {
        badge: "워터파크",
        partner: "비발디파크 오션월드",
        title: "오션월드 & 워터파크 우대",
        highlight: "최대 30~35% 우대 할인",
        summary: "오션월드·오션어드벤처 최대 30%, 오션플레이 최대 35% 할인 혜택이 제공돼요.",
        meta: "본인 포함 2인 · 연 10회",
        note: "현장 모바일 멤버십 카드·신분증 제시 필수, 타 할인 중복 불가",
        img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913537/benefit_list_bg02_wa1jzf.jpg",
    },
    {
        badge: "스키 / 보드",
        partner: "비발디파크 스키",
        title: "비발디파크 스키 할인",
        highlight: "리프트·렌탈 최대 30% 할인",
        summary: "동계 시즌 운영 기간 동안 리프트와 장비 렌탈을 우대 가격으로 이용할 수 있어요.",
        meta: "본인 포함 2인 · 연 10회",
        note: "현장 매표소에서 모바일 멤버십 카드·신분증 제시 필수",
        img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913147/benefit_list_bg03_bmckql.jpg",
    },
    {
        badge: "레저 / 부대시설",
        partner: "소노호텔앤리조트",
        title: "골프 그린피 & 사우나 우대",
        highlight: "그린피·사우나 10% 우대",
        summary: "비발디파크 WEST·델피노 CC 주중 그린피 10%와 사우나 10% 우대(소노캄 제주 35%, 소노휴 양평 제외).",
        meta: "골프 본인 / 사우나 본인 포함 2인 · 각 연 10회",
        note: "지점별 운영 기준과 시즌에 따라 변동될 수 있어요",
        img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1785913145/benefit_list_bg04_veb7an.jpg",
    },
    {
        badge: "헬스케어",
        partner: "쥬비스 다이어트",
        title: "쥬비스 다이어트",
        highlight: "프로그램 등록 시 10% 추가 관리",
        summary: "전용 상담 페이지를 통해 등록하면 1:1 맞춤 관리 프로그램 10% 추가 관리를 제공해요.",
        meta: "가격 할인과 다른 추가 관리 혜택",
        note: "타 이벤트·제휴 혜택과 중복 불가, 이용 전 제휴 유지 여부 확인 필요",
        img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1793256078/fileView_xua4sd.png",
    },
    {
        badge: "나들이 / 여가",
        partner: "삼양라운드힐",
        title: "삼양라운드힐 입장권 할인",
        highlight: "입장권 정상가 기준 2,000원 할인",
        summary: "대관령 초지목장 입장권을 본인 및 동반 3인까지 정상가 기준 2,000원 할인받아요.",
        meta: "본인 포함 최대 4인 · 정상 유지 중 상시",
        note: "매표소에서 모바일 멤버십 카드와 신분증 제시 필수",
        img: "https://res.cloudinary.com/lyjyvy54/image/upload/v1793256080/fileView_bfmhkn.jpg",
    },
];

export const MAEUM_HYBRID_CATEGORIES: MaeumHybridCategory[] = [
    {
        key: "여행",
        label: "여행",
        title: "여유롭고 편안한 세계 여행",
        subtitle: "국내외 패키지부터 맞춤 투어·숙박·렌터카 전환",
        desc: "해외·국내 패키지 여행, 회원 전용 숙박, 제주 렌터카 등 원하는 여정으로 전환해 이용할 수 있어요.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product01.jpg",
        features: [
            "글로벌 여행 브랜드 연계 패키지",
            "회원 전용 국내외 숙박 우대",
            "상품 금액 한도 내 전환·차액 납부",
        ],
        guide: {
            available: "마음든든 5 (약관 제9조 · 84회차 이후 전환 가능)",
            conditions: "출발 최소 2개월 전 사전 신청 권장",
            fees: "성수기 할증료·유류세 및 상품 금액 초과분 별도",
            method: "소노아임레디 컨택센터 1588-8511 접수",
        },
        notes: "항공 스케줄 및 현지 사정에 따라 이용 가능 상품과 추가 요금이 변동될 수 있습니다.",
        officialSlug: "travel",
    },
    {
        key: "크루즈",
        label: "크루즈",
        title: "프리미엄 크루즈 여행",
        subtitle: "지중해·아시아·한중일 대형 크루즈 여정",
        desc: "기억에 남을 선상 여행과 다양한 기항지 관광이 결합된 크루즈 패키지로 전환할 수 있어요.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product09.jpg",
        features: [
            "대형 크루즈 전용 객실 패키지",
            "전문 한국인 인솔자·가이드 동행",
            "선상 식사·공연·부대시설 포함 구성",
        ],
        guide: {
            available: "마음든든 5 (약관 제9조 · 84회차 이후 전환 가능)",
            conditions: "출발 최소 3개월 전 신청 및 여권 보유 필수",
            fees: "선실 등급 차액·기항지 비용·유류세 등 별도",
            method: "소노아임레디 컨택센터 1588-8511 접수",
        },
        notes: "선실 등급 및 항공 노선에 따라 추가 비용이 발생할 수 있습니다.",
        officialSlug: "cruise",
    },
    {
        key: "골프",
        label: "골프",
        title: "VIP 골프 라운딩 투어",
        subtitle: "국내외 명문 골프장 특별 라운딩 연계",
        desc: "제휴 골프 클럽 라운딩과 리조트 숙박을 함께 묶은 맞춤형 골프 투어로 전환할 수 있어요.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product02.jpg",
        features: [
            "해외·국내 제휴 골프 투어 패키지",
            "리조트 숙박 연계 맞춤형 일정",
            "동반자 우대 및 예약 지원",
        ],
        guide: {
            available: "마음든든 5 (약관 제9조 · 84회차 이후 전환 가능)",
            conditions: "예약 최소 1개월 전 사전 신청 권장",
            fees: "캐디피·항공·개인 경비 등 항목별 별도",
            method: "소노아임레디 컨택센터 1588-8511 접수",
        },
        notes: "시즌별 골프장 예약 상황에 따라 일정과 상품이 변경될 수 있습니다.",
        officialSlug: "golf",
    },
    {
        key: "교육/어학연수",
        label: "교육 / 어학연수",
        title: "어학연수 & 교육",
        subtitle: "자녀·손자녀를 위한 교육 패키지·해외 캠프",
        desc: "국내 교육 패키지부터 해외 방학 영어캠프·어학연수까지 가족에게 필요한 교육 서비스로 전환해요.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product04.jpg",
        features: [
            "대교 눈높이 등 국내 학습 패키지",
            "해외 방학 영어캠프·연수 연계",
            "상담을 통한 과정별 맞춤 매칭",
        ],
        guide: {
            available: "마음든든 5 (약관 제9조 · 84회차 이후 전환 가능)",
            conditions: "해외 연수는 개시 최소 4개월 전 신청 권장",
            fees: "개인 용돈·현지 교통비·상품 초과분 별도",
            method: "소노아임레디 컨택센터 1588-8511 접수",
        },
        notes: "국가별 비자 발급 기간과 모집 일정이 상이하므로 사전 확인이 필요합니다.",
        officialSlug: "edu",
    },
    {
        key: "웨딩",
        label: "웨딩",
        title: "로맨틱 웨딩 컨설팅",
        subtitle: "스드메·예복·주얼리·혼수 가전까지 한 번에",
        desc: "프리미엄 스튜디오·드레스·메이크업과 예복·주얼리 등 결혼 준비에 필요한 패키지로 전환해요.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product06.jpg",
        features: [
            "스드메·예복·스냅촬영 패키지",
            "제휴 주얼리·혼수 가전·침구 연계",
            "전문 웨딩 플래너 1:1 상담",
        ],
        guide: {
            available: "마음든든 5 (약관 제9조 · 84회차 이후 전환 가능)",
            conditions: "예식 예정일 최소 6개월 전 신청 권장",
            fees: "일부 드레스 피팅비·추가 옵션 별도",
            method: "소노아임레디 컨택센터 1588-8511 접수",
        },
        notes: "성수기(봄·가을)에는 일정 확보를 위해 여유 있게 신청해 주세요.",
        officialSlug: "wedding",
    },
    {
        key: "쇼핑",
        label: "쇼핑",
        title: "명품 라이프 & 쇼핑",
        subtitle: "명품 케어부터 라이프스타일 쇼핑 연계",
        desc: "명품 매입·수선 케어 등 다양한 라이프스타일 제휴 서비스를 필요에 맞춰 전환해 이용할 수 있어요.",
        img: "https://github.com/jihoon3813-commits/img_sono/blob/main/photo_best02_product10.jpg?raw=true",
        features: [
            "정품 기반 명품 매입·수선 서비스",
            "제휴 라이프스타일 쇼핑 연계",
            "전환·레디캐시 활용 가능 상품 안내",
        ],
        guide: {
            available: "마음든든 5 (약관 제9조 · 84회차 이후 전환 가능)",
            conditions: "신청 전 대상 상품과 전환 가능 여부 확인",
            fees: "품목·옵션별 추가 비용 발생 가능",
            method: "소노아임레디 컨택센터 1588-8511 접수",
        },
        notes: "제휴사 사정에 따라 구성 품목이 변경될 수 있으며, 전환 완료 후 취소는 규정에 따릅니다.",
        officialSlug: "shopping",
    },
    {
        key: "리빙",
        label: "리빙",
        title: "스마트 홈 리빙 컨시어지",
        subtitle: "현대리바트 가구 및 프리미엄 이사 서비스",
        desc: "거실·주방·침실·키즈 가구 패키지부터 프리미엄 이사 컨시어지까지 주거 생활에 맞춰 활용해요.",
        img: "https://raw.githubusercontent.com/jihoon3813-commits/img_sono/main/photo_best02_product07.jpg",
        features: [
            "현대리바트 가구 패키지 연계",
            "통인익스프레스 이사 컨시어지",
            "레디캐시 전용 상품 등 다양하게 구성",
        ],
        guide: {
            available: "마음든든 5 (약관 제9조 · 84회차 이후 전환 가능)",
            conditions: "설치·이사 예정 3주 전 사전 접수 권장",
            fees: "도서산간·사다리차 등 현장 장비 비용 별도",
            method: "소노아임레디 컨택센터 1588-8511 접수",
        },
        notes: "일부 리빙 상품은 레디캐시 전용으로 운영되므로 신청 시 상품별 이용 조건을 확인해 주세요.",
        officialSlug: "living",
    },
    {
        key: "쉼케어",
        label: "장지 / 쉼케어",
        title: "장지 시설 서비스",
        subtitle: "봉안당·수목장·봉안묘 등 검증된 추모시설",
        desc: "전국 우수 봉안당·봉안묘·수목장 등 합법적 허가와 관리가 이뤄지는 추모 시설로 전환할 수 있어요.",
        img: "https://github.com/jihoon3813-commits/img_sono/blob/main/photo_best02_product08.jpg?raw=true",
        features: [
            "전국 우수 봉안당·수목장 제휴 우대",
            "합법적 허가·체계적 관리 시설 엄선",
            "전문 장지 컨설팅·답사 지원",
        ],
        guide: {
            available: "마음든든 5 (약관 제9조 · 84회차 이후 전환 가능)",
            conditions: "상중 이용 불가, 사전 신청 필수",
            fees: "안치단 위치·석조 가공 비용 등 별도",
            method: "소노아임레디 컨택센터 1588-8511 접수",
        },
        notes: "전환 후 계약 처리 기준과 잔여 부금·차액 정산은 신청 시 약관 기준으로 안내받으실 수 있습니다.",
        officialSlug: "funeral",
    },
];
