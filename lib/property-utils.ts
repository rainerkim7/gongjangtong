/**
 * 매물 데이터 포맷팅 및 변환 공통 유틸리티
 * - Supabase properties 테이블의 레코드 구조를 UI 카드 바인딩 형태에 맞추어 보정 매핑합니다.
 * - 최신 데이터베이스 컬럼 사양(property_type, transaction_type, land_area, agent_id 등)을 완벽히 수용합니다.
 */


import { formatKoreanAmount } from "./format"

/**
 * 금융기관 금액 표기 방식 (만원 기준 포맷터)
 * - 원화 3자리 콤마 표기법에서 뒤의 만원(0000) 자리를 제거한 형태
 * - 예: 23,758,000,000원 -> 23,758,00만원 (수치 2375800)
 */
export function formatNumberWithFinanceManwon(val: string | number | undefined | null): string {
  if (val === undefined || val === null) return "";
  const valStr = String(val).replace(/[^0-9]/g, "");
  if (!valStr) return "";

  if (valStr.length <= 2) return valStr;

  const lastTwo = valStr.slice(-2);
  const rest = valStr.slice(0, -2);
  const formattedRest = Number(rest).toLocaleString();

  return `${formattedRest},${lastTwo}`;
}

export interface MappedProperty {
  id: string;
  propertyNumber: string;
  title: string;
  type: string;
  typeName: string;
  transactionType: string;
  transactionName: string;
  price: string;
  priceValue: number;
  address: string;
  region: string;
  district: string;
  area: string;
  areaValue: number;
  buildingArea: string;
  image: string;
  isNew: boolean;
  isPremium: boolean;
  views: number;
  likes: number;
  agentName: string;
  createdAt: string;
  description: string;
  propertyStatus: string;
}

export function mapPropertyData(item: any): MappedProperty {
  // 1. ㎡ 수치 단위를 평수 단위로 환산 (대지 면적)
  const landAreaPyung = item.land_area ? Math.round(item.land_area * 0.3025) : 0
  const areaStr = landAreaPyung > 0 ? `${landAreaPyung.toLocaleString()}평` : "-"

  // 2. 건물 면적 또는 연면적 평수 환산
  const bldAreaPyung = (item.building_area || item.total_floor_area)
    ? Math.round((item.building_area || item.total_floor_area) * 0.3025)
    : 0
  const buildingAreaStr = bldAreaPyung > 0 ? `${bldAreaPyung.toLocaleString()}평` : "-"

  // 3. 거래 유형 한글 포맷
  const transactionName = item.transaction_type === "sale" ? "매매" : "임대"

  // 4. 매물 유형 한글 포맷 매핑
  const typeLabels: Record<string, string> = {
    factory_warehouse: "공장 창고",
    knowledge_industry_center: "지식산업센터",
    factory_site: "공장 부지",
    land: "토지",
    building: "건물"
  }
  const typeName = typeLabels[item.property_type] || "기타"
  // 5. 거래 유형별 가격 표기 포맷팅 (만원 단위 통일 및 한글 환산 표기)
  let priceStr = ""
  if (item.transaction_type === "rent") {
    const depositStr = item.deposit ? `보증금 ${formatKoreanAmount(item.deposit)}` : ""
    const rentStr = item.price ? `월 ${formatKoreanAmount(item.price)}` : ""
    priceStr = depositStr && rentStr ? `${depositStr} / ${rentStr}` : (rentStr || depositStr || "문의")
  } else {
    priceStr = item.price ? formatKoreanAmount(item.price) : "문의"
  }

  // 6. 필터 및 정렬을 위한 가치 환산 (만원 단위를 원화 단위 수치로 환산하여 평당가 계산 보장)
  const priceValue = (item.price || 0) * 10000

  // 7. 담당 중개사 또는 등록자 이름 매핑 (마이페이지 사용자 계정 설정을 1순위로 연동하여 정보 정합성 보장)
  const agentName = item.users?.name || item.contact_name || item.users?.company_name || "등록자 정보 없음"

  // 8. 대표 이미지 매핑 (없을 시 기본 공장/창고 목업 이미지)
  const image = (item.images && item.images.length > 0)
    ? item.images[0]
    : "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=600&h=400&fit=crop"

  // 9. 신규 등록 배지 활성화 조건 판별 (최근 7일 이내 생성 시)
  const isNew = item.created_at
    ? (new Date().getTime() - new Date(item.created_at).getTime()) < 7 * 24 * 60 * 60 * 1000
    : false

  return {
    id: String(item.id),
    propertyNumber: item.property_number || "",
    title: item.title || "제목 없음",
    type: item.property_type,
    typeName,
    transactionType: item.transaction_type,
    transactionName,
    price: priceStr,
    priceValue,
    address: item.address || "",
    region: item.region || "",
    district: item.district || "",
    area: areaStr,
    areaValue: landAreaPyung,
    buildingArea: buildingAreaStr,
    image,
    isNew,
    isPremium: !!item.is_featured,
    views: item.views || 0,
    likes: item.likes || 0,
    agentName,
    createdAt: item.created_at || new Date().toISOString(),
    description: item.description || "",
    propertyStatus: item.property_status || "active"
  }
}
