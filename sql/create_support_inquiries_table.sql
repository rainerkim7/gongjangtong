-- [한글 주석] public.support_inquiries 테이블을 신규 생성하여 1:1 고객 문의와 신고 내역을 DB에 영구 적재합니다.
CREATE TABLE IF NOT EXISTS public.support_inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    inquiry_type TEXT NOT NULL, -- [변경됨] title로 rename (ALTER TABLE ... RENAME COLUMN inquiry_type TO title; 적용 완료)
    content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending' (접수대기), 'resolved' (처리완료)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- [한글 주석] 접수번호(inquiry_number) 컬럼 추가 - INSERT 시 자동으로 1씩 증가하는 고유 접수 번호 발번
ALTER TABLE public.support_inquiries ADD COLUMN IF NOT EXISTS inquiry_number BIGINT GENERATED ALWAYS AS IDENTITY;

-- RLS 활성화
ALTER TABLE public.support_inquiries ENABLE ROW LEVEL SECURITY;

-- 정책 1: 누구나 문의/신고를 작성(INSERT)할 수 있도록 허용 (비회원 대응)
CREATE POLICY "Allow public insert to support_inquiries" 
ON public.support_inquiries 
FOR INSERT 
WITH CHECK (true);

-- 정책 2: ADMIN 역할을 가진 관리자만 전체 조회(SELECT) 및 변경/삭제(ALL) 허용
CREATE POLICY "Allow admin all access to support_inquiries" 
ON public.support_inquiries 
FOR ALL 
TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM public.users 
        WHERE public.users.id = auth.uid() 
        AND public.users.user_role = 'ADMIN'
    )
);
