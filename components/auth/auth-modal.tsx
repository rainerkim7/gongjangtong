"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Eye, EyeOff, Mail, Lock, User,
  Loader2, AlertCircle, CheckCircle2, Building2,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase/client"

// ─────────────────────────────────────────────
// 유효성 검사 스키마
// ─────────────────────────────────────────────
const loginSchema = z.object({
  email: z.string().email("유효한 이메일 주소를 입력해주세요."),
  password: z.string().min(6, "비밀번호는 최소 6자 이상이어야 합니다."),
})

const registerSchema = z.object({
  name: z.string().min(2, "이름은 최소 2자 이상이어야 합니다.").max(50),
  email: z.string().email("유효한 이메일 주소를 입력해주세요."),
  password: z
    .string()
    .min(8, "비밀번호는 최소 8자 이상이어야 합니다.")
    .regex(/[A-Za-z]/, "영문자를 포함해야 합니다.")
    .regex(/[0-9]/, "숫자를 포함해야 합니다."),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: "비밀번호가 일치하지 않습니다.",
  path: ["confirmPassword"],
})

type LoginFormData = z.infer<typeof loginSchema>
type RegisterFormData = z.infer<typeof registerSchema>

// ─────────────────────────────────────────────
// Props 타입
// ─────────────────────────────────────────────
interface AuthModalProps {
  open: boolean
  defaultTab?: "login" | "register"
  onOpenChange: (open: boolean) => void
  onAuthSuccess?: () => void
}

