import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
import {
    createApplication,
    getAllApplications,
    getApplicationsByPartnerId,
    getPartnerById,
    getPartnerByLoginId,
    getPartnerByCustomUrl
} from '@/lib/db';

// 고객 신청 생성
export async function POST(request: Request) {
    try {
        const body = await request.json();

        const {
            partnerId: rawPartnerId, // This might be the system ID or customUrl
            partnerName,
            productType,
            planType,
            name,
            birthdate,
            gender,
            phone,
            email,
            zipcode,
            address,
            addressDetail,
            preferredTime,
            inquiry,
            products,
            accessPath,
            selectedGift,
            selectedGiftId,
            landingKey,
            landingUrl,
            idempotencyKey,
        } = body;

        const partnerId = (rawPartnerId || "").trim() || "ADMIN";

        // 필수 필드 검증
        if (!productType || !name || !phone) {
            console.error('[API] Missing required fields:', { partnerId, productType, name, phone });
            return NextResponse.json(
                { success: false, message: '필수 정보가 누락되었습니다.' },
                { status: 400 }
            );
        }

        // 파트너 확인 (ID 또는 커스텀 URL로 검색)
        console.log('[API] Resolving partner for ID/Url:', partnerId);
        let partner = await getPartnerById(partnerId);
        if (!partner) {
            // partnerId라는 이름으로 넘어왔지만 사실상 customUrl(예: lifenjoy) 또는 loginId인 경우 대비
            partner = await getPartnerByLoginId(partnerId);
            if (!partner) {
                partner = await getPartnerByCustomUrl(partnerId);
            }
        }

        // 데모 계정 및 본사 직접 신청 예외 처리 (DB에 없을 경우)
        if (!partner && (partnerId === 'demo' || partnerId.startsWith('P-DEMO'))) {
            console.log('[API] Using demo partner fallback for:', partnerId);
            partner = {
                partnerId: partnerId.startsWith('P-DEMO') ? partnerId : 'P-DEMO-001',
                companyName: partnerName || '데모 파트너',
                status: 'active',
                customUrl: 'demo'
            } as any;
        } else if (!partner && (partnerId === 'ADMIN' || partnerId.startsWith('P-TEMP-'))) {
            console.log('[API] Using direct/temp partner fallback for:', partnerId);
            partner = {
                partnerId,
                companyName: partnerName || '본사 직접 신청',
                status: 'active',
                customUrl: ''
            } as any;
        }

        if (!partner || partner.status !== 'active') {
            console.error('[API] Partner not found or inactive for ID:', partnerId);
            return NextResponse.json(
                { success: false, message: '유효하지 않은 파트너입니다.' },
                { status: 400 }
            );
        }

        // DB 저장을 위한 실제 파트너 ID 사용
        // 사용자 요청에 따라 P-번호 대신 사람이 읽을 수 있는 ID(loginId 또는 customUrl)를 우선 사용합니다.
        const readablePartnerId = partner.loginId || partner.customUrl || partner.partnerId;
        const dbPartnerId = partner.partnerId;
        console.log('[API] Resolved Readable Partner ID:', readablePartnerId);

        // 신청 데이터 생성
        const appData = {
            partnerId: readablePartnerId,
            partnerName: partnerName || partner.companyName || '-',
            productType,
            planType: planType || '-',
            products: products || '',
            customerName: name,
            customerBirth: birthdate || '',
            customerGender: gender || '-',
            customerPhone: phone,
            customerEmail: email || '',
            customerAddress: `${address || ''} ${addressDetail || ''}`.trim(),
            customerZipcode: zipcode || '',
            partnerMemberId: partnerId !== readablePartnerId ? partnerId : '',
            preferredContactTime: preferredTime || '',
            inquiry,
            accessPath,
            landingKey: landingKey || '',
            landingUrl: landingUrl || '',
            selectedGift: selectedGift || '',
            selectedGiftId: selectedGiftId || '',
            ...(idempotencyKey ? { idempotencyKey: String(idempotencyKey).slice(0, 120) } : {}),
            status: '접수대기',
            assignedTo: '',
        };
        console.log('[API] Creating application in Convex...');

        const application = await createApplication(appData as any);

        // 소노아임레디(THEHAPPYONE) 접수는 총괄 관리자가 대시보드에서 검토 후 수동 전송합니다.

        // TODO: SMS 발송, 이메일 발송

        return NextResponse.json({
            success: true,
            data: {
                applicationNo: application.applicationNo,
            },
            message: '신청이 완료되었습니다.',
        });
    } catch (error) {
        console.error('Application creation error:', error);

        // Convex 연결 에러인 경우
        if (error instanceof Error && error.message.includes('환경변수')) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: 500 }
            );
        }

        return NextResponse.json(
            { success: false, message: '신청 처리 중 오류가 발생했습니다.' },
            { status: 500 }
        );
    }
}

// 신청 목록 조회 (관리자용)
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const partnerId = searchParams.get('partnerId');

        let applications;

        if (partnerId) {
            applications = await getApplicationsByPartnerId(partnerId);
        } else {
            applications = await getAllApplications();
        }

        return NextResponse.json({
            success: true,
            data: applications,
        });
    } catch (error) {
        console.error('Applications fetch error:', error);
        return NextResponse.json(
            { success: false, message: '데이터 조회 중 오류가 발생했습니다.' },
            { status: 500 }
        );
    }
}
