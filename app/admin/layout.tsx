"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  LayoutDashboard,
  Building2,
  Users,
  AlertCircle,
  Settings,
  LogOut,
  Menu,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

// 어드민용 네비게이션 메뉴 구성 정보
const adminNavItems = [
  { href: "/admin", label: "대시보드", icon: LayoutDashboard },
  { href: "/admin/properties", label: "매물 관리", icon: Building2 },
  { href: "/admin/users", label: "회원 및 권한 관리", icon: Users },
  { href: "/admin/support", label: "고객센터 / 신고", icon: AlertCircle },
  { href: "/admin/settings", label: "플랫폼 설정", icon: Settings },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // [한글 주석] 어드민 로그아웃 처리 핸들러: Supabase Auth 세션을 정리하고 메인 화면으로 이동합니다.
  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      alert("관리자 로그아웃 처리되었습니다.");
      window.location.href = "/";
    } catch (err) {
      console.error("로그아웃 오류:", err);
      alert("로그아웃 처리 중 오류가 발생했습니다.");
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* 사이드바 (데스크톱 뷰) - CSS 변수 기반 색상으로 메인 페이지 디자인 통일 */}
      <aside className="hidden md:flex w-64 flex-col bg-sidebar text-sidebar-foreground h-full shrink-0">
        {/* 로고 영역 - 메인 헤더와 동일한 아이콘 + 색상 사용 */}
        <div className="p-6 border-b border-sidebar-border">
          <Link href="/admin" className="flex items-center gap-2.5">
            {/* [한글 주석] bg-sidebar-primary는 globals.css의 teal 계열 브랜드 컬러와 동일 (메인 헤더와 통일) */}
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
              <span className="text-lg font-bold">G</span>
            </div>
            <div className="flex flex-col">
              <span className="text-base font-extrabold tracking-tight text-sidebar-foreground leading-none">
                공장통
              </span>
              <span className="text-[10px] text-sidebar-foreground/50 font-medium mt-0.5 tracking-wider uppercase">
                Admin Panel
              </span>
            </div>
          </Link>
        </div>

        {/* 네비게이션 메뉴 */}
        <div className="flex-1 px-4 py-5 space-y-1 overflow-y-auto">
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (pathname.startsWith(item.href) && item.href !== "/admin");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )}
              >
                <Icon className={cn("w-4 h-4 shrink-0", isActive && "text-sidebar-primary")} />
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* 하단 로그아웃 버튼 */}
        <div className="p-4 border-t border-sidebar-border">
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground w-full transition-colors"
          >
            <LogOut className="w-4 h-4" />
            관리자 로그아웃
          </button>
        </div>
      </aside>

      {/* 메인 콘텐츠 영역 */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* 모바일 뷰 전용 헤더 */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 bg-sidebar text-sidebar-foreground shrink-0 border-b border-sidebar-border">
          <Link href="/admin" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
              <span className="text-sm font-bold">G</span>
            </div>
            <span className="font-bold text-sidebar-foreground">공장통 Admin</span>
          </Link>
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-1.5 rounded-lg text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50 transition-colors"
            aria-label="메뉴 열기"
          >
            <Menu className="w-6 h-6" />
          </button>
        </header>

        {/* 모바일 뷰 전용 네비게이션 드롭다운 */}
        {isMobileMenuOpen && (
          <div className="md:hidden bg-sidebar text-sidebar-foreground border-b border-sidebar-border px-4 py-2 shrink-0">
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (pathname.startsWith(item.href) && item.href !== "/admin");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-3 text-sm rounded-lg transition-colors",
                    isActive
                      ? "text-sidebar-accent-foreground font-semibold"
                      : "text-sidebar-foreground/70 hover:text-sidebar-foreground"
                  )}
                >
                  <Icon className={cn("w-4 h-4", isActive && "text-sidebar-primary")} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        )}

        {/* 페이지별 어드민 콘텐츠 렌더링 영역 */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
