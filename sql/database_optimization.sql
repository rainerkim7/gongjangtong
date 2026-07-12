-- =========================================================================
-- [한글 주석] 공장통 데이터베이스 RLS 보안 결함 조치 및 성능 향상 인덱스 생성 마이그레이션
-- 실행 대상: Supabase 'gongjangtong2' 원격 데이터베이스
-- 작성 일자: 2026-06-07
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. [보안 조치] RLS 정책 수정 및 보완
-- -------------------------------------------------------------------------

-- [한글 주석] site_settings 테이블의 UPDATE 권한을 실제 관리자(ADMIN) 유저로 제한
DROP POLICY IF EXISTS "Enable update for admins" ON public.site_settings;
CREATE POLICY "Enable update for admins" ON public.site_settings
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.users 
            WHERE users.id = auth.uid() AND users.user_role = 'ADMIN'
        )
    );

-- [한글 주석] wallets 테이블의 일반 사용자 직접 UPDATE RLS 정책 삭제
-- 포인트 가감은 오직 시스템 RPC(예: open_chat_v2) 또는 내부 DB trigger를 통해서만 이루어집니다.
DROP POLICY IF EXISTS "Enable update for users" ON public.wallets;

-- [한글 주석] property_inquiries 테이블의 비인증 스팸성 INSERT 허용 정책 차단
-- 이제 로그인한 인증 회원만 본인의 user_id 계정으로 문의 등록 가능 (inquiry_insert 정책을 통해 안전하게 통제)
DROP POLICY IF EXISTS "누구나 문의 등록 가능" ON public.property_inquiries;


-- -------------------------------------------------------------------------
-- 2. [성능 조치] 검색 성능 향상 및 조인 최적화 인덱스 생성
-- -------------------------------------------------------------------------

-- [한글 주석] 매물찾기 페이지의 지역/매물유형/거래유형 및 최신등록순 복합 쿼리 가속화
CREATE INDEX IF NOT EXISTS idx_properties_search_filter 
    ON public.properties (region, property_type, transaction_type, created_at DESC);

-- [한글 주석] 중개사별 매물 정보 목록 조회 조인 가속화
CREATE INDEX IF NOT EXISTS idx_properties_agent_id 
    ON public.properties (agent_id);

-- [한글 주석] 중개사 찾기 페이지(user_role = 'REALTOR') 조회 가속화
CREATE INDEX IF NOT EXISTS idx_users_user_role 
    ON public.users (user_role);

-- [한글 주석] 문의사항 목록 조회 및 조인 연산 속도 개선
CREATE INDEX IF NOT EXISTS idx_property_inquiries_property_id 
    ON public.property_inquiries (property_id);

CREATE INDEX IF NOT EXISTS idx_property_inquiries_user_id 
    ON public.property_inquiries (user_id);

-- [한글 주석] 관심매물 목록 조회 및 조인 연산 속도 개선
CREATE INDEX IF NOT EXISTS idx_property_likes_property_id 
    ON public.property_likes (property_id);

CREATE INDEX IF NOT EXISTS idx_property_likes_user_id 
    ON public.property_likes (user_id);

-- =========================================================================
-- 마이그레이션 스크립트 작성 완료.
-- =========================================================================
