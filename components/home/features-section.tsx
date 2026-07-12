import { 
  MessageCircle, 
  Video, 
  Phone, 
  Handshake, 
  Shield, 
  TrendingUp,
  Bell,
  FileText
} from "lucide-react"

const features = [
  {
    icon: MessageCircle,
    title: "실시간 채팅",
    description: "매물에 관심이 있으시면 중개사와 실시간으로 대화하세요.",
  },
  {
    icon: Handshake,
    title: "흥정 기능",
    description: "장터처럼 가격을 제안하고 협상하세요.",
  },
  {
    icon: Video,
    title: "화상 상담",
    description: "방문 전 화상으로 매물을 둘러보고 상담하세요.",
  },
  {
    icon: Phone,
    title: "전화 연결",
    description: "급한 문의는 클릭 한 번으로 전화 상담하세요.",
  },
  {
    icon: Shield,
    title: "안전 거래",
    description: "검증된 중개사와 매물만 등록됩니다.",
  },
  {
    icon: TrendingUp,
    title: "시세 분석",
    description: "지역별, 유형별 실거래가 분석을 제공합니다.",
  },
  {
    icon: Bell,
    title: "맞춤 알림",
    description: "관심 조건의 새 매물이 등록되면 알림을 받으세요.",
  },
  {
    icon: FileText,
    title: "서류 지원",
    description: "계약서 작성부터 등기까지 가이드를 제공합니다.",
  },
]

export function FeaturesSection() {
  return (
    <section className="relative overflow-hidden bg-primary py-20 lg:py-28">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0" style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)`,
          backgroundSize: '40px 40px'
        }} />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 lg:px-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent/20 px-4 py-1.5 text-sm font-medium text-accent backdrop-blur-sm">
            <Handshake className="h-4 w-4" />
            장터처럼 소통하세요
          </span>
          <h2 className="mt-5 text-3xl font-bold tracking-tight text-primary-foreground sm:text-4xl">
            다양한 소통 방법으로 편리한 거래
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-primary-foreground/70">
            전통 시장의 활기찬 거래 문화를 온라인에서 경험하세요. 
            직접 만나기 전에도 충분한 정보 교환과 협상이 가능합니다.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {features.map((feature, index) => {
            const Icon = feature.icon
            return (
              <div
                key={feature.title}
                className="group rounded-2xl bg-primary-foreground/5 p-6 backdrop-blur-sm transition-all duration-300 hover:bg-primary-foreground/10"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/20 text-accent transition-all group-hover:bg-accent group-hover:text-accent-foreground">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-primary-foreground">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-primary-foreground/60">
                  {feature.description}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
