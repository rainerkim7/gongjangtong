-- [한글 주석] users 테이블에 매물 상세 정보카드에 표시될 등록자 소개(owner_introduction) 컬럼 추가
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS owner_introduction TEXT;
