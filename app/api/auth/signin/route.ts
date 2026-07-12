import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

/**
 * 서버 사이드 로그인 API Route
 * - 클라이언트(AuthModal)에서 직접 Supabase 호출 시 발생하는 방화벽/네트워크 타임아웃을 우회합니다.
 * - Next.js 백엔드 서버에서 Supabase Auth API를 호출하고 브라우저 쿠키에 세션을 자동으로 주입합니다.
 */
export async function POST(request: Request) {
  try {
    const { email, password } = await request.json()

    // 1. 요청 입력값 유효성 검증
    if (!email || !password) {
      return NextResponse.json(
        { error: "이메일과 비밀번호를 모두 입력해주세요." },
        { status: 400 }
      )
    }

    // 2. 서버 사이드 Supabase 클라이언트 초기화
    const supabase = await createClient()

    // 3. Supabase Auth 서비스를 통한 이메일/비밀번호 로그인 처리
    // (서버 클라이언트이므로 로그인 성공 시 세션 쿠키가 응답에 자동으로 세팅됩니다)
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    // 4. Supabase 인증 에러 처리
    if (error) {
      console.error("[서버 로그인] Supabase 인증 실패:", error.message)
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      )
    }

    // 5. 로그인 성공 응답 반환
    // - session 객체에 access_token, refresh_token을 포함하여 클라이언트가 supabase.auth.setSession()으로
    //   클라이언트 SDK 내부 상태를 동기화할 수 있도록 합니다.
    //   이 과정 없이는 서버에서만 쿠키가 세팅되고, 브라우저의 onAuthStateChange가 발화되지 않아
    //   Header의 로그인 사용자 표시 UI가 즉각 갱신되지 않는 문제가 생깁니다.
    return NextResponse.json({
      success: true,
      user: data.user,
      session: {
        access_token: data.session?.access_token,
        refresh_token: data.session?.refresh_token,
      },
    })
  } catch (error: any) {
    console.error("[서버 로그인] 처리 도중 예외 발생:", error)
    return NextResponse.json(
      { error: error.message || "로그인 처리 도중 예기치 못한 오류가 발생했습니다." },
      { status: 500 }
    )
  }
}
