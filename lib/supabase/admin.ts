import { createClient } from '@supabase/supabase-js'

/**
 * 서버 사이드 전용 Supabase Admin Client 생성 함수
 * - 회원 정보 강제 수정, Auth 계정 삭제 등을 수행하기 위해 Service Role Key를 사용합니다.
 * - 이 클라이언트는 권한 우회(RLS Bypass) 및 Auth Admin API 호출이 가능하므로 절대 클라이언트(브라우저) 환경에서 노출되거나 호출되어서는 안 됩니다.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase Admin Client를 생성하기 위한 환경 변수(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)가 존재하지 않습니다.")
  }

  // 관리자 권한을 가진 Supabase 클라이언트 생성하여 반환 (자동 세션 갱신 및 지속 해제)
  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  })
}
