-- =========================================================================
-- chat-attachments 스토리지 버킷 생성 및 RLS 정책 설정 스크립트
-- =========================================================================

-- 1. chat-attachments 버킷이 존재하지 않으면 생성, Public(공개)으로 설정
INSERT INTO storage.buckets (id, name, public)
VALUES ('chat-attachments', 'chat-attachments', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- 2. RLS 정책 중복 방지를 위해 기존 관련 정책 삭제
DROP POLICY IF EXISTS "chat_attachments_public_access" ON storage.objects;
DROP POLICY IF EXISTS "chat_attachments_authenticated_upload" ON storage.objects;
DROP POLICY IF EXISTS "chat_attachments_owner_update" ON storage.objects;
DROP POLICY IF EXISTS "chat_attachments_owner_delete" ON storage.objects;

-- 3. 누구나 첨부파일을 볼 수 있도록 Public Read 정책 추가
CREATE POLICY "chat_attachments_public_access"
ON storage.objects FOR SELECT
TO public
USING ( bucket_id = 'chat-attachments' );

-- 4. 로그인한 사용자만 첨부파일을 업로드(Insert)할 수 있도록 정책 추가
CREATE POLICY "chat_attachments_authenticated_upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK ( bucket_id = 'chat-attachments' );

-- 5. 로그인한 사용자 본인이 업로드한 첨부파일만 수정/삭제(Update/Delete)할 수 있도록 정책 추가
CREATE POLICY "chat_attachments_owner_update"
ON storage.objects FOR UPDATE
TO authenticated
USING ( bucket_id = 'chat-attachments' AND auth.uid() = owner )
WITH CHECK ( bucket_id = 'chat-attachments' AND auth.uid() = owner );

CREATE POLICY "chat_attachments_owner_delete"
ON storage.objects FOR DELETE
TO authenticated
USING ( bucket_id = 'chat-attachments' AND auth.uid() = owner );
