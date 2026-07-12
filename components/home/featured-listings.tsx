"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import Link from "next/link"
import Image from "next/image"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { MappedProperty } from "@/lib/property-utils"
import {
  MapPin,
  Ruler,
  Building2,
  Heart,
  Eye,
  ArrowRight,
  ChevronDown
} from "lucide-react"

interface FeaturedListingsProps {
  initialListings?: MappedProperty[]
}

export function FeaturedListings({ initialListings = [] }: FeaturedListingsProps) {
  const [listings, setListings] = useState<MappedProperty[]>(initialListings)
  // 화면에 노출할 추천 매물의 개수 관리 (기본 6개씩 노출)
  const [visibleCount, setVisibleCount] = useState(6)

  // props가 외부에서 변경될 때 로컬 상태를 동기화합니다.
  useEffect(() => {
    setListings(initialListings)
  }, [initialListings])

  // [한글 주석] 메인페이지 추천 매물의 최신 조회수(views)와 관심등록 수(likes)를 백그라운드에서 실시간으로 갱신합니다.
  useEffect(() => {
    if (initialListings.length === 0) return

    const refreshStats = async () => {
      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from("properties")
          .select("id, views, likes")
          .in("id", initialListings.map(l => l.id))

        if (!error && data) {
          setListings(prev => 
            prev.map(item => {
              const match = data.find(d => d.id === item.id)
              return match 
                ? { ...item, views: match.views || 0, likes: match.likes || 0 } 
                : item
            })
          )
        }
      } catch (err) {
        console.error("추천 매물 실시간 데이터 갱신 중 에러:", err)
      }
    }

    refreshStats()
  }, [initialListings])

  const displayListings = listings.length > 0 ? listings : []
  // 전체 데이터 중 현재 노출 수만큼 잘라서 가져옴
  const visibleListings = displayListings.slice(0, visibleCount)
  return (
    <section className="bg-muted/30 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-sm font-medium text-primary">Featured Listings</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              추천 매물
            </h2>
            <p className="mt-2 text-muted-foreground">
              매물 등록자가 추천하고 검증한 매물만 모았습니다
            </p>
          </div>
          <Button variant="outline" asChild className="hidden sm:inline-flex group">
            <Link href="/listings">
              전체보기
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleListings.map((listing, index) => (
            <Link key={listing.id} href={`/listings/${listing.id}`}>
              {/* [한글 주석] Card 컴포넌트의 기본 py-6 패딩을 제거하고 gap을 없애 이미지가 카드 테두리에 꽉 차도록 수정 */}
              <Card className="group h-full overflow-hidden border-border/50 transition-all duration-300 hover:border-accent/50 hover:shadow-xl hover:-translate-y-1 p-0 gap-0">
                {/* Image */}
                <div className="relative aspect-[4/3] overflow-hidden">
                  {/* [한글 주석] next/image의 Image 컴포넌트를 사용하여 WebP 포맷 변환 및 레이지 로딩 적용.
                      첫 3개 이미지(첫 줄 노출)는 LCP 최적화를 위해 priority eager 로딩을 활성화합니다. */}
                  <Image
                    src={listing.image}
                    alt={listing.title}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    priority={index < 3}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                  {/* Badges */}
                  <div className="absolute left-4 top-4 flex gap-2">
                    {listing.isNew && (
                      <Badge className="bg-accent text-accent-foreground border-0 shadow-sm">
                        NEW
                      </Badge>
                    )}
                  </div>


                  {/* Price & Type */}
                  <div className="absolute bottom-4 left-4 right-4">
                    <div className="flex items-end justify-between">
                      <div>
                        {/* [한글 주석] 거래유형 배지를 사진 위에서 사진 아래 매물유형 배지 우측으로 이동하여 제거 */}
                        <div className="text-2xl font-bold text-white">{listing.price}</div>
                      </div>
                    </div>
                  </div>
                </div>

                <CardContent className="p-5">
                  {/* Type & Title */}
                  {/* [한글 주석] 매물유형/거래유형 배지 + 매물번호를 첫 줄에, 제목은 다음 줄에 배치하여 매물찾기 페이지와 통일 */}
                  <div className="flex items-center gap-2 mb-1.5">
                    <Badge variant="outline" className="text-xs font-medium">
                      {listing.typeName}
                    </Badge>
                    <Badge variant="secondary" className="text-xs font-medium">
                      {listing.transactionName}
                    </Badge>
                    {listing.propertyNumber && (
                      <span className="text-xs text-muted-foreground font-medium">
                        매물번호 {listing.propertyNumber}
                      </span>
                    )}
                  </div>
                  <h3 className="font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                    {listing.title}
                  </h3>

                  {/* Address */}
                  <div className="mt-2.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="line-clamp-1">{listing.address}</span>
                  </div>

                  {/* Specs */}
                  <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Ruler className="h-3.5 w-3.5" />
                      {/* 기존 '토지' 표시를 '대지'로 변경 */}
                      <span>대지 {listing.area}</span>
                    </div>
                    {listing.buildingArea !== "-" && (
                      <div className="flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5" />
                        <span>연면적 {listing.buildingArea}</span>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                    <span className="text-xs text-muted-foreground">
                      {listing.agentName}
                    </span>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        {listing.views.toLocaleString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <Heart className="h-3 w-3" />
                        {listing.likes}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {/* 더보기 버튼: 전체 개수가 노출 개수보다 많을 때 활성화 */}
        {displayListings.length > visibleCount && (
          <div className="mt-12 flex justify-center">
            <Button
              onClick={() => setVisibleCount((prev) => prev + 6)}
              variant="outline"
              className="border-primary text-primary hover:bg-primary hover:text-primary-foreground px-8 py-5 rounded-lg text-sm font-semibold shadow-sm transition-all group"
            >
              추천 매물 더보기
              <ChevronDown className="ml-2 h-4 w-4 transition-transform group-hover:translate-y-0.5" />
            </Button>
          </div>
        )}

        <div className="mt-10 text-center sm:hidden">
          <Button variant="outline" asChild className="w-full">
            <Link href="/listings">전체 매물 보기</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
