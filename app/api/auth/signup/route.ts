import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

/**
 * 서버 사이드 회원가입 API Route
 * - 클라이언트(AuthModal)의 외부 통신 차단 네트워크 환경을 우회하기 위한 프록시 엔드포인트입니다.
 * - Next.js 백엔드 서버에서 Supabase Auth API를 호출하여 회원가입을 완료합니다.
 */
export async function POST(request: Request) {
  try {
    const { email, password, name } = await request.json()

    // 1. 요청 입력값 유효성 검증
    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "이름, 이메일, 비밀번호를 모두 입력해주세요." },
        { status: 400 }
      )
    }

    // 2. 서버 사이드 Supabase 클라이언트 초기화
    const supabase = await createClient()

    // 3. 메일 인증 후 리다이렉트될 Callback URL 계산 (현재 도메인 기준)
    const origin = new URL(request.url).origin

    // 4. Supabase Auth 서비스를 통한 회원가입 처리
    // - 사용자 이름(name) 메타데이터와 기본 역할(role)을 주입합니다.
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name, role: "user" },
        emailRedirectTo: `${origin}/auth/callback`,
      },
    })

    // 5. Supabase 가입 에러 처리
    if (error) {
      console.error("[서버 회원가입] Supabase 가입 실패:", error.message)
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      )
    }

    // 6. 회원가입 성공 응답 반환
    return NextResponse.json({
      success: true,
      user: data.user,
    })
  } catch (error: any) {
    console.error("[서버 회원가입] 처리 도중 예외 발생:", error)
    return NextResponse.json(
      { error: error.message || "회원가입 처리 도중 예기치 못한 오류가 발생했습니다." },
      { status: 500 }
    )
  }
}
