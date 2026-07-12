-- [한글 주석] public.users 테이블에 어드민 페이지에서 제어할 수 있는 매물 등록 한도 및 기본 게시 기한 컬럼을 추가합니다.
-- 이미 존재한다면 추가하지 않도록 IF NOT EXISTS 처리를 수행합니다.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS property_limit INT DEFAULT 10;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS default_listing_duration INT DEFAULT 1;
