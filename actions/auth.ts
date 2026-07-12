"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

/**
 * 기본 인증(Auth) 관련 Server Actions
 * - signup: 회원 가입 처리
 * - signIn: 로그인 처리
 * - signOut: 로그아웃 처리
 * (이전 프로젝트의 인증 액션 이식)
 */

export async function signup(formData: FormData) {
    const supabase = await createClient()

    // 폼 입력 필드로부터 이메일과 비밀번호를 추출합니다.
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    const { error } = await supabase.auth.signUp({
        email,
        password,
    })

    if (error) {
        // 실패 시 에러 쿼리 파라미터와 함께 루트로 리다이렉트 (모달에서 수신하도록 처리)
        return redirect("/?auth-error=" + encodeURIComponent(error.message))
    }

    // 성공 시 인증 확인 안내 메시지와 함께 메인으로 이동
    redirect("/?auth-message=" + encodeURIComponent("이메일 인증 링크를 발송했습니다. 메일함을 확인해주세요."))
}

export async function signIn(formData: FormData) {
    const supabase = await createClient()

    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
    })

    if (error) {
        return redirect("/?auth-error=" + encodeURIComponent(error.message))
    }

    // 성공적으로 로그인 후 경로 갱신 및 홈으로 이동
    revalidatePath("/", "layout")
    redirect("/")
}

export async function signOut() {
    const supabase = await createClient()
    await supabase.auth.signOut()
    
    // 로그아웃 후 메인 화면으로 리다이렉트하며 데이터를 새로고침합니다.
    revalidatePath("/", "layout")
    redirect("/")
}
