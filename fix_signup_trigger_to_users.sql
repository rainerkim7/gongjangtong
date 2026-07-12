-- =========================================================================
-- 회원가입 트리거 수정: profiles 대신 users 테이블에 가입 정보 삽입
-- =========================================================================

-- 1. 기존 auth.users 테이블의 트리거 및 트리거 함수 정리
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    bonus_amount INTEGER;
    def_limit INTEGER;
BEGIN
    -- [site_settings] 테이블에서 신규 회원가입 관련 설정을 동적으로 불러옵니다.
    SELECT 
        (value->>'signup_bonus')::INTEGER,
        (value->>'default_property_limit')::INTEGER
    INTO bonus_amount, def_limit
    FROM public.site_settings
    WHERE key = 'point_policy';
    
    -- 설정값을 읽지 못했다면 폴백 기본값을 사용합니다.
    IF bonus_amount IS NULL THEN bonus_amount := 5000; END IF;
    IF def_limit IS NULL THEN def_limit := 10; END IF;

    -- [users] 테이블에 삽입 (profiles 대신 실제 서비스가 바라보는 users 테이블에 데이터 적재)
    INSERT INTO public.users (
        id, 
        email, 
        name, 
        user_role, 
        phone_number, 
        property_limit,
        default_listing_duration, -- 글로벌 상속 모델에 따라 NULL로 설정하여 정책 변경 시 실시간 동기화
        created_at, 
        updated_at
    )
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
        COALESCE(NEW.raw_user_meta_data->>'role', 'BUYER'), -- 기본 역할 설정 (기본값 BUYER)
        COALESCE(NEW.raw_user_meta_data->>'phone', ''),
        def_limit,
        NULL,
        NOW(),
        NOW()
    );

    -- [wallets] 테이블에 삽입 (지갑 생성 및 포인트 지급)
    INSERT INTO public.wallets (user_id, balance, updated_at)
    VALUES (
        NEW.id,
        bonus_amount,
        NOW()
    )
    ON CONFLICT (user_id) DO UPDATE 
    SET balance = public.wallets.balance + EXCLUDED.balance,
        updated_at = NOW();

    -- [point_transactions] 테이블에 가입 축하금 거래 내역 이력을 기록합니다.
    INSERT INTO public.point_transactions (user_id, amount, type, description, created_at)
    VALUES (
        NEW.id,
        bonus_amount,
        'signup_bonus',
        '회원가입 축하 포인트 지급',
        NOW()
    )
    ON CONFLICT DO NOTHING;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. 트리거 다시 생성
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- =========================================================================
-- 3. [동기화 마이그레이션] 기존에 이미 가입되었으나 public.users 테이블에 누락된 회원들 마이그레이션 삽입
-- =========================================================================
INSERT INTO public.users (id, email, name, user_role, created_at, updated_at)
SELECT 
    id, 
    email, 
    COALESCE(raw_user_meta_data->>'name', email), 
    'BUYER', 
    created_at, 
    updated_at
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- wallets 및 point_transactions 누락건도 보완
DO $$
DECLARE
    r RECORD;
    bonus_amount INTEGER;
BEGIN
    SELECT (value->>'signup_bonus')::INTEGER INTO bonus_amount
    FROM public.site_settings
    WHERE key = 'point_policy';
    
    IF bonus_amount IS NULL THEN
        bonus_amount := 5000;
    END IF;

    FOR r IN SELECT id FROM auth.users LOOP
        INSERT INTO public.wallets (user_id, balance, updated_at)
        VALUES (r.id, bonus_amount, NOW())
        ON CONFLICT (user_id) DO NOTHING;

        INSERT INTO public.point_transactions (user_id, amount, type, description, created_at)
        VALUES (r.id, bonus_amount, 'signup_bonus', '회원가입 축하 포인트 지급', NOW())
        ON CONFLICT DO NOTHING;
    END LOOP;
END $$;
