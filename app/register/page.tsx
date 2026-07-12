"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Eye, EyeOff, Building2, Mail, Lock, User, Phone,
  Loader2, AlertCircle, CheckCircle2
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

// 유효성 검사 스키마
const registerSchema = z.object({
  name: z.string().min(2, "이름은 최소 2자 이상이어야 합니다.").max(50, "이름이 너무 깁니다."),
  phone: z
    .string()
    .regex(/^01[016789][0-9]{7,8}$/, "유효한 휴대폰 번호를 입력해주세요. (예: 01012345678)")
    .optional()
    .or(z.literal("")),
  email: z.string().email("유효한 이메일 주소를 입력해주세요."),
  password: z
    .string()
    .min(8, "비밀번호는 최소 8자 이상이어야 합니다.")
    .regex(/[A-Za-z]/, "영문자를 포함해야 합니다.")
    .regex(/[0-9]/, "숫자를 포함해야 합니다."),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "비밀번호가 일치하지 않습니다.",
  path: ["confirmPassword"],
})

type RegisterFormData = z.infer<typeof registerSchema>

export default function RegisterPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  })

  const watchPassword = watch("password", "")

  // 비밀번호 강도 체크
  const passwordStrength = {
    hasLength: watchPassword.length >= 8,
    hasLetter: /[A-Za-z]/.test(watchPassword),
    hasNumber: /[0-9]/.test(watchPassword),
  }
  const strengthCount = Object.values(passwordStrength).filter(Boolean).length

  // 회원가입 처리
  const onSubmit = async (data: RegisterFormData) => {
    setIsLoading(true)
    setServerError(null)

    const supabase = createClient()
    const { error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        // 트리거에서 profiles 테이블 생성 시 사용할 메타데이터
        data: {
          name: data.name,
          phone: data.phone || null,
          role: "BUYER",
        },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) {
      if (error.message.includes("already registered") || error.message.includes("User already registered")) {
        setServerError("이미 가입된 이메일 주소입니다. 로그인 페이지에서 로그인해주세요.")
      } else if (error.message.includes("Password should be")) {
        setServerError("비밀번호가 보안 요구사항을 충족하지 않습니다.")
      } else {
        setServerError("회원가입 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.")
      }
      setIsLoading(false)
      return
    }

    // 회원가입 성공 (이메일 인증이 비활성화된 경우 바로 로그인 상태)
    setIsSuccess(true)
    setIsLoading(false)

    // 2초 후 홈으로 이동
    setTimeout(() => {
      router.push("/")
      router.refresh()
    }, 2000)
  }

  // 성공 화면
  if (isSuccess) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <header className="px-6 py-4 border-b border-border/40">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <span className="text-lg font-bold text-primary-foreground">G</span>
            </div>
            <span className="text-xl font-bold text-foreground">공장통</span>
          </Link>
        </header>
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="text-center max-w-md">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green-100 mb-6">
              <CheckCircle2 className="h-10 w-10 text-green-600" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-3">회원가입 완료!</h1>
            <p className="text-muted-foreground mb-2">
              공장통 회원이 되신 것을 환영합니다.
            </p>
            <p className="text-sm text-muted-foreground">잠시 후 홈으로 이동합니다...</p>
          </div>
        </main>
      </div>
    )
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
            <h1 className="text-2xl font-bold text-foreground mb-2">회원가입</h1>
            <p className="text-muted-foreground text-sm">
              공장통 회원이 되어 더 많은 혜택을 누리세요
            </p>
          </div>

          {/* 회원가입 폼 */}
          <div className="bg-card border border-border rounded-2xl p-8 shadow-sm">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
              {/* 서버 에러 메시지 */}
              {serverError && (
                <div
                  id="register-error-message"
                  className="flex items-start gap-3 p-3.5 rounded-lg bg-destructive/10 border border-destructive/20"
                >
                  <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                  <p className="text-sm text-destructive">{serverError}</p>
                </div>
              )}

              {/* 이름 입력 */}
              <div className="space-y-1.5">
                <Label htmlFor="register-name" className="text-sm font-medium">
                  이름 <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="register-name"
                    type="text"
                    placeholder="홍길동"
                    className="pl-10"
                    autoComplete="name"
                    {...register("name")}
                  />
                </div>
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>

              {/* 전화번호 입력 (선택) */}
              <div className="space-y-1.5">
                <Label htmlFor="register-phone" className="text-sm font-medium">
                  휴대폰 번호{" "}
                  <span className="text-muted-foreground text-xs font-normal">(선택)</span>
                </Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="register-phone"
                    type="tel"
                    placeholder="01012345678 (- 제외)"
                    className="pl-10"
                    autoComplete="tel"
                    {...register("phone")}
                  />
                </div>
                {errors.phone && (
                  <p className="text-xs text-destructive">{errors.phone.message}</p>
                )}
              </div>

              {/* 이메일 입력 */}
              <div className="space-y-1.5">
                <Label htmlFor="register-email" className="text-sm font-medium">
                  이메일 <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="register-email"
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
                <Label htmlFor="register-password" className="text-sm font-medium">
                  비밀번호 <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="영문+숫자 8자 이상"
                    className="pl-10 pr-10"
                    autoComplete="new-password"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {/* 비밀번호 강도 표시 */}
                {watchPassword && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex gap-1">
                      {[1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className={`h-1 flex-1 rounded-full transition-colors ${
                            i <= strengthCount
                              ? strengthCount === 1
                                ? "bg-destructive"
                                : strengthCount === 2
                                  ? "bg-yellow-500"
                                  : "bg-green-500"
                              : "bg-muted"
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex gap-3 text-xs text-muted-foreground">
                      <span className={passwordStrength.hasLength ? "text-green-600" : ""}>
                        ✓ 8자 이상
                      </span>
                      <span className={passwordStrength.hasLetter ? "text-green-600" : ""}>
                        ✓ 영문 포함
                      </span>
                      <span className={passwordStrength.hasNumber ? "text-green-600" : ""}>
                        ✓ 숫자 포함
                      </span>
                    </div>
                  </div>
                )}
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                )}
              </div>

              {/* 비밀번호 확인 */}
              <div className="space-y-1.5">
                <Label htmlFor="register-confirm-password" className="text-sm font-medium">
                  비밀번호 확인 <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="register-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="비밀번호를 다시 입력하세요"
                    className="pl-10 pr-10"
                    autoComplete="new-password"
                    {...register("confirmPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={showConfirmPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
                )}
              </div>

              {/* 회원가입 버튼 */}
              <Button
                id="register-submit-button"
                type="submit"
                className="w-full h-11 text-base font-semibold"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    가입 중...
                  </>
                ) : (
                  "회원가입"
                )}
              </Button>
            </form>

            {/* 로그인 링크 */}
            <div className="text-center mt-6">
              <p className="text-sm text-muted-foreground">
                이미 계정이 있으신가요?{" "}
                <Link
                  href="/login"
                  id="goto-login-link"
                  className="font-semibold text-primary hover:underline"
                >
                  로그인
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
