-- =========================================================================
-- [버그 수정] chat_messages 테이블 UPDATE RLS 정책 누락 수정
-- 
-- 문제: chat_messages 테이블에 SELECT, INSERT 정책만 있고 UPDATE 정책이 없어서
--       is_read = true 업데이트가 조용히 실패(0 rows affected)하고 있었음.
-- 
-- 해결: 대화방 멤버(buyer 또는 seller)가 is_read 컬럼을 업데이트할 수 있도록
--       UPDATE RLS 정책을 추가합니다.
-- =========================================================================

-- 기존에 혹시 존재할 경우를 대비해 먼저 삭제 후 재생성
DROP POLICY IF EXISTS "Members can update messages in their rooms" ON public.chat_messages;

-- chat_messages UPDATE 정책:
-- 해당 메시지가 속한 대화방의 멤버(buyer 또는 seller)라면 메시지를 수정(읽음 처리) 가능
CREATE POLICY "Members can update messages in their rooms"
ON public.chat_messages FOR UPDATE
USING (
    EXISTS (
        SELECT 1 FROM public.chat_rooms
        WHERE id = chat_messages.room_id
        AND (buyer_id = auth.uid() OR seller_id = auth.uid())
    )
);

-- 스키마 캐시 즉시 새로고침
NOTIFY pgrst, 'reload schema';
