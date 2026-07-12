import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

/**
 * 서버 사이드 로그아웃 API Route
 * - 클라이언트 컴포넌트 로그아웃 핸들러에서 이 API를 호출합니다.
 * - 서버 세션을 만료시키고 브라우저에 구동 중이던 모든 Supabase 관련 쿠키를 안전하고 신속하게 완전 삭제합니다.
 */
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies()
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

    // 환경 변수 검증
    if (!url || !anonKey) {
      return NextResponse.json(
        { error: "Supabase 설정 정보(환경 변수)가 유효하지 않습니다." },
        { status: 500 }
      )
    }

    // 서버 사이드 Supabase 클라이언트 초기화 (쿠키 저장소 연동)
    const supabase = createServerClient(
      url,
      anonKey,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            try {
              // 브라우저의 쿠키 생명주기를 강제로 날려 삭제 처리하기 위한 Set-Cookie 헤더 세팅
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              )
            } catch (err) {
              // 미들웨어 외부 환경이라 일부 에러가 발생해도 세션 삭제 흐름을 보장하기 위해 무시합니다.
            }
          },
        },
      }
    )

    // Supabase Auth 서비스에 세션 무효화 요청 (모든 토큰 무효화 및 쿠키 삭제)
    await supabase.auth.signOut()

    // 추가 강제 조치: Supabase 관련 모든 쿠키 직접 완전 만료 처리
    const allCookies = cookieStore.getAll()
    for (const cookie of allCookies) {
      if (cookie.name.startsWith('sb-') || cookie.name.includes('supabase')) {
        cookieStore.set(cookie.name, '', {
          maxAge: 0,
          expires: new Date(0),
          path: '/'
        })
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("서버 사이드 로그아웃 도중 오류 발생:", error)
    return NextResponse.json(
      { error: "로그아웃 서버 처리에 실패했습니다." },
      { status: 500 }
    )
  }
}
