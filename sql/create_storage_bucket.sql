-- =========================================================================
-- properties 스토리지 버킷 생성 및 RLS 정책 설정 스크립트
-- =========================================================================

-- 1. properties 버킷이 존재하지 않으면 생성, Public(공개)으로 설정
INSERT INTO storage.buckets (id, name, public)
VALUES ('properties', 'properties', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- 2. 정책 중복 충돌을 방지하기 위해 기존 정책 삭제
-- (주의: pg_trigger와 달리 policy는 테이블 수준에서 이름이 유니크해야 하므로 버킷명을 접두어로 사용합니다)
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "properties_public_access" ON storage.objects;
DROP POLICY IF EXISTS "properties_authenticated_upload" ON storage.objects;
DROP POLICY IF EXISTS "properties_owner_update" ON storage.objects;
DROP POLICY IF EXISTS "properties_owner_delete" ON storage.objects;

-- 3. 누구나 이미지를 볼 수 있도록 Public Read 정책 추가
CREATE POLICY "properties_public_access"
ON storage.objects FOR SELECT
TO public
USING ( bucket_id = 'properties' );

-- 4. 로그인한 사용자만 이미지를 업로드(Insert)할 수 있도록 정책 추가
CREATE POLICY "properties_authenticated_upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK ( bucket_id = 'properties' );

-- 5. 로그인한 사용자 본인이 업로드한 이미지만 수정/삭제(Update/Delete)할 수 있도록 정책 추가
CREATE POLICY "properties_owner_update"
ON storage.objects FOR UPDATE
TO authenticated
USING ( bucket_id = 'properties' AND auth.uid() = owner )
WITH CHECK ( bucket_id = 'properties' AND auth.uid() = owner );

CREATE POLICY "properties_owner_delete"
ON storage.objects FOR DELETE
TO authenticated
USING ( bucket_id = 'properties' AND auth.uid() = owner );
