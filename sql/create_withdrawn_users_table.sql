-- withdrawn_users 테이블 생성
CREATE TABLE IF NOT EXISTS public.withdrawn_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL, -- 원래 users.id
    email TEXT, -- 원래 email
    name TEXT, -- 원래 이름
    phone_number TEXT, -- 원래 전화번호
    user_role TEXT, -- 원래 역할
    withdrawn_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(), -- 탈퇴 일시
    created_at TIMESTAMP WITH TIME ZONE -- 원래 가입 일시
);

-- RLS 활성화
ALTER TABLE public.withdrawn_users ENABLE ROW LEVEL SECURITY;

-- 코멘트 추가
COMMENT ON TABLE public.withdrawn_users IS '탈퇴한 사용자의 식별 정보 백업 테이블 (관리자 전용)';