// ─────────────────────────────────────────────
// 로그인 폼
// ─────────────────────────────────────────────
function LoginForm({ onSuccess, onSwitchToRegister }: {
  onSuccess: () => void
  onSwitchToRegister: () => void
}) {
  const [showPw, setShowPw] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  // [한글 주석] 비밀번호 찾기(이메일 발송) 상태 추가
  const [isForgotPassword, setIsForgotPassword] = useState(false)
  const [forgotEmail, setForgotEmail] = useState("")
  const [isSendingForgot, setIsSendingForgot] = useState(false)
  const [forgotSuccess, setForgotSuccess] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true)
    setServerError(null)

    const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const envKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    const envInfo = `[디버그 정보 - URL: "${envUrl || '없음'}", Key존재: ${!!envKey}, Key길이: ${envKey?.length || 0}, Key앞부분: "${envKey ? envKey.substring(0, 15) : '없음'}"]`

    console.log("[로그인 디버그] 내부 API 호출 시도:", { email: data.email })

    try {
      // API 무한 펜딩 방지를 위한 10초 타임아웃 프로미스
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("TIMEOUT")), 10000)
      )

      // 로그인 API Route 호출과 10초 타임아웃 중 먼저 완료되는 쪽을 실행
      const response = await Promise.race([
        fetch("/api/auth/signin", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: data.email,
            password: data.password,
          }),
        }),
        timeoutPromise
      ]) as Response

      const resData = await response.json()
      console.log("[로그인 디버그] API 응답 수신:", resData)

      if (!response.ok) {
        const errorMsg = resData.error || "로그인 요청에 실패했습니다."
        if (errorMsg.includes("Invalid login credentials") || errorMsg.includes("Invalid credentials")) {
          setServerError(`이메일 또는 비밀번호가 올바르지 않습니다.`)
        } else if (errorMsg.includes("Email not confirmed")) {
          setServerError(`이메일 인증이 완료되지 않았습니다. 이메일을 확인해주세요.`)
        } else {
          setServerError(`로그인 오류: ${errorMsg}`)
        }
        setIsLoading(false)
        return
      }

      // setSession()을 사용하지 않는 이유:
      // setSession()은 내부적으로 외부 Supabase 서버에 토큰 검증 API를 호출하므로
      // 방화벽 환경에서 await가 영원히 resolve되지 않아 스피너가 무한으로 돌게 됩니다.
      // 대신 onSuccess() → window.location.reload()로 페이지를 재로딩하면,
      // Header의 getSession()이 서버 API가 심어둔 쿠키를 로컬에서 즉시 읽어 로그인 상태를 반영합니다.
      onSuccess()
    } catch (err: any) {
      console.error("[로그인 디버그] 예외 발생:", err)

      if (err.message === "TIMEOUT") {
        setServerError(`로그인 서버 응답 시간이 초과되었습니다. 네트워크 연결 상태를 확인하시거나 Next.js 개발 서버를 재시작해 주세요. ${envInfo}`)
      } else {
        setServerError(`로그인 예외 오류: ${err.message || '네트워크 오류'} ${envInfo}`)
      }
      setIsLoading(false)
    }
  }

  // [한글 주석] 비밀번호 찾기 모듈 핸들러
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

  // [한글 주석] 비밀번호 찾기 모드일 때 렌더링할 UI 분기
  if (isForgotPassword) {
    return (
      <form onSubmit={handleForgotPasswordSubmit} className="space-y-4 pt-2">
        {serverError && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
            <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
            <p className="text-sm text-destructive">{serverError}</p>
          </div>
        )}

        {forgotSuccess ? (
          <div className="flex flex-col items-center justify-center py-4 gap-3 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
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
              <Label htmlFor="forgot-email" className="text-sm font-medium">이메일 주소 입력</Label>
              <p className="text-xs text-muted-foreground leading-relaxed">
                가입하신 이메일 주소를 입력하시면 비밀번호를 다시 설정할 수 있는 링크를 전송해 드립니다.
              </p>
              <div className="relative mt-2">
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
              className="w-full h-11 font-semibold mt-2"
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
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2" noValidate>
      {serverError && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
          <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
          <p className="text-sm text-destructive">{serverError}</p>
        </div>
      )}

      {/* 이메일 */}
      <div className="space-y-1.5">
        <Label htmlFor="login-modal-email" className="text-sm font-medium">이메일</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="login-modal-email"
            type="email"
            placeholder="example@email.com"
            className="pl-10"
            autoComplete="email"
            {...register("email")}
          />
        </div>
        {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
      </div>

      {/* 비밀번호 */}
      <div className="space-y-1.5">
        <div className="flex justify-between items-center">
          <Label htmlFor="login-modal-password" className="text-sm font-medium">비밀번호</Label>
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
            id="login-modal-password"
            type={showPw ? "text" : "password"}
            placeholder="비밀번호를 입력하세요"
            className="pl-10 pr-10"
            autoComplete="current-password"
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPw(!showPw)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            aria-label={showPw ? "비밀번호 숨기기" : "비밀번호 보기"}
          >
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>

      <Button
        id="auth-modal-login-submit"
        type="submit"
        className="w-full h-11 font-semibold"
        disabled={isLoading}
      >
        {isLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />로그인 중...</> : "로그인"}
      </Button>

      <p className="text-center text-sm text-muted-foreground pt-1">
        아직 계정이 없으신가요?{" "}
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="font-semibold text-primary hover:underline"
        >
          회원가입
        </button>
      </p>
    </form>
  )
}

// ─────────────────────────────────────────────
// 회원가입 폼
// ─────────────────────────────────────────────
function RegisterForm({ onSuccess, onRegisterSuccess, onSwitchToLogin }: {
  onSuccess: () => void
  onRegisterSuccess?: () => void // 회원가입 성공 시 부모 컴포넌트에 상태를 알리기 위한 콜백 추가
  onSwitchToLogin: () => void
}) {
  const [showPw, setShowPw] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [isDone, setIsDone] = useState(false)

  const { register, handleSubmit, watch, formState: { errors } } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  })

  const watchPw = watch("password", "")
  const pwStrength = {
    hasLength: watchPw.length >= 8,
    hasLetter: /[A-Za-z]/.test(watchPw),
    hasNumber: /[0-9]/.test(watchPw),
  }
  const strengthCount = Object.values(pwStrength).filter(Boolean).length

  const onSubmit = async (data: RegisterFormData) => {
    setIsLoading(true)
    setServerError(null)

    const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const envKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    const envInfo = `[디버그 정보 - URL: "${envUrl || '없음'}", Key존재: ${!!envKey}, Key길이: ${envKey?.length || 0}, Key앞부분: "${envKey ? envKey.substring(0, 15) : '없음'}"]`

    console.log("[회원가입 디버그] 내부 API 호출 시도:", { email: data.email })

    try {
      // API 무한 펜딩 방지를 위한 10초 타임아웃 프로미스
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("TIMEOUT")), 10000)
      )

      // signUp API Route 호출과 10초 타임아웃 중 먼저 완료되는 쪽을 실행
      const response = await Promise.race([
        fetch("/api/auth/signup", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: data.email,
            password: data.password,
            name: data.name,
          }),
        }),
        timeoutPromise
      ]) as Response

      const resData = await response.json()
      console.log("[회원가입 디버그] API 응답 수신:", resData)

      if (!response.ok) {
        const errorMsg = resData.error || "회원가입 요청에 실패했습니다."
        if (errorMsg.includes("already registered") || errorMsg.includes("User already registered")) {
          setServerError(`이미 가입된 이메일입니다. 로그인 탭에서 로그인해주세요.`)
        } else {
          setServerError(`회원가입 오류: ${errorMsg}`)
        }
        setIsLoading(false)
        return
      }

      setIsDone(true)
      setIsLoading(false)
      onRegisterSuccess?.() // 회원가입 완료 상태를 부모 컴포넌트에 통보하여 탭 타이틀을 숨기도록 함
      // 1.5초 후 onSuccess (모달 닫기 및 새로고침)
      setTimeout(() => onSuccess(), 1500)
    } catch (err: any) {
      console.error("[회원가입 디버그] 예외 발생:", err)

      if (err.message === "TIMEOUT") {
        setServerError(`회원가입 서버 응답 시간이 초과되었습니다. 네트워크 연결 상태를 확인하시거나 Next.js 개발 서버를 재시작해 주세요. ${envInfo}`)
      } else {
        setServerError(`회원가입 예외 오류: ${err.message || '네트워크 오류'} ${envInfo}`)
      }
      setIsLoading(false)
    }
  }

  // 회원가입 성공 화면
  if (isDone) {
    return (
      <div className="flex flex-col items-center justify-center py-8 gap-4">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
          <CheckCircle2 className="h-8 w-8 text-green-600" />
        </div>
        <div className="text-center">
          <p className="font-semibold text-foreground text-lg">회원가입 완료!</p>
          <p className="text-sm text-muted-foreground mt-1">공장통 회원이 되신 것을 환영합니다.</p>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5 pt-2" noValidate>
      {serverError && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
          <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
          <p className="text-sm text-destructive">{serverError}</p>
        </div>
      )}

      {/* 이름 */}
      <div className="space-y-1.5">
        <Label htmlFor="reg-modal-name" className="text-sm font-medium">
          이름 <span className="text-destructive">*</span>
        </Label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input id="reg-modal-name" type="text" placeholder="홍길동" className="pl-10" autoComplete="name" {...register("name")} />
        </div>
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      {/* 이메일 */}
      <div className="space-y-1.5">
        <Label htmlFor="reg-modal-email" className="text-sm font-medium">
          이메일 <span className="text-destructive">*</span>
        </Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input id="reg-modal-email" type="email" placeholder="example@email.com" className="pl-10" autoComplete="email" {...register("email")} />
        </div>
        {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
      </div>

      {/* 비밀번호 */}
      <div className="space-y-1.5">
        <Label htmlFor="reg-modal-password" className="text-sm font-medium">
          비밀번호 <span className="text-destructive">*</span>
        </Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="reg-modal-password"
            type={showPw ? "text" : "password"}
            placeholder="영문+숫자 8자 이상"
            className="pl-10 pr-10"
            autoComplete="new-password"
            {...register("password")}
          />
          <button type="button" onClick={() => setShowPw(!showPw)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            aria-label={showPw ? "비밀번호 숨기기" : "비밀번호 보기"}>
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {/* 비밀번호 강도 */}
        {watchPw && (
          <div className="space-y-1 pt-0.5">
            <div className="flex gap-1">
              {[1, 2, 3].map((i) => (
                <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= strengthCount
                  ? strengthCount === 1 ? "bg-destructive" : strengthCount === 2 ? "bg-yellow-500" : "bg-green-500"
                  : "bg-muted"
                  }`} />
              ))}
            </div>
            <div className="flex gap-3 text-xs text-muted-foreground">
              <span className={pwStrength.hasLength ? "text-green-600" : ""}>✓ 8자 이상</span>
              <span className={pwStrength.hasLetter ? "text-green-600" : ""}>✓ 영문</span>
              <span className={pwStrength.hasNumber ? "text-green-600" : ""}>✓ 숫자</span>
            </div>
          </div>
        )}
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>

      {/* 비밀번호 확인 */}
      <div className="space-y-1.5">
        <Label htmlFor="reg-modal-confirm" className="text-sm font-medium">
          비밀번호 확인 <span className="text-destructive">*</span>
        </Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="reg-modal-confirm"
            type={showConfirm ? "text" : "password"}
            placeholder="비밀번호를 다시 입력하세요"
            className="pl-10 pr-10"
            autoComplete="new-password"
            {...register("confirmPassword")}
          />
          <button type="button" onClick={() => setShowConfirm(!showConfirm)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            aria-label={showConfirm ? "비밀번호 숨기기" : "비밀번호 보기"}>
            {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>}
      </div>

      <Button
        id="auth-modal-register-submit"
        type="submit"
        className="w-full h-11 font-semibold"
        disabled={isLoading}
      >
        {isLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />가입 중...</> : "회원가입"}
      </Button>

      <p className="text-center text-sm text-muted-foreground pt-1">
        이미 계정이 있으신가요?{" "}
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="font-semibold text-primary hover:underline"
        >
          로그인
        </button>
      </p>

      {/* 공인중개사 등록 안내 문구: 가입 후 마이페이지에서 공인중개사를 등록할 수 있음을 직관적으로 안내 */}
      <div className="mt-4 p-3 rounded-lg bg-muted/50 border border-border/60 text-center">
        <p className="text-xs text-muted-foreground leading-relaxed font-medium">
          * <strong className="font-bold text-foreground">공인중개사 등록</strong>은 회원 가입후 마이페이지/나의 계정정보 에서 공인중개사 입력 항목을 추가하면 공인중개사 자격으로 매물이 등록되며 중개사 페이지가 생성됩니다.
        </p>
      </div>
    </form>
  )
}

// ─────────────────────────────────────────────
// 메인 AuthModal 컴포넌트
// ─────────────────────────────────────────────
export function AuthModal({ open, defaultTab = "login", onOpenChange, onAuthSuccess }: AuthModalProps) {
  const [activeTab, setActiveTab] = useState<"login" | "register">(defaultTab)
  const [isRegisterSuccess, setIsRegisterSuccess] = useState(false) // 회원가입 성공 여부를 관리하는 전역/컴포넌트 상태 추가

  /**
   * open=true 가 될 때마다 defaultTab 으로 activeTab 을 동기화합니다.
   * - 문제 원인: onOpenChange 는 Dialog 내부에서 닫힐 때만 호출되므로
   *   외부에서 open prop 을 true 로 바꿀 때는 탭이 갱신되지 않았음.
   * - 해결: open 과 defaultTab 을 함께 감시하는 useEffect 로 처리.
   */
  useEffect(() => {
    if (open) {
      setActiveTab(defaultTab)
      setIsRegisterSuccess(false) // 모달이 새로 열릴 때 회원가입 성공 상태를 초기화
    }
  }, [open, defaultTab])

  const handleOpenChange = (value: boolean) => {
    onOpenChange(value)
  }

  const handleSuccess = () => {
    onOpenChange(false)
    onAuthSuccess?.()
    // router.refresh()만으로는 클라이언트 Supabase SDK의 onAuthStateChange가 갱신되지 않는 경우를 대비해
    // 전체 페이지를 새로고침하여 Header의 인증 상태가 즉각 반영되도록 합니다.
    window.location.reload()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden">
        {/* 모달 헤더 */}
        <DialogHeader className="px-6 pt-6 pb-0">
          <div className="flex items-center gap-3 mb-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary shrink-0">
              <Building2 className="h-5 w-5 text-primary-foreground" />
            </div>
            <DialogTitle className="text-xl font-bold">공장통</DialogTitle>
          </div>
          {/* 스크린리더를 위한 설명 (시각적으로 숨김) */}
          <DialogDescription className="sr-only">
            공장통 로그인 및 회원가입
          </DialogDescription>
        </DialogHeader>

        {/* 탭 */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "login" | "register")}
          className="px-6 pb-6"
        >
          {/* 회원가입에 성공했을 때는 "로그인 / 회원가입" 탭 전환 헤더(TabsList)를 보이지 않게 처리함 */}
          {!isRegisterSuccess && (
            <TabsList className="w-full mt-4 mb-1">
              {/* data-[state=active]:border-primary — 마우스 클릭 시에도 선택된 탭에 테두리가 유지됨 */}
              <TabsTrigger
                value="login"
                id="auth-modal-tab-login"
                className="flex-1 data-[state=active]:border-ring data-[state=active]:ring-[3px] data-[state=active]:ring-ring/50"
              >
                로그인
              </TabsTrigger>
              <TabsTrigger
                value="register"
                id="auth-modal-tab-register"
                className="flex-1 data-[state=active]:border-ring data-[state=active]:ring-[3px] data-[state=active]:ring-ring/50"
              >
                회원가입
              </TabsTrigger>
            </TabsList>
          )}

          <TabsContent value="login" className="mt-0">
            <LoginForm
              onSuccess={handleSuccess}
              onSwitchToRegister={() => setActiveTab("register")}
            />
          </TabsContent>

          <TabsContent value="register" className="mt-0">
            <RegisterForm
              onSuccess={handleSuccess}
              onRegisterSuccess={() => setIsRegisterSuccess(true)} // 회원가입 성공 시 콜백을 통해 상위 컴포넌트 상태 업데이트
              onSwitchToLogin={() => setActiveTab("login")}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
