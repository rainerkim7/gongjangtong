import Link from "next/link"
import { Mail, Phone, MapPin } from "lucide-react"

// 공장통 플랫폼의 공통 푸터 컴포넌트
export function Footer() {
  return (
    <footer className="bg-sidebar text-sidebar-foreground border-t border-sidebar-border/40">
      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-10">

        {/* 상단 레이아웃: 브랜드 로고/설명과 문의(Contact) 정보 배치 */}
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">

          {/* 브랜드 영역 (로고와 설명글 가로 정렬, 폰트 크기 향상) */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
            <Link href="/" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg shadow-sm" style={{ backgroundColor: 'oklch(0.42 0.10 240)' }}>
                <span className="text-base font-bold text-white">G</span>
              </div>
              <span className="text-lg font-bold tracking-tight">공장통</span>
            </Link>
            <div className="hidden sm:block h-3.5 w-[1px] bg-sidebar-border/50" />
            <p className="text-sm text-sidebar-foreground/60 leading-relaxed">
              공장, 창고, 부지 매매·임대 전문 플랫폼
            </p>
          </div>

          {/* 문의 정보 영역 (폰트 크기를 text-sm으로, 아이콘 크기를 h-4로 키워 가독성 향상) */}
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-sidebar-foreground/50">
            <li className="flex items-center gap-1.5">
              <Phone className="h-4 w-4 text-sidebar-primary/70 shrink-0" />
              <span className="font-semibold text-sidebar-foreground/85">010-9315-9857</span>
              <span className="text-xs text-sidebar-foreground/40">(평일 09:00 - 18:00)</span>
            </li>
            <li className="text-sidebar-border/40 select-none">|</li>
            <li className="flex items-center gap-1.5">
              <Mail className="h-4 w-4 text-sidebar-primary/70 shrink-0" />
              <span>help@gongjangtong.com</span>
            </li>
            <li className="hidden md:inline text-sidebar-border/40 select-none">|</li>
            <li className="flex items-center gap-1.5 w-full md:w-auto mt-1 md:mt-0">
              <MapPin className="h-4 w-4 text-sidebar-primary/70 shrink-0" />
              <span>부산광역시 사하구 하신번영로 208 2층</span>
            </li>
          </ul>

        </div>

        {/* 푸터 영역 구분선 */}
        <div className="my-6 border-t border-sidebar-border/30" />

        {/* 하단 레이아웃: 저작권 표시, 사업자 정보 및 약관 링크 (폰트 크기 text-xs로 상향) */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-xs text-sidebar-foreground/45">
          {/* 저작권 및 사업자번호 정보 */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>&copy; {new Date().getFullYear()} 공장통. All rights reserved.</span>
            <span className="text-sidebar-border/30">|</span>
            <span>사업자등록번호: 123-45-67890</span>
          </div>

          {/* 이용약관 및 개인정보 처리방침 링크 (가독성 향상) */}
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-sidebar-primary transition-colors">이용약관</Link>
            <Link href="/privacy" className="hover:text-sidebar-primary transition-colors font-semibold">개인정보처리방침</Link>
          </div>
        </div>

      </div>
    </footer>
  )
}
