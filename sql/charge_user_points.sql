-- =========================================================================
-- [한글 주석] wallets 테이블 RLS 정책 우회를 위한 안전한 포인트 테스트 충전용 RPC 함수
-- 작성 일자: 2026-06-13
-- 설명: 
--   일반 사용자 권한(authenticated)에서는 wallets 테이블 직접 업데이트가 거부되므로,
--   보안 수준이 정의된(SECURITY DEFINER) 데이터베이스 RPC 함수를 통해 안전하게 포인트를 가산합니다.
--   이 함수는 충전 내역 적재 및 지갑 잔액 갱신을 단일 트랜잭션으로 원자적으로 보장합니다.
-- =========================================================================

CREATE OR REPLACE FUNCTION public.charge_user_points(
    p_user_id UUID,
    p_amount INTEGER,
    p_type VARCHAR,
    p_description VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER -- [보안 조치] RLS 정책을 우회하여 Supabase 시스템 관리자 권한으로 실행됨
AS $$
BEGIN
    -- 1. 지갑 잔액 가산 (지갑 레코드가 없을 경우를 대비해 INSERT fallback을 포함)
    UPDATE public.wallets
    SET balance = balance + p_amount
    WHERE user_id = p_user_id;

    IF NOT FOUND THEN
        INSERT INTO public.wallets (user_id, balance)
        VALUES (p_user_id, p_amount);
    END IF;

    -- 2. 거래 내역 삽입 (포인트 충전 기록)
    INSERT INTO public.point_transactions (
        user_id,
        amount,
        type,
        description
    ) VALUES (
        p_user_id,
        p_amount,
        p_type,
        p_description
    );

    RETURN TRUE;
END;
$$;
