// [한글 주석] 개인정보처리방침(/privacy) 정적 안내 페이지 컴포넌트
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"

export const metadata = {
  title: "개인정보처리방침 | 공장통",
  description: "공장통 서비스 개인정보처리방침 안내 페이지입니다.",
}

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50/50 dark:bg-slate-900/50">
      <Header />
      <main className="flex-1 py-16">
        <div className="mx-auto max-w-3xl px-4">
          <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">개인정보처리방침</h1>
            <p className="text-xs text-muted-foreground mb-6">시행일자: 2026년 7월 5일</p>
            
            <div className="space-y-6 text-sm text-slate-650 dark:text-slate-350 leading-relaxed font-medium">
              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">1. 수집하는 개인정보 항목</h2>
                <p>
                  회사는 서비스 회원가입, 원활한 고객상담, 매물 등록 및 연계 서비스 제공을 위해 아래와 같은 개인정보를 수집하고 있습니다.
                </p>
                <ul className="list-disc list-inside pl-2 space-y-1">
                  <li>필수항목: 이메일 주소, 이름, 비밀번호</li>
                  <li>선택항목: 휴대전화 번호, 공인중개사 자격 및 중개사무소 정보</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">2. 개인정보의 수집 및 이용 목적</h2>
                <p>
                  회사는 수집한 개인정보를 다음의 목적을 위해 활용합니다.
                </p>
                <ul className="list-disc list-inside pl-2 space-y-1">
                  <li>서비스 제공에 따른 본인 식별 및 회원 관리</li>
                  <li>매물 정보 등록 지원 및 매물 문의 중개 연계</li>
                  <li>공인중개사 자격 여부 확인 및 담당자 연계 통화 서비스</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">3. 개인정보의 보유 및 이용기간</h2>
                <p>
                  원칙적으로 개인정보 수집 및 이용목적이 달성된 후에는 해당 정보를 지체 없이 파기합니다. 단, 관계법령의 규정에 의하여 보존할 필요가 있는 경우 회사는 관계법령에서 정한 일정한 기간 동안 회원정보를 보관합니다.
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
