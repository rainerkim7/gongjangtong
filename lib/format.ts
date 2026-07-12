/**
 * 부동산 관련 포맷팅 유틸리티
 */

// 1. 가격 포맷팅 (억/만원)
export const formatPrice = (priceInEok?: number) => {
    if (!priceInEok && priceInEok !== 0) return "가격 협의";
    if (priceInEok === 0) return "가격 협의";
    
    // 1억 이상일 경우
    if (priceInEok >= 1) {
        return `${parseFloat(priceInEok.toFixed(2))}억`;
    }
    // 1억 미만(예: 0.5억)일 경우 만원 단위로 환산하여 표시
    return `${Math.round(priceInEok * 10000).toLocaleString()}만원`;
};

// 2. 면적 포맷팅 (m2 -> 평)
export const formatArea = (m2?: number | string) => {
    if (!m2) return "–";
    const num = typeof m2 === "string" ? parseFloat(m2) : m2;
    if (isNaN(num)) return "–";
    const pyeong = Math.round(num / 3.3058);
    return `${pyeong}평`;
};

// 3. 면적 상세 포맷팅 (m2 + 평 함께 표시)
export const formatAreaFull = (m2?: number | string) => {
    if (!m2) return "–";
    const num = typeof m2 === "string" ? parseFloat(m2) : m2;
    if (isNaN(num)) return "–";
    const pyeong = Math.round(num / 3.3058);
    return `${num.toLocaleString()}㎡ (${pyeong}평)`;
};

export const formatKoreanAmount = (manwonStrOrNum: string | number | undefined | null): string => {
    if (manwonStrOrNum === undefined || manwonStrOrNum === null) return "";
    const rawVal = String(manwonStrOrNum).replace(/[^0-9]/g, "");
    const num = parseInt(rawVal, 10);
    if (isNaN(num) || num <= 0) return "";

    const billion = Math.floor(num / 10000);
    const remainder = num % 10000;

    let parts = [];
    if (billion > 0) {
        parts.push(`${billion}억`);
    }

    if (remainder > 0) {
        parts.push(`${remainder.toLocaleString()}만원`);
    } else if (billion > 0) {
        parts[0] = parts[0] + "원";
    }

    // 억 단위와 만원 단위 사이에 공백을 한 칸 주어 가독성을 높입니다.
    return parts.join(" ");
};
