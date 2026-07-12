import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Star, MapPin, Building2, MessageSquare, ArrowRight, CheckCircle2 } from "lucide-react"

// Mock data for top agents
const topAgents = [
  {
    id: "1",
    name: "김철수",
    company: "강남부동산중개법인",
    image: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&h=200&fit=crop",
    rating: 4.9,
    reviews: 156,
    deals: 245,
    region: "경기 남부",
    specialty: ["공장", "창고"],
    verified: true,
  },
  {
    id: "2",
    name: "이영희",
    company: "산업부동산 전문",
    image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&h=200&fit=crop",
    rating: 4.8,
    reviews: 132,
    deals: 189,
    region: "인천",
    specialty: ["토지", "공장부지"],
    verified: true,
  },
  {
    id: "3",
    name: "박민수",
    company: "글로벌산업부동산",
    image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop",
    rating: 4.9,
    reviews: 203,
    deals: 312,
    region: "부산/경남",
    specialty: ["공장", "물류창고"],
    verified: true,
  },
  {
    id: "4",
    name: "최지영",
    company: "테크밸리부동산",
    image: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200&h=200&fit=crop",
    rating: 4.7,
    reviews: 98,
    deals: 156,
    region: "경기 북부",
    specialty: ["창고", "물류센터"],
    verified: true,
  },
]

export function TopAgents() {
  return (
    <section className="py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-sm font-medium text-accent">Trusted Partners</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              추천 공인중개사
            </h2>
            <p className="mt-2 text-muted-foreground">
              산업용 부동산 전문 공인중개사와 직접 상담하세요
            </p>
          </div>
          <Button variant="outline" asChild className="hidden sm:inline-flex group">
            <Link href="/agents">
              전체보기
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {topAgents.map((agent) => (
            <Link key={agent.id} href={`/agents/${agent.id}`}>
              <Card className="group h-full border-border/50 transition-all duration-300 hover:border-accent/50 hover:shadow-xl hover:-translate-y-1">
                <CardContent className="p-6">
                  {/* Avatar & Badge */}
                  <div className="flex items-start justify-between">
                    <Avatar className="h-16 w-16 ring-2 ring-accent/20">
                      <AvatarImage src={agent.image} alt={agent.name} />
                      <AvatarFallback className="bg-accent/10 text-accent font-semibold">
                        {agent.name[0]}
                      </AvatarFallback>
                    </Avatar>
                    {agent.verified && (
                      <Badge className="bg-success/10 text-success border-0">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        인증
                      </Badge>
                    )}
                  </div>

                  {/* Info */}
                  <div className="mt-4">
                    <h3 className="text-lg font-semibold text-foreground group-hover:text-accent transition-colors">
                      {agent.name} 공인중개사
                    </h3>
                    <p className="text-sm text-muted-foreground">{agent.company}</p>
                  </div>

                  {/* Rating */}
                  <div className="mt-3 flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-market text-market" />
                      <span className="font-semibold">{agent.rating}</span>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      ({agent.reviews}개 리뷰)
                    </span>
                  </div>

                  {/* Stats */}
                  <div className="mt-4 flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{agent.region}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Building2 className="h-3.5 w-3.5" />
                      <span>{agent.deals}건</span>
                    </div>
                  </div>

                  {/* Specialty */}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {agent.specialty.map((spec) => (
                      <Badge key={spec} variant="secondary" className="text-xs">
                        {spec}
                      </Badge>
                    ))}
                  </div>

                  {/* Action */}
                  <Button variant="outline" size="sm" className="mt-5 w-full group-hover:bg-accent group-hover:text-accent-foreground group-hover:border-accent transition-all">
                    <MessageSquare className="h-4 w-4 mr-2" />
                    상담하기
                  </Button>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="mt-10 text-center sm:hidden">
          <Button variant="outline" asChild className="w-full">
            <Link href="/agents">전체 중개사 보기</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
