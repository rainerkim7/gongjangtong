import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/session'

/**
 * [한글 주석] Next.js Proxy 미들웨어: 모든 요청에서 Supabase 세션 쿠키를 자동 갱신
 * - 파일명을 Next.js 16 권장 규약인 proxy.ts로 설정
 * - Access Token 만료 시 Refresh Token으로 재발급하여 세션 지속성 유지
 * - 정적 파일 및 이미지 등의 리소스 요청은 매칭 필터에서 제외
 */
export async function proxy(request: NextRequest) {
  // [한글 주석] 세션을 쿠키 헤더 기반으로 자동 검증 및 갱신합니다.
  return await updateSession(request)
}

export const config = {
  matcher: [
    // [한글 주석] static, image, favicon, 미디어 이미지 등은 제외하고 프록시 미들웨어를 통과시킵니다.
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
