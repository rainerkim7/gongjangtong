-- =========================================================================
-- [버그 수정] property_inquiries 테이블 UPDATE RLS 정책 누락 수정
-- 
-- 문제: property_inquiries 테이블에 SELECT, INSERT 정책만 있고 
--       구매자(user_id) 본인에 대한 UPDATE RLS 정책이 누락되어 있었음.
--       이로 인해 구매자가 보낸 문의함 진입 시 실행되는 is_reply_read = true (답변 읽음 처리)
--       업데이트가 조용히 실패(0 rows affected)하고 있었음.
-- 
-- 해결: 문의 작성자(구매자: user_id = auth.uid())도 본인의 문의 레코드를
--       수정(읽음 처리)할 수 있도록 UPDATE RLS 정책을 추가합니다.
-- =========================================================================

-- 기존에 혹시 존재할 경우를 대비해 먼저 삭제 후 재생성
DROP POLICY IF EXISTS "inquiry_update_own" ON public.property_inquiries;

-- 문의 작성자(구매자)가 본인의 문의를 수정(읽음 처리)할 수 있도록 허용
CREATE POLICY "inquiry_update_own"
ON public.property_inquiries FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- 스키마 캐시 즉시 새로고침
NOTIFY pgrst, 'reload schema';
