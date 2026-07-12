"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import {
  Search,
  MapPin,
  Building2,
  Warehouse,
  LandPlot,
  Factory,
  SlidersHorizontal,
  ArrowRight,
  ChevronRight,
  ChevronLeft
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Slider } from "@/components/ui/slider"
import { Label } from "@/components/ui/label"
import { REGIONS_FILTER, TRANSACTION_TYPES } from "@/lib/constants"

// [한글 주석] 히어로 검색 박스 내 매물 유형 버튼 (아이콘 포함) — hero 전용 타입
const heroPropertyTypes = [
  { value: "factory_warehouse", label: "공장 창고", icon: Factory },
  { value: "knowledge_industry_center", label: "지산센터", icon: Warehouse },
  { value: "factory_site", label: "공장 부지", icon: LandPlot },
  { value: "land", label: "토지", icon: LandPlot },
  { value: "building", label: "건물", icon: Building2 },
]

// [한글 주석] 슬라이드 데이터: 컴포넌트 외부로 분리하여 리렌더링 시 참조 무결성 유지
const SLIDES = [
  {
    image: "/images/hero-slide-1.jpg",
    badge: "산업용 부동산 전문 플랫폼",
    title1: "공장, 창고, 부지",
    title2: "믿을 수 있는 거래",
    desc: "전국 공장 및 산업용 부동산 매물을 한눈에 검색하고, 공인중개사와 직접 소통하며 합리적인 거래를 경험하세요."
  },
  {
    image: "/images/hero-slide-2.jpg",
    badge: "최적의 공장 부동산 솔루션",
    title1: "효율적인 거래의 시작",
    title2: "최적의 공장 부동산 마켓",
    desc: "최고의 입지, 최적의 설비, 합리적인 가격의 공장·창고·부지를 지금 바로 찾아보세요."
  },
  {
    image: "/images/hero-slide-3.jpg",
    badge: "프리미엄 제조·창고 시설",
    title1: "성공 비즈니스의 시작",
    title2: "프리미엄 제조·창고 시설",
    desc: "귀하의 비즈니스 성공을 위한 최적의 제조·창고 시설이 지금 바로 여기 있습니다."
  },
  {
    image: "/images/hero-slide-4.jpg",
    badge: "공장부지, 토지",
    title1: "최적의 제조공장 부지",
    title2: "공장부지, 토지 거래",
    desc: "공장설립, 투자 목적에 맞는 최적의 부지를지금 바로 찾아보세요."
  }
]

