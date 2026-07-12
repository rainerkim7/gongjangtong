// [한글 주석] 이용약관(/terms) 정적 안내 페이지 컴포넌트
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"

export const metadata = {
  title: "이용약관 | 공장통",
  description: "공장통 서비스 이용약관 안내 페이지입니다.",
}

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50/50 dark:bg-slate-900/50">
      <Header />
      <main className="flex-1 py-16">
        <div className="mx-auto max-w-3xl px-4">
          <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">이용약관</h1>
            <p className="text-xs text-muted-foreground mb-6">시행일자: 2026년 7월 5일</p>
            
            <div className="space-y-6 text-sm text-slate-650 dark:text-slate-350 leading-relaxed font-medium">
              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">제 1 조 (목적)</h2>
                <p>
                  본 약관은 공장통(이하 "회사"라 합니다)이 제공하는 산업용 부동산 중개 지원 서비스 및 관련 제반 서비스(이하 "서비스"라 합니다)의 이용과 관련하여 회사와 회원과의 권리, 의무 및 책임사항, 기타 필요한 사항을 규정함을 목적으로 합니다.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">제 2 조 (용어의 정의)</h2>
                <p>
                  1. "회원"이란 회사의 서비스에 접속하여 본 약관에 동의하고, 회사와 이용계약을 체결한 자를 의미합니다.<br />
                  2. "매물"이란 회원이 서비스를 통해 등록, 검색 및 거래 지원을 받는 공장, 창고, 부지 등의 산업용 부동산을 의미합니다.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">제 3 조 (약관의 효력 및 변경)</h2>
                <p>
                  1. 회사는 본 약관의 내용을 회원이 쉽게 알 수 있도록 서비스 초기 화면에 게시합니다.<br />
                  2. 회사는 관계법령을 위배하지 않는 범위에서 본 약관을 개정할 수 있으며, 변경된 약관은 적용일자 7일 전부터 공지합니다.
                </p>
              </section>
              
              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">제 4 조 (회원의 의무)</h2>
                <p>
                  회원은 허위 매물 등록, 부정한 목적의 사용 등 신의성실에 위배되는 행위를 해서는 안 되며, 서비스 이용 시 타인의 지식재산권 및 개인정보를 침해해서는 안 됩니다.
                </p>
              </section>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
