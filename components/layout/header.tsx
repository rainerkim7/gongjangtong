"use client"

import Link from "next/link"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  Menu, X, User, Search, ChevronDown,
  LogOut, LayoutDashboard, Building2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { createClient } from "@/lib/supabase/client"
import { AuthModal } from "@/components/auth/auth-modal"
import type { User as SupabaseUser } from "@supabase/supabase-js"

export function Header() {
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // 인증 상태
  const [user, setUser] = useState<SupabaseUser | null>(null)
  const [userName, setUserName] = useState<string>("")
  const [isAuthLoading, setIsAuthLoading] = useState(true)

  // AuthModal 상태 — defaultTab 으로 로그인/회원가입 탭 구분
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<"login" | "register">("login")

  const navigation = [
    { name: "매물찾기", href: "/listings" },
    { name: "매물등록", href: "/listings/new" },
    { name: "중개사찾기", href: "/agents" },
    { name: "고객센터", href: "/support" },
  ]

  // 세션 초기화 및 실시간 구독
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | null = null

    try {
      const supabase = createClient()

      // 안전한 세션 초기화 함수 (예외 발생 시에도 로딩 해제 보장)
      const initSession = async () => {
        try {
          // getUser() 대신 getSession() 사용:
          // - getUser()는 외부 Supabase API를 호출하여 토큰을 서버 검증하므로
          //   방화벽으로 막힌 환경에서 무한 대기가 발생합니다.
          // - getSession()은 로컬 쿠키/localStorage에서 세션을 읽기만 하므로
          //   외부 네트워크 호출이 없어 방화벽 환경에서도 즉시 동작합니다.
          const { data: { session } } = await supabase.auth.getSession()
          const user = session?.user ?? null
          setUser(user)
          if (user) {
            // profiles 테이블 외부 DB 조회 대신 JWT 토큰 내 메타데이터에서 이름을 추출합니다.
            // (user_metadata.name은 회원가입 시 options.data.name으로 저장됨)
            const nameFromMeta = user.user_metadata?.name as string | undefined
            setUserName(nameFromMeta ?? user.email?.split("@")[0] ?? "")
          }
        } catch (error) {
          console.error("세션 초기화 중 오류가 발생했습니다:", error)
        } finally {
          // 성공/실패 여부와 관계없이 로딩 상태를 해제하여 로그인 버튼 노출 보장
          setIsAuthLoading(false)
        }
      }

      initSession()

      // 실시간 인증 상태 변경 감지 구독
      const { data: { subscription: sub } } = supabase.auth.onAuthStateChange(
        (event, session) => {
          const user = session?.user ?? null
          setUser(user)
          if (user) {
            // 동일하게 user_metadata에서 이름 추출 (외부 DB 쿼리 없이 즉각 반영)
            const nameFromMeta = user.user_metadata?.name as string | undefined
            setUserName(nameFromMeta ?? user.email?.split("@")[0] ?? "")
          } else {
            setUserName("")
          }
          // 상태 변화 수신 시 로딩 상태 해제
          setIsAuthLoading(false)
        }
      )
      subscription = sub
    } catch (error) {
      console.error("Supabase 클라이언트 생성 또는 초기 세션 설정 실패:", error)
      // 에러가 발생하더라도 로딩 상태를 해제하여 기본 로그인 UI로 복구될 수 있도록 보장
      setIsAuthLoading(false)
    }

    return () => {
      if (subscription) {
        subscription.unsubscribe()
      }
    }
  }, [])

  // 모달 열기 핸들러
  const openLogin = () => {
    setModalTab("login")
    setModalOpen(true)
    setMobileMenuOpen(false)
  }

  const openRegister = () => {
    setModalTab("register")
    setModalOpen(true)
    setMobileMenuOpen(false)
  }

  // 로그아웃 처리
  const handleSignOut = async () => {
    // 1. UI 상태 즉시 초기화하여 화면 딜레이 제거
    setUser(null)
    setUserName("")

    try {
      const supabase = createClient()
      
      // 2. 클라이언트 측 메모리 세션 삭제
      await supabase.auth.signOut()

      // 3. 브라우저 localStorage 내 Supabase 인증 토큰 강제 청소
      if (typeof window !== "undefined") {
        const keysToRemove = []
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i)
          if (key && (key.startsWith("sb-") || key.includes("supabase"))) {
            keysToRemove.push(key)
          }
        }
        keysToRemove.forEach(key => localStorage.removeItem(key))
      }
      
      // 4. 서버 측 세션 쿠키 완전 삭제 API 호출 완료 대기
      await fetch("/api/auth/signout", {
        method: "POST",
      })
    } catch (error) {
      console.error("로그아웃 처리 중 예외 발생:", error)
    }

    // 5. 전체 페이지 새로고침을 동반하여 안전하게 홈으로 이동 (쿠키 미갱신 캐시 방지)
    window.location.href = "/"
  }

  const avatarInitial = userName ? userName[0].toUpperCase() : "U"

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur-md supports-[backdrop-filter]:bg-background/80">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 lg:px-8">
          {/* Logo */}
          <div className="flex lg:flex-1">
            <Link href="/" className="-m-1.5 p-1.5 flex items-center gap-2.5">
              {/* 로고 배경: 스틸 블루 oklch(0.42 0.10 240) 직접 지정 */}
              <div className="flex h-9 w-9 items-center justify-center rounded-lg text-white shadow-sm" style={{ backgroundColor: 'oklch(0.42 0.10 240)' }}>
                <span className="text-lg font-bold">G</span>
              </div>
              <span className="text-xl font-bold text-foreground">공장통</span>
            </Link>
          </div>

          {/* Mobile menu button */}
          <div className="flex lg:hidden">
            <button
              type="button"
              className="-m-2.5 inline-flex items-center justify-center rounded-md p-2.5 text-foreground"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              <span className="sr-only">메뉴 열기</span>
              {mobileMenuOpen
                ? <X className="h-6 w-6" aria-hidden="true" />
                : <Menu className="h-6 w-6" aria-hidden="true" />
              }
            </button>
          </div>

          {/* Desktop navigation */}
          <div className="hidden lg:flex lg:gap-x-1">
            {navigation.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className="rounded-md px-4 py-2 text-sm font-medium text-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
              >
                {item.name}
              </Link>
            ))}
          </div>

          {/* Desktop actions */}
          <div className="hidden lg:flex lg:flex-1 lg:justify-end lg:gap-x-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/listings">
                <Search className="h-4 w-4 mr-2" />
                검색
              </Link>
            </Button>

            {isAuthLoading ? (
              // 로딩 중이거나 예외 상황일 때는 비로그인 로그인 버튼을 바로 노출하여 UI 단절 방지
              // - 덜컹거림(Layout Shift) 방지를 위해 ChevronDown 아이콘의 크기를 맞춰줍니다.
              <Button variant="ghost" size="sm" onClick={openLogin}>
                <User className="h-4 w-4 mr-2" />
                로그인
                <ChevronDown className="h-3 w-3 ml-1 opacity-50" />
              </Button>
            ) : user ? (
              // ── 로그인 상태 ──
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2">
                    <Avatar className="h-6 w-6">
                      <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                        {avatarInitial}
                      </AvatarFallback>
                    </Avatar>
                    <span className="max-w-[80px] truncate text-sm">{userName}</span>
                    <ChevronDown className="h-3 w-3 opacity-50" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                    {user.email}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/mypage" className="cursor-pointer">
                      <LayoutDashboard className="h-4 w-4 mr-2" />
                      마이페이지
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/listings/new" className="cursor-pointer">
                      <Building2 className="h-4 w-4 mr-2" />
                      매물등록
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleSignOut}
                    className="cursor-pointer text-destructive focus:text-destructive"
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    로그아웃
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              // ── 비로그인 상태: 로그인/회원가입을 모달로 열기 ──
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm">
                    <User className="h-4 w-4 mr-2" />
                    로그인
                    <ChevronDown className="h-3 w-3 ml-1 opacity-50" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    id="header-open-login"
                    onClick={openLogin}
                    className="cursor-pointer"
                  >
                    로그인
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    id="header-open-register"
                    onClick={openRegister}
                    className="cursor-pointer"
                  >
                    회원가입
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </nav>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-border/40">
            <div className="space-y-1 px-4 pb-4 pt-3">
              {navigation.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className="block rounded-lg px-4 py-2.5 text-base font-medium text-foreground hover:bg-muted"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.name}
                </Link>
              ))}
              <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
                {user ? (
                  <>
                    <div className="px-4 py-2 text-sm text-muted-foreground">
                      {userName} ({user.email})
                    </div>
                    {/* [한글 주석] 모바일 좁은 화면에서 마이페이지/로그아웃 버튼을 가로 대칭 배치로 1줄 정렬화 */}
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="outline" asChild className="w-full justify-center">
                        <Link href="/mypage" onClick={() => setMobileMenuOpen(false)}>
                          <LayoutDashboard className="h-4 w-4 mr-2" />
                          마이페이지
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full justify-center text-destructive border-destructive/30 hover:bg-destructive/10"
                        onClick={() => { handleSignOut(); setMobileMenuOpen(false) }}
                      >
                        <LogOut className="h-4 w-4 mr-2" />
                        로그아웃
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {/* [한글 주석] 모바일 좁은 화면에서 로그인/회원가입 버튼이 2줄로 나오는 현상을 가로 대칭 배치로 1줄 정렬화 */}
                    <Button
                      id="mobile-open-login"
                      variant="outline"
                      className="w-full justify-center"
                      onClick={openLogin}
                    >
                      <User className="h-4 w-4 mr-2" />
                      로그인
                    </Button>
                    <Button
                      id="mobile-open-register"
                      variant="outline"
                      className="w-full justify-center"
                      onClick={openRegister}
                    >
                      회원가입
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* 로그인/회원가입 모달 — 헤더 외부에서 렌더링하여 z-index 충돌 방지 */}
      <AuthModal
        open={modalOpen}
        defaultTab={modalTab}
        onOpenChange={setModalOpen}
        onAuthSuccess={() => router.refresh()}
      />
    </>
  )
}