export function HeroSearch() {
  const router = useRouter()
  const [keyword, setKeyword] = useState("")
  const [propertyType, setPropertyType] = useState("all")
  const [transactionType, setTransactionType] = useState("all")
  const [region, setRegion] = useState("all")
  const [priceRange, setPriceRange] = useState([0, 100])
  const [areaRange, setAreaRange] = useState([0, 1000])

  const [currentImageIndex, setCurrentImageIndex] = useState(0)

  // 슬라이드 제어 핸들러
  const nextSlide = () => {
    setCurrentImageIndex((prev) => (prev + 1) % SLIDES.length)
  }

  const prevSlide = () => {
    setCurrentImageIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)
  }

  // [한글 주석] 수동 조작 시 타이머를 리셋하기 위해 currentImageIndex를 의존성 배열에 추가
  useEffect(() => {
    const interval = setInterval(() => {
      nextSlide()
    }, 8000)
    return () => clearInterval(interval)
  }, [currentImageIndex])

  const handleSearch = () => {
    const params = new URLSearchParams()
    if (keyword) params.set("q", keyword)
    if (propertyType !== "all") params.set("type", propertyType)
    if (transactionType !== "all") params.set("transaction", transactionType)
    if (region !== "all") params.set("region", region)
    if (priceRange[0] > 0) params.set("minPrice", String(priceRange[0]))
    if (priceRange[1] < 100) params.set("maxPrice", String(priceRange[1]))
    if (areaRange[0] > 0) params.set("minArea", String(areaRange[0]))
    if (areaRange[1] < 1000) params.set("maxArea", String(areaRange[1]))

    router.push(`/listings?${params.toString()}`)
  }

  const currentSlide = SLIDES[currentImageIndex]

  return (
    <section className="relative overflow-hidden bg-black min-h-[650px] flex items-center">
      {/* [한글 주석] CSS background-image 대신 next/image를 사용하여 WebP 자동 변환, preload, LCP 최적화를 적용합니다.
          첫 번째 슬라이드(index=0)는 priority 속성으로 LCP 이미지 eager 로딩 처리합니다. */}
      {SLIDES.map((slide, index) => (
        <div
          key={slide.image}
          className="absolute inset-0"
          style={{
            opacity: index === currentImageIndex ? 0.85 : 0,
            transition: 'opacity 2000ms ease-in-out',
            zIndex: index === currentImageIndex ? 1 : 0
          }}
        >
          <Image
            src={slide.image}
            alt={slide.badge}
            fill
            sizes="100vw"
            className="object-cover brightness-[0.6]"
            priority={index === 0 || index === 1} // index 0, 1 슬라이드는 fold 위에 노출되므로 priority(eager+preload) 처리
          />
        </div>
      ))}

      {/* Slide Navigation Buttons */}
      <div className="absolute inset-y-0 left-4 z-30 flex items-center lg:left-8">
        <button
          onClick={prevSlide}
          className="group flex h-12 w-12 items-center justify-center rounded-full border border-primary-foreground/20 text-primary-foreground/40 transition-all hover:border-primary-foreground/60 hover:text-primary-foreground"
          aria-label="이전 슬라이드"
        >
          <ChevronLeft className="h-6 w-6 transition-transform group-hover:-translate-x-0.5" />
        </button>
      </div>
      <div className="absolute inset-y-0 right-4 z-30 flex items-center lg:right-8">
        <button
          onClick={nextSlide}
          className="group flex h-12 w-12 items-center justify-center rounded-full border border-primary-foreground/20 text-primary-foreground/40 transition-all hover:border-primary-foreground/60 hover:text-primary-foreground"
          aria-label="다음 슬라이드"
        >
          <ChevronRight className="h-6 w-6 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>

      {/* Dynamic Gradient Layers */}
      <div className="absolute inset-0 z-10 bg-gradient-to-r from-black/75 via-black/25 to-transparent" />
      <div className="absolute inset-0 z-10 bg-gradient-to-t from-background via-transparent to-transparent opacity-50" />

      {/* Animated Light Shapes */}
      <div className="absolute -right-20 -top-20 z-10 h-[500px] w-[500px] rounded-full bg-accent/20 blur-[120px] animate-pulse" style={{ animationDuration: '10s' }} />

      {/* Content: 최상단 레이어 (z-20) */}
      <div className="relative z-20 mx-auto max-w-7xl px-4 py-20 lg:px-8 lg:py-32">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left: Text Content with Dynamic Key Transition */}
          <div className="relative flex flex-col justify-center w-full min-w-0 lg:min-h-[300px]">
            {/* 슬라이드 변경 시 key로 fade-in 애니메이션 트리거 */}
            <div
              key={currentImageIndex}
              className="flex flex-col justify-center w-full animate-in fade-in slide-in-from-bottom-5 duration-1000"
            >
              <div className="inline-flex w-fit items-center gap-2 rounded-full bg-black/50 px-4 py-1.5 text-sm font-semibold text-accent backdrop-blur-sm ring-1 ring-white/10">
                <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                {currentSlide.badge}
              </div>

              <h1 className="mt-6 text-4xl font-bold tracking-tight text-primary-foreground sm:text-5xl lg:text-6xl leading-[1.1]">
                <span className="block text-balance">{currentSlide.title1}</span>
                {/* [한글 주석] 배경 이미지가 밝아졌을 때 청록색 글자의 가독성을 보장하기 위해 어두운 텍스트 섀도를 적용 */}
                <span className="mt-2 block text-accent text-balance font-semibold [text-shadow:_0_2px_4px_rgba(0,0,0,0.8)]">{currentSlide.title2}</span>
              </h1>

              <p className="mt-6 max-w-lg text-lg leading-relaxed text-primary-foreground/80 text-pretty">
                {currentSlide.desc}
              </p>
            </div>
          </div>

          {/* Right: Search Box */}
          <div className="flex items-center w-full min-w-0">
            <div className="w-full rounded-2xl bg-card p-6 shadow-2xl ring-1 ring-border/50 lg:p-8">
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-card-foreground">매물 검색</h2>
                <p className="mt-1 text-sm text-muted-foreground">원하는 조건으로 매물을 찾아보세요</p>
              </div>

              {/* Property Type Tabs */}
              <div className="mb-5 flex flex-wrap gap-2">
                {heroPropertyTypes.map((type) => {
                  const Icon = type.icon
                  return (
                    <button
                      key={type.value}
                      onClick={() => setPropertyType(type.value)}
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all ${propertyType === type.value
                        ? "bg-accent text-accent-foreground shadow-sm"
                        : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                        }`}
                    >
                      <Icon className="h-4 w-4" />
                      {type.label}
                    </button>
                  )
                })}
              </div>

              {/* Search Fields */}
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  {/* '전체' 매물 유형 선택 버튼 */}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPropertyType("all")}
                    className={`w-full text-sm font-medium transition-all rounded-md flex items-center justify-center ${propertyType === "all"
                      ? "bg-accent text-accent-foreground border-accent hover:bg-accent/90"
                      : "bg-background text-muted-foreground border-input hover:bg-muted/50 hover:text-foreground"
                      }`}
                  >
                    <Building2 className="h-4 w-4 mr-1.5 shrink-0" />
                    전체
                  </Button>

                  {/* Transaction Type */}
                  <Select value={transactionType} onValueChange={setTransactionType}>
                    <SelectTrigger className="w-full flex items-center justify-between">
                      <SelectValue placeholder="거래유형" />
                    </SelectTrigger>
                    <SelectContent>
                      {TRANSACTION_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Region */}
                  <Select value={region} onValueChange={setRegion}>
                    <SelectTrigger className="w-full flex items-center justify-between">
                      <SelectValue placeholder="지역" />
                    </SelectTrigger>
                    <SelectContent>
                      {REGIONS_FILTER.map((r) => (
                        <SelectItem key={r.value} value={r.value}>
                          {r.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Keyword */}
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="지역, 주소, 키워드로 검색"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    className="h-11 pl-10"
                    onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  />
                </div>

                <div className="flex gap-3">
                  {/* Advanced Filter */}
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="shrink-0">
                        <SlidersHorizontal className="h-4 w-4 mr-2" />
                        상세
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80" align="start">
                      <div className="space-y-4">
                        <h4 className="font-medium">상세 필터</h4>

                        {/* Price Range */}
                        <div className="space-y-2">
                          <Label>가격 (억원)</Label>
                          <Slider
                            value={priceRange}
                            onValueChange={setPriceRange}
                            min={0}
                            max={100}
                            step={1}
                          />
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>{priceRange[0]}억</span>
                            <span>{priceRange[1] === 100 ? "100억+" : `${priceRange[1]}억`}</span>
                          </div>
                        </div>

                        {/* Area Range */}
                        <div className="space-y-2">
                          <Label>면적 (평)</Label>
                          <Slider
                            value={areaRange}
                            onValueChange={setAreaRange}
                            min={0}
                            max={1000}
                            step={10}
                          />
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>{areaRange[0]}평</span>
                            <span>{areaRange[1] === 1000 ? "1000평+" : `${areaRange[1]}평`}</span>
                          </div>
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>

                  {/* Search Button */}
                  <Button onClick={handleSearch} className="flex-1 h-11 bg-accent hover:bg-accent/90 text-accent-foreground">
                    <Search className="h-4 w-4 mr-2" />
                    매물 검색
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Wave */}
      <div className="absolute bottom-0 left-0 right-0">
        <svg viewBox="0 0 1440 48" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto">
          <path d="M0 48h1440V24c-180 16-360 24-540 24S360 40 180 24 0 8 0 24v24z" fill="var(--background)" />
        </svg>
      </div>
    </section>
  )
}
