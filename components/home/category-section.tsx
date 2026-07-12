import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Factory,
  Warehouse,
  LandPlot,
  Building2,
  Map,
  ArrowRight
} from "lucide-react"

// 플랫폼의 5대 핵심 매물 유형 정의 (공장/창고, 지식산업센터, 공장 부지, 대지, 건물)
const categories = [
  {
    title: "공장/창고",
    description: "제조공장 및 물류/보관창고 시설",
    icon: Factory,
    count: "8,360",
    href: "/listings?type=factory_warehouse",
    highlights: ["제조공장", "식품공장", "물류창고", "일반창고"],
  },
  {
    title: "지식산업센터",
    description: "아파트형 공장 및 정보통신 오피스",
    icon: Building2,
    count: "1,240",
    href: "/listings?type=knowledge_industry_center",
    highlights: ["섹션오피스", "드라이브인", "도시형공장", "상가/오피스"],
  },
  {
    title: "공장 부지",
    description: "공장 및 창고 건축이 가능한 부지",
    icon: LandPlot,
    count: "2,150",
    href: "/listings?type=factory_site",
    highlights: ["계획관리지역", "공장신축용", "야드넓은부지", "개발용부지"],
  },
  {
    title: "대지",
    description: "일반 토지 및 다양한 용도의 투자용지",
    icon: Map,
    count: "1,800",
    href: "/listings?type=land",
    highlights: ["나대지", "잡종지", "농지/임야", "투자용토지"],
  },
  {
    title: "건물",
    description: "상업용 빌딩 모텔 주유소 단독건물 등",
    icon: Building2,
    count: "1,537",
    href: "/listings?type=building",
    highlights: ["빌딩", "단독건물", "구분상가", "구분건축물"],
  },
]

export function CategorySection() {
  return (
    <section className="pt-16 pb-6 lg:pt-20 lg:pb-10"> {/* 하단 빈 공간을 대폭 줄이기 위해 pb(패딩 하단)를 비대칭으로 조정 */}
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            매물 유형별 검색
          </h2>
          <p className="mt-3 text-lg text-muted-foreground">
            필요한 산업용 부동산 유형을 선택하세요
          </p>
        </div>

        {/* 5개 카테고리 배치에 최적화된 반응형 그리드 시스템 (모바일 1열 -> sm 2열 -> md 3열 -> lg 5열) */}
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {categories.map((category) => {
            const Icon = category.icon
            return (
              <Link key={category.title} href={category.href}>
                <Card className="group h-full border-border/50 transition-all duration-300 hover:border-primary hover:shadow-xl hover:-translate-y-1">
                  {/* 카드 패딩을 py-4 px-4로 축소하여 상하 공간을 컴팩트하게 조정 */}
                  <CardContent className="py-4 px-4 flex flex-col h-full justify-between">
                    <div>
                      {/* 건수 배지를 삭제하고 아이콘 박스 크기를 축소하여 심플하게 노출 */}
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <Icon className="h-5 w-5" />
                      </div>

                      {/* 타이틀 및 상세 설명 (상단 마진을 mt-3으로 축소) */}
                      <div className="mt-3">
                        <h3 className="text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                          {category.title}
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground leading-relaxed min-h-[32px]">
                          {category.description}
                        </p>
                      </div>

                      {/* 주요 강조 키워드 (상단 마진을 mt-2.5로 축소) */}
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {category.highlights.map((highlight) => (
                          <span
                            key={highlight}
                            className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground whitespace-nowrap"
                          >
                            {highlight}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* 카드 하단 화살표 링크 버튼 (상단 마진을 mt-3.5로 축소) */}
                    <div className="mt-3.5 flex items-center text-xs font-semibold text-primary opacity-0 transition-all group-hover:opacity-100">
                      <span>매물 보기</span>
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
