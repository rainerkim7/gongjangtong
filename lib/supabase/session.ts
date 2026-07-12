import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * proxy.ts (Next.js 16 Proxy)에서 Supabase 세션을 자동 갱신하는 함수
 * - 파일명을 middleware.ts 에서 session.ts 로 변경: Next.js 가 루트 middleware.ts 와 혼동하는 문제 방지
 * - 쿠키에 저장된 Access Token 만료 시 Refresh Token으로 자동 재발급
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  // 환경 변수가 주입되지 않은 경우, 무한 펜딩 및 크래시 방지를 위해 세션 갱신 없이 즉시 통과시킵니다.
  if (!url || !anonKey) {
    return supabaseResponse
  }

  const supabase = createServerClient(
    url,
    anonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          // 1. 요청 객체의 쿠키 상태 먼저 갱신
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          // 2. 갱신된 요청 객체 정보를 기반으로 응답 객체 재생성하여 Next.js 쿠키 헤더 재귀 크래시 방지
          supabaseResponse = NextResponse.next({
            request,
          })
          // 3. 브라우저 응답 헤더(Set-Cookie)에 세션 쿠키 주입
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  try {
    // 세션 갱신 (반드시 try-catch 로 묶어 에러 발생 시 Next.js Edge/Node 런타임 무한 재귀 및 크래시 방지)
    await supabase.auth.getUser()
  } catch (error) {
    console.error("[미들웨어 경고] Supabase 세션 갱신 실패:", error)
  }

  return supabaseResponse
}
