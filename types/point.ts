/**
 * 포인트 및 지갑 관련 타입 정의
 */

// 포인트 변동 사유
export type PointTransactionType = 
    | "signup_bonus"   // 가입 축하금
    | "recharge"       // 결제 충전
    | "listing_fee"    // 매물 등록비 (기간 연장 포함)
    | "unlock_address" // 지번 열람
    | "unlock_contact" // 직거래 연락처 열람
    | "premium_report" // 등기부등본/규제 리포트 열람
    | "admin_adjust";  // 관리자 직권 조정

export interface PointTransaction {
    id: string;
    userId: string;
    amount: number;       // 양수(+)는 충전/지급, 음수(-)는 차감
    type: PointTransactionType;
    description: string;  // 예: "가입 축하 5000P 지급", "남동공단 500평 공장 지번 열람"
    relatedEntityId?: string; // 관련된 매물 ID 등
    createdAt: string;
}

export interface PointWallet {
    userId: string;
    balance: number;      // 현재 보유 포인트
    updatedAt: string;
}
