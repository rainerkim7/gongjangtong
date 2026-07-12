-- =========================================================================
-- [한글 주석] wallets 테이블의 UPDATE RLS 정책 우회를 위한 안전한 포인트 차감용 RPC 함수
-- 작성 일자: 2026-06-13
-- 설명: 
--   일반 사용자 권한(authenticated)에서는 wallets 테이블 직접 업데이트가 거부되므로,
--   보안 수준이 정의된(SECURITY DEFINER) 데이터베이스 RPC 함수를 통해 안전하게 포인트를 차감합니다.
--   이 함수는 호출 시 지갑의 Row Lock을 획득하여 동시성 레이스 컨디션을 예방하고, 
--   잔액 차감 및 거래 내역 기입을 단일 데이터베이스 트랜잭션 내에서 원자적으로 처리합니다.
-- =========================================================================

CREATE OR REPLACE FUNCTION public.deduct_user_points(
    p_user_id UUID,
    p_amount INTEGER,
    p_type VARCHAR,
    p_description VARCHAR,
    p_related_entity_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER -- [보안 조치] RLS 정책을 우회하여 Supabase 시스템 관리자 권한으로 실행됨
AS $$
DECLARE
    v_balance INTEGER;
BEGIN
    -- 1. 지갑 잔액 조회 및 행 잠금(Row Lock) 획득
    SELECT balance INTO v_balance
    FROM public.wallets
    WHERE user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '지갑을 찾을 수 없습니다.';
    END IF;

    -- 2. 잔액 검증
    IF v_balance < p_amount THEN
        RAISE EXCEPTION '보유 포인트가 부족합니다. (현재 보유: %P, 필요 포인트: %P)', v_balance, p_amount;
    END IF;

    -- 3. 잔액 차감
    UPDATE public.wallets
    SET balance = balance - p_amount
    WHERE user_id = p_user_id;

    -- 4. 거래 내역 삽입
    INSERT INTO public.point_transactions (
        user_id,
        amount,
        type,
        description,
        related_entity_id
    ) VALUES (
        p_user_id,
        -p_amount,
        p_type,
        p_description,
        p_related_entity_id
    );

    RETURN TRUE;
END;
$$;
