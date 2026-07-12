-- =========================================================================
-- 공장통 대화방(chat_rooms) 및 메시지(chat_messages) 외래키 제약조건 이관 스크립트
-- 기존: auth.users(id) 참조 (API 호출 시 public.users와의 직접 조인 불가로 PGRST200 오류 발생)
-- 변경: public.users(id) 참조 (단일 select 조인 쿼리 1회로 대화 상대 정보 조회 가능하도록 수정)
-- =========================================================================

-- 1. 기존 auth.users 참조 외래키 제약조건 제거
ALTER TABLE public.chat_rooms DROP CONSTRAINT IF EXISTS chat_rooms_buyer_id_fkey;
ALTER TABLE public.chat_rooms DROP CONSTRAINT IF EXISTS chat_rooms_seller_id_fkey;
ALTER TABLE public.chat_messages DROP CONSTRAINT IF EXISTS chat_messages_sender_id_fkey;

-- 2. 신규 public.users(id) 참조 외래키 제약조건 생성
ALTER TABLE public.chat_rooms 
    ADD CONSTRAINT chat_rooms_buyer_id_fkey 
    FOREIGN KEY (buyer_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE public.chat_rooms 
    ADD CONSTRAINT chat_rooms_seller_id_fkey 
    FOREIGN KEY (seller_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE public.chat_messages 
    ADD CONSTRAINT chat_messages_sender_id_fkey 
    FOREIGN KEY (sender_id) REFERENCES public.users(id) ON DELETE CASCADE;

-- 3. 검증 쿼리 (외래키 변경 여부 확인)
-- SELECT conname, pg_get_constraintdef(oid) 
-- FROM pg_constraint 
-- WHERE conrelid = 'public.chat_rooms'::regclass;
