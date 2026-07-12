"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Eye, EyeOff, Building2, Mail, Lock, Loader2, AlertCircle } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

// 유효성 검사 스키마
const loginSchema = z.object({
  email: z.string().email("유효한 이메일 주소를 입력해주세요."),
  password: z.string().min(6, "비밀번호는 최소 6자 이상이어야 합니다."),
})

type LoginFormData = z.infer<typeof loginSchema>

export default function LoginPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  // [한글 주석] 비밀번호 찾기(이메일 발송) 상태 추가
  const [isForgotPassword, setIsForgotPassword] = useState(false)
  const [forgotEmail, setForgotEmail] = useState("")
  const [isSendingForgot, setIsSendingForgot] = useState(false)
  const [forgotSuccess, setForgotSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  // 로그인 처리
  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true)
    setServerError(null)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    })

    if (error) {
      // Supabase 에러 메시지를 한글로 변환
      if (error.message.includes("Invalid login credentials")) {
        setServerError("이메일 또는 비밀번호가 올바르지 않습니다.")
      } else if (error.message.includes("Email not confirmed")) {
        setServerError("이메일 인증이 완료되지 않았습니다. 이메일을 확인해주세요.")
      } else {
        setServerError("로그인 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.")
      }
      setIsLoading(false)
      return
    }

    // 로그인 성공 → 홈으로 이동 (router.refresh()로 헤더 상태 갱신)
    router.push("/")
    router.refresh()
  }

  // [한글 주석] 비밀번호 찾기 메일 발송 처리
  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!forgotEmail) {
      setServerError("이메일을 입력해주세요.")
      return
    }
    setIsSendingForgot(true)
    setServerError(null)

    try {
      const supabase = createClient()
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      })

      if (error) {
        console.error("[비밀번호 찾기 디버그] 에러:", error)
        setServerError(`비밀번호 재설정 이메일 발송 실패: ${error.message}`)
      } else {
        setForgotSuccess(true)
      }
    } catch (err: any) {
      console.error("[비밀번호 찾기 디버그] 예외:", err)
      setServerError(`오류가 발생했습니다: ${err.message || '네트워크 오류'}`)
    } finally {
      setIsSendingForgot(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* 상단 로고 */}
      <header className="px-6 py-4 border-b border-border/40">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
            <span className="text-lg font-bold text-primary-foreground">G</span>
          </div>
          <span className="text-xl font-bold text-foreground">공장통</span>
        </Link>
      </header>

      {/* 메인 컨텐츠 */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {/* 헤더 텍스트 */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
              <Building2 className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">
              {isForgotPassword ? "비밀번호 찾기" : "로그인"}
            </h1>
            <p className="text-muted-foreground text-sm">
              {isForgotPassword ? "비밀번호를 재설정할 이메일을 입력해주세요" : "공장통 계정으로 로그인하세요"}
            </p>
          </div>

          {/* 로그인 / 비밀번호 찾기 폼 카드 */}
          <div className="bg-card border border-border rounded-2xl p-8 shadow-sm">
            {isForgotPassword ? (
              <form onSubmit={handleForgotPasswordSubmit} className="space-y-5" noValidate>
                {/* 에러 메시지 */}
                {serverError && (
                  <div className="flex items-start gap-3 p-3.5 rounded-lg bg-destructive/10 border border-destructive/20">
                    <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                    <p className="text-sm text-destructive">{serverError}</p>
                  </div>
                )}

                {forgotSuccess ? (
                  <div className="flex flex-col items-center justify-center py-4 gap-3 text-center">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center">
                      <svg className="w-6 h-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-semibold text-foreground text-sm">재설정 이메일 발송 완료</p>
                      <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                        입력하신 이메일({forgotEmail})로<br />
                        비밀번호 재설정 링크를 전송했습니다.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-2 w-full h-11 font-semibold"
                      onClick={() => {
                        setIsForgotPassword(false)
                        setForgotSuccess(false)
                        setForgotEmail("")
                        setServerError(null)
                      }}
                    >
                      로그인 화면으로 돌아가기
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="forgot-email" className="text-sm font-medium">이메일 주소</Label>
                      <p className="text-xs text-muted-foreground leading-relaxed mb-2">
                        가입하신 이메일 주소를 입력하시면 비밀번호를 다시 설정할 수 있는 링크를 전송해 드립니다.
                      </p>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="forgot-email"
                          type="email"
                          placeholder="example@email.com"
                          className="pl-10 h-11"
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      className="w-full h-11 font-semibold"
                      disabled={isSendingForgot}
                    >
                      {isSendingForgot ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />전송 중...</> : "비밀번호 재설정 메일 보내기"}
                    </Button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(false)
                        setServerError(null)
                      }}
                      className="w-full text-center text-sm text-primary hover:underline font-semibold pt-1"
                    >
                      로그인 화면으로 돌아가기
                    </button>
                  </>
                )}
              </form>
            ) : (
              <>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                  {/* 서버 에러 메시지 */}
                  {serverError && (
                    <div
                      id="login-error-message"
                      className="flex items-start gap-3 p-3.5 rounded-lg bg-destructive/10 border border-destructive/20"
                    >
                      <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                      <p className="text-sm text-destructive">{serverError}</p>
                    </div>
                  )}

                  {/* 이메일 입력 */}
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email" className="text-sm font-medium">
                      이메일
                    </Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="login-email"
                        type="email"
                        placeholder="example@email.com"
                        className="pl-10"
                        autoComplete="email"
                        {...register("email")}
                      />
                    </div>
                    {errors.email && (
                      <p className="text-xs text-destructive">{errors.email.message}</p>
                    )}
                  </div>

                  {/* 비밀번호 입력 */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <Label htmlFor="login-password" className="text-sm font-medium">
                        비밀번호
                      </Label>
                      <button
                        type="button"
                        onClick={() => {
                          setIsForgotPassword(true)
                          setServerError(null)
                        }}
                        className="text-xs text-muted-foreground hover:text-primary hover:underline font-semibold"
                      >
                        비밀번호 찾기
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="비밀번호를 입력하세요"
                        className="pl-10 pr-10"
                        autoComplete="current-password"
                        {...register("password")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-xs text-destructive">{errors.password.message}</p>
                    )}
                  </div>

                  {/* 로그인 버튼 */}
                  <Button
                    id="login-submit-button"
                    type="submit"
                    className="w-full h-11 text-base font-semibold"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        로그인 중...
                      </>
                    ) : (
                      "로그인"
                    )}
                  </Button>
                </form>

                {/* 구분선 */}
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">또는</span>
                  </div>
                </div>

                {/* 회원가입 링크 */}
                <div className="text-center space-y-2">
                  <p className="text-sm text-muted-foreground">
                    아직 계정이 없으신가요?{" "}
                    <Link
                      href="/register"
                      id="goto-register-link"
                      className="font-semibold text-primary hover:underline"
                    >
                      회원가입
                    </Link>
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
