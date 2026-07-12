import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Building2, ArrowRight, CheckCircle2, Sparkles } from "lucide-react"

const benefits = [
  "무료 매물 등록 및 관리",
  "관심 고객 직접 연결",
  "전문 마케팅 지원",
  "계약서 양식 제공",
  "시세 분석 리포트",
  "24시간 고객 지원",
]

export function CTASection() {
  return (
    <section className="relative overflow-hidden bg-muted/30 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
          {/* Left: For Sellers/Agents */}
          <div className="relative overflow-hidden rounded-3xl bg-card p-8 shadow-xl ring-1 ring-border/50 lg:p-10">
            {/* Decorative */}
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-accent/10 blur-3xl" />
            
            <div className="relative">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10">
                  <Building2 className="h-5 w-5 text-accent" />
                </div>
                <span className="text-sm font-medium text-accent">중개사 & 매도자</span>
              </div>
              
              <h3 className="mt-6 text-2xl font-bold text-foreground lg:text-3xl">
                매물을 등록하고
                <br />
                새로운 고객을 만나세요
              </h3>
              
              <p className="mt-4 text-muted-foreground leading-relaxed">
                공장통에 매물을 등록하면 전국의 구매 희망자에게 노출됩니다.
                무료로 시작하고, 성과에 따라 업그레이드하세요.
              </p>

              <ul className="mt-6 grid grid-cols-2 gap-3">
                {benefits.map((benefit) => (
                  <li key={benefit} className="flex items-center gap-2 text-sm text-foreground">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button size="lg" className="bg-accent hover:bg-accent/90 text-accent-foreground" asChild>
                  <Link href="/listings/new">
                    무료로 매물 등록하기
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/register/agent">중개사 등록</Link>
                </Button>
              </div>
            </div>
          </div>

          {/* Right: For Buyers */}
          <div className="relative overflow-hidden rounded-3xl bg-primary p-8 shadow-xl lg:p-10">
            {/* Decorative */}
            <div className="absolute -left-10 -bottom-10 h-40 w-40 rounded-full bg-accent/20 blur-3xl" />
            
            <div className="relative">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/20">
                  <Sparkles className="h-5 w-5 text-accent" />
                </div>
                <span className="text-sm font-medium text-accent">구매 희망자</span>
              </div>
              
              <h3 className="mt-6 text-2xl font-bold text-primary-foreground lg:text-3xl">
                산업용 부동산,
                <br />
                이제 공장통에서 찾으세요
              </h3>
              
              <p className="mt-4 text-lg text-primary-foreground/70 leading-relaxed">
                전국 12,000개 이상의 공장, 창고, 부지 매물을 
                한눈에 비교하고 직접 협상하세요.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <div className="rounded-xl bg-primary-foreground/10 px-5 py-4 backdrop-blur">
                  <div className="text-2xl font-bold text-primary-foreground">45,000+</div>
                  <div className="mt-1 text-sm text-primary-foreground/60">월간 사용자</div>
                </div>
                <div className="rounded-xl bg-primary-foreground/10 px-5 py-4 backdrop-blur">
                  <div className="text-2xl font-bold text-primary-foreground">8,520건</div>
                  <div className="mt-1 text-sm text-primary-foreground/60">누적 거래</div>
                </div>
                <div className="rounded-xl bg-primary-foreground/10 px-5 py-4 backdrop-blur">
                  <div className="text-2xl font-bold text-primary-foreground">4.8점</div>
                  <div className="mt-1 text-sm text-primary-foreground/60">평균 만족도</div>
                </div>
              </div>

              <div className="mt-8">
                <Button size="lg" className="bg-accent hover:bg-accent/90 text-accent-foreground" asChild>
                  <Link href="/listings">
                    매물 둘러보기
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
