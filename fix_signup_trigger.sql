-- =========================================================================
-- 회원가입 트리거 오류 복구 및 디버그용 SQL 스크립트
-- =========================================================================

-- 1. [트리거 정리] 기존 auth.users 테이블에 걸려 있는 모든 사용자 정의 트리거 자동 삭제
-- (기존에 다른 이름으로 생성되어 중복 실행되거나 충돌하는 트리거를 모두 청소합니다)
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (
        SELECT tgname 
        FROM pg_trigger 
        WHERE tgrelid = 'auth.users'::regclass 
          AND tgisinternal = false
    ) LOOP
        EXECUTE 'DROP TRIGGER IF EXISTS ' || quote_ident(r.tgname) || ' ON auth.users;';
    END LOOP;
END $$;

-- 2. [트리거 함수 재정의] profiles 및 wallets 테이블의 실제 컬럼에 맞춤화
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    -- [profiles] 테이블에 삽입 (존재하지 않는 email, property_limit 컬럼 제외)
    INSERT INTO public.profiles (id, name, phone, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
        COALESCE(NEW.raw_user_meta_data->>'phone', ''),
        COALESCE(NEW.raw_user_meta_data->>'role', 'user')
    );

    -- [wallets] 테이블에 삽입 (존재하지 않는 id, created_at 컬럼 제외)
    INSERT INTO public.wallets (user_id, balance, updated_at)
    VALUES (
        NEW.id,
        5000, -- 기본 지급 5000 포인트
        NOW()
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. [트리거 생성]
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();


-- =========================================================================
-- [디버깅 도구] 만약 트리거 실행 후에도 가입 오류가 발생한다면 아래 쿼리들을 실행해 주세요.
-- =========================================================================

-- 디버그 1. profiles 테이블의 실제 컬럼 구성 확인
-- SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_name = 'profiles';

-- 디버그 2. wallets 테이블의 실제 컬럼 구성 확인
-- SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_name = 'wallets';

-- 디버그 3. 트리거 로직 수동 시뮬레이션 (구체적인 에러 메시지 확인용)
-- DO $$
-- BEGIN
--     INSERT INTO public.profiles (id, name, phone, role)
--     VALUES ('00000000-0000-0000-0000-000000000000', '디버그테스트', '01012345678', 'user');
-- 
--     INSERT INTO public.wallets (user_id, balance, updated_at)
--     VALUES ('00000000-0000-0000-0000-000000000000', 5000, NOW());
-- END $$;
