/**
 * 산업용 부동산 관련 타입 정의
 */

// 매물 유형 — DB에 저장되는 실제 값 기준으로 정의
// [한글 주석] 신규 등록 폼 기준 DB 실제 값: factory_warehouse, knowledge_industry_center, factory_site, land, building
// 하위 호환을 위해 이전 값(factory, site, apt_factory)도 함께 유니언으로 유지합니다.
export type PropertyType =
  | "factory_warehouse"
  | "knowledge_industry_center"
  | "factory_site"
  | "land"
  | "building"
  | "factory"      // 구버전 호환
  | "site"         // 구버전 호환
  | "apt_factory"  // 구버전 호환
  | "";

// 거래 유형
export type DealType = "매매" | "임대";

// 매물 상태
export type PropertyStatus = "pending" | "active" | "expired" | "sold" | "rejected";

// 매물 상세 정보 인터페이스
export interface PropertyDetail {
    id?: number;
    registrationNumber?: string;
    type: PropertyType;
    dealType: DealType;
    title: string;
    region: string;
    district: string;
    address?: string; // 전체 주소
    detailAddress: string;
    industrialParkName?: string;
    area: number; // m2
    buildArea?: number; // m2
    price: number; // 만원
    deposit?: number; // 보증금 (임대용)
    monthlyRent?: number; // 월세 (임대용)
    priceNegotiable: boolean;

    // 상세 특성
    landUse?: string;
    zoning?: string;
    roadAccess?: string;
    completionYear?: number;
    completionMonth?: number;
    structure?: string;
    ceilingHeight?: string;
    powerCapacity?: string;
    hasCrane?: "있음" | "없음" | "설치 가능";
    hasHoist?: "있음" | "없음" | "설치 가능";

    description: string;
    images: string[];
    imageFiles?: File[];

    // 상세 추가 정보 (지식산업센터, 토지, 건물 등 스펙 보완)
    totalFloorArea?: number;       // 연면적 (m2)
    supplyArea?: number;           // 공급면적 (m2, 지산용)
    privateArea?: number;          // 전용면적 (m2, 지산용)
    floorPosition?: string;        // 층위치 (지산용)
    priceUnit?: string;            // 가격 단위 (억 등)
    depositUnit?: string;          // 보증금 단위 (천만원 등)
    jimok?: string;                // 지목
    useZone?: string;              // 용도지역
    buildingStructure?: string;    // 건물 구조
    floors?: string;               // 건물 전체 층수
    elevatorCount?: string;        // 엘리베이터 수
    moveInDate?: string;           // 입주 가능일
    maintenanceFee?: string;       // 관리비 상세 텍스트
    propertyStatus?: string;       // 매물 상태 구분
    
    // [한글 주석] DB 스키마에 정의된 매물 특성 필드 보완
    direction?: string;            // 방향 (주 출입구 기준)
    electricityCapacity?: string;  // 전기 용량
    officeCount?: string;          // 사무실 수
    parkingCount?: string;         // 주차대수
    hoist?: string;                // 호이스트 현황
    approvalDate?: string;         // 사용 승인일

    // 담당자 정보
    contactName: string;
    phoneNumber: string;
    email?: string;
    isRealtor: boolean;
    isAgreed?: boolean;

    // 관리자 및 시스템 전용 필드
    status?: PropertyStatus; // 매물 상태
    createdAt?: string;      // 등록일
    expiresAt?: string;      // 만료일 (게시 기간 제한용)
    userId?: string;         // 등록한 사용자 ID
    durationMonths?: number; // 게시 기간 설정 (1, 3, 6 등)
    isFeatured?: boolean;    // 메인 페이지 추천매물 노출 여부
    featuredDurationDays?: number; // 추천매물 노출 기간 (7, 14, 21, 28)
    youtubeUrl?: string;     // 유튜브 동영상 링크 URL
}

// 매물 등록 스텝 상태
export interface RegistrationState {
    step: number;
    data: Partial<PropertyDetail>;
}
