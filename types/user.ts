/**
 * 사용자 및 권한 관련 타입 정의
 */

export type UserRole = "user" | "realtor" | "admin";

export interface UserProfile {
    id: string; // Supabase Auth UID
    email: string;
    name: string;
    phoneNumber?: string;
    role: UserRole;
    
    // 매물 등록 관련 제한 설정 (관리자 페이지에서 제어)
    propertyLimit: number;       // 최대 등록 가능 매물 수 (예: 50, 100, 무제한은 -1)
    registeredCount: number;     // 현재 등록된(활성화된) 매물 수
    
    // 기본 게시 기간 설정 (단위: 개월, 예: 1, 3, 6)
    defaultListingDuration: number;
    
    // 지갑 정보
    points: number;              // 현재 보유 포인트 (가입 시 5000)
    
    createdAt: string;
    updatedAt?: string;
}
