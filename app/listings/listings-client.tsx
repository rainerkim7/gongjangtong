"use client"

import { useState, useEffect, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import {
  Search,
  MapPin,
  Ruler,
  Building2,
  Heart,
  Eye,
  MessageCircle,
  Grid3X3,
  List,
  ChevronDown,
  Loader2,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { mapPropertyData, MappedProperty } from "@/lib/property-utils"
import { syncExpiredProperties } from "@/actions/property"
import {
  PROPERTY_TYPES_FULL,
  TRANSACTION_TYPES,
  REGIONS_FILTER,
  SORT_OPTIONS,
} from "@/lib/constants"

// [한글 주석] 초기 데이터를 Server Component에서 전달받는 props 타입
interface ListingsContentProps {
  initialListings: MappedProperty[]
  initialTotal: number
}

// [한글 주석] useSearchParams()를 사용하는 컴포넌트는 반드시 Suspense 경계 안에 있어야 합니다.
function ListingsContent({ initialListings, initialTotal }: ListingsContentProps) {
  const searchParams = useSearchParams()
  const router = useRouter()
  
  const urlMinPrice = Number(searchParams.get("minPrice")) || 0
  const urlMaxPrice = Number(searchParams.get("maxPrice")) || 1000000 // 100억 상당 (만원 단위)
  const urlMinArea = Number(searchParams.get("minArea")) || 0
  const urlMaxArea = Number(searchParams.get("maxArea")) || 3000

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")
  const [searchInput, setSearchInput] = useState(searchParams.get("q") || "")
  const [keyword, setKeyword] = useState(searchParams.get("q") || "")
  const [propertyType, setPropertyType] = useState(searchParams.get("type") || "all")
  const [transactionType, setTransactionType] = useState(searchParams.get("transaction") || "all")
  const [region, setRegion] = useState(searchParams.get("region") || "all")
  const [isPopoverOpen, setIsPopoverOpen] = useState(false)
  const [sortBy, setSortBy] = useState("newest")
  const [priceRange, setPriceRange] = useState<number[]>([urlMinPrice, urlMaxPrice])
  const [areaRange, setAreaRange] = useState<number[]>([urlMinArea, urlMaxArea])

  // [한글 주석] 슬라이더 드래그 시 끊김 없는 UI 인터랙션을 보장하기 위한 임시 슬라이더 범위 상태값
  const [tempPriceRange, setTempPriceRange] = useState<number[]>([urlMinPrice, urlMaxPrice])
  const [tempAreaRange, setTempAreaRange] = useState<number[]>([urlMinArea, urlMaxArea])

  useEffect(() => { setTempPriceRange(priceRange) }, [priceRange])
  useEffect(() => { setTempAreaRange(areaRange) }, [areaRange])

  const [favorites, setFavorites] = useState<string[]>([])

  // [한글 주석] SSR에서 전달받은 초기 데이터로 시작하여 클라이언트 필터링 시 교체됩니다.
  const [listings, setListings] = useState<MappedProperty[]>(initialListings)
  const [isLoading, setIsLoading] = useState(false)
  const [page, setPage] = useState(initialListings.length > 0 ? 1 : 0)
  const [hasMore, setHasMore] = useState(initialTotal > 12)
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false)
  // [한글 주석] 초기 마운트 시 SSR 데이터를 그대로 사용하므로 첫 번째 fetch를 건너뛰는 플래그
  const [isInitialLoad, setIsInitialLoad] = useState(true)

  // [한글 주석] Supabase 클라이언트를 컴포넌트 최상단에서 한 번만 생성합니다.
  const supabase = createClient()

  // [한글 주석] 가격(억원)을 원화(KRW)로 환산하여 서버 사이드 필터에 사용
  const priceToKrw = (billions: number) => billions * 100000000

  const fetchListings = async (reset = false, silent = false) => {
    if (!silent) {
      if (reset) {
        setIsLoading(true)
      } else {
        setIsFetchingNextPage(true)
      }
    }

    // [한글 주석] 매물을 불러오기 전 만료된 매물들을 실시간으로 expired 상태로 DB에 동기화합니다.
    await syncExpiredProperties()

    try {
      const currentPage = reset ? 0 : page
      const from = currentPage * 12
      const to = from + 12 - 1

      let query = supabase
        .from("properties")
        .select(`
          id,
          property_status,
          property_number,
          title,
          property_type,
          transaction_type,
          address,
          region,
          district,
          land_area,
          building_area,
          total_floor_area,
          price,
          deposit,
          images,
          views,
          likes,
          is_featured,
          created_at,
          contact_name,
          description,
          users:agent_id (
            name,
            company_name
          )
        `, { count: 'exact' })
        .in("property_status", ["active", "expired", "sold"]) // [한글 주석] '탈퇴 회원'(withdrawn) 상태는 제외하고 게시 중, 기간 만료, 거래 완료 상태만 필터링하여 인덱스 최적화

      // 1. 매물 유형 필터
      if (propertyType !== "all") {
        query = query.eq("property_type", propertyType)
      }

      // 2. 거래 유형 필터
      if (transactionType !== "all") {
        query = query.eq("transaction_type", transactionType)
      }

      // 3. 지역 필터
      if (region !== "all") {
        query = query.eq("region", region)
      }

      // 4. 키워드 검색
      if (keyword) {
        query = query.or(`title.ilike.%${keyword}%,address.ilike.%${keyword}%,property_number.ilike.%${keyword}%`)
      }

      // 5. 면적 필터 (평수 → ㎡ 환산)
      const minAreaSquare = areaRange[0] * 3.30578
      const maxAreaSquare = areaRange[1] === 3000 ? null : areaRange[1] * 3.30578
      query = query.gte("land_area", minAreaSquare)
      if (maxAreaSquare !== null) {
        query = query.lte("land_area", maxAreaSquare)
      }

      // 6. 가격 필터 (서버 사이드 — price 컬럼 활용, 만원 단위 직접 적용)
      const minPriceKrw = priceRange[0]
      const maxPriceKrw = priceRange[1] === 1000000 ? null : priceRange[1]
      // price가 null인 매물도 포함하기 위해 0 이상일 때만 필터 적용
      if (minPriceKrw > 0) {
        query = query.gte("price", minPriceKrw)
      }
      if (maxPriceKrw !== null) {
        query = query.lte("price", maxPriceKrw)
      }

      // 7. 정렬
      if (sortBy === "popular") {
        query = query.order("views", { ascending: false })
      } else if (sortBy === "price-asc") {
        query = query.order("price", { ascending: true, nullsFirst: false })
      } else if (sortBy === "price-desc") {
        query = query.order("price", { ascending: false, nullsFirst: false })
      } else if (sortBy === "area-asc") {
        query = query.order("land_area", { ascending: true })
      } else if (sortBy === "area-desc") {
        query = query.order("land_area", { ascending: false })
      } else {
        query = query.order("created_at", { ascending: false })
      }

      // 8. 페이지네이션
      query = query.range(from, to)

      const { data, error, count } = await query

      if (error) {
        console.error("매물 목록 조회 중 오류 발생:", error)
        return
      }

      const mappedData = (data || []).map(mapPropertyData)
      const totalCount = count ?? 0

      if (reset) {
        setListings(mappedData)
        setPage(1)
        // [한글 주석] count(정확한 전체 개수)를 기반으로 hasMore를 판단 — 클라이언트 post-filtering 버그 수정
        setHasMore(totalCount > 12)
      } else {
        setListings(prev => [...prev, ...mappedData])
        setPage(currentPage + 1)
        setHasMore(totalCount > (currentPage + 1) * 12)
      }
    } catch (err) {
      console.error("데이터 fetch 도중 에러가 발생했습니다:", err)
    } finally {
      if (!silent) {
        setIsLoading(false)
        setIsFetchingNextPage(false)
      }
    }
  }

  // [한글 주석] 필터 변경 시 디바운스 처리. 초기 마운트에서는 SSR 데이터를 사용하므로 건너뜁니다.
  // 단, 메인페이지 등에서 쿼리 조건을 가지고 들어온 경우에는 첫 마운트 시에도 즉시 DB 조회를 실행합니다.
  useEffect(() => {
    const hasActiveFilters = 
      searchParams.get("q") || 
      (searchParams.get("type") && searchParams.get("type") !== "all") || 
      (searchParams.get("transaction") && searchParams.get("transaction") !== "all") || 
      (searchParams.get("region") && searchParams.get("region") !== "all") || 
      searchParams.get("minPrice") || 
      searchParams.get("maxPrice") || 
      searchParams.get("minArea") || 
      searchParams.get("maxArea")

    if (isInitialLoad) {
      setIsInitialLoad(false)
      // 활성화된 쿼리 조건이 전혀 없을 때만 첫 로딩을 스킵하여 SSR 데이터를 활용합니다.
      if (!hasActiveFilters) {
        return
      }
    }

    const timer = setTimeout(() => {
      fetchListings(true)
    }, 300)

    return () => clearTimeout(timer)
  }, [propertyType, transactionType, region, keyword, sortBy, priceRange, areaRange])

  // [한글 주석] 상세페이지에서 목록으로 복귀하거나 목록을 재방문할 때, 최신 조회수나 찜 상태 등을 갱신하기 위해 마운트 직후 백그라운드에서 조용히 리스트를 새로고침(silent fetch)합니다.
  useEffect(() => {
    fetchListings(true, true)
  }, [])

  const toggleFavorite = (id: string) => {
    setFavorites(prev => 
      prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]
    )
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      
      <main className="flex-1">
        {/* Search Bar */}
        <div className="border-b bg-muted/30">
          <div className="mx-auto max-w-7xl px-4 py-4 lg:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
              <div className="flex flex-1 gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="지역, 주소, 키워드, 매물번호로 검색"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        setKeyword(searchInput)
                      }
                    }}
                    className="pl-10"
                  />
                </div>
                <Button 
                  onClick={() => setKeyword(searchInput)}
                  className="cursor-pointer font-bold px-6"
                >
                  검색
                </Button>
              </div>
              <div className="flex items-center gap-2">
                {/* Sort */}
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-36">
                    <SelectValue placeholder="정렬" />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* View Mode */}
                <div className="flex items-center border rounded-lg">
                  <Button
                    variant={viewMode === "grid" ? "secondary" : "ghost"}
                    size="icon"
                    className="rounded-r-none"
                    onClick={() => setViewMode("grid")}
                  >
                    <Grid3X3 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewMode === "list" ? "secondary" : "ghost"}
                    size="icon"
                    className="rounded-l-none"
                    onClick={() => setViewMode("list")}
                  >
                    <List className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Quick Filters */}
            <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
              
              {/* 행 1: 지역 */}
              <div className="flex flex-col sm:flex-row border-b border-border/60">
                <div className="flex items-center bg-muted/40 px-4 py-3 sm:w-28 sm:justify-center shrink-0 border-b sm:border-b-0 sm:border-r border-border/60">
                  <span className="text-xs font-bold text-muted-foreground select-none">지역</span>
                </div>
                <div className="flex-1 p-3.5 flex flex-wrap gap-2.5 items-center">
                  {REGIONS_FILTER
                    .filter((r) => ["all", "seoul", "gyeonggi", "incheon", "busan"].includes(r.value))
                    .map((r) => (
                      <Button
                        key={r.value}
                        variant={region === r.value ? "default" : "outline"}
                        size="sm"
                        className="h-9 text-xs font-semibold px-4 rounded-lg active:scale-95 transition-all"
                        onClick={() => setRegion(region === r.value ? "all" : r.value)}
                      >
                        {r.label}
                      </Button>
                    ))}

                  {!["all", "seoul", "gyeonggi", "incheon", "busan"].includes(region) && (
                    <Button
                      variant="default"
                      size="sm"
                      className="h-9 text-xs font-semibold px-4 rounded-lg flex items-center gap-1.5 bg-primary text-primary-foreground active:scale-95 transition-all"
                      onClick={() => setRegion("all")}
                    >
                      {REGIONS_FILTER.find((r) => r.value === region)?.label}
                      <span className="text-[10px] opacity-80 font-normal">✕</span>
                    </Button>
                  )}

                  <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 text-xs font-semibold px-3 rounded-lg border-dashed hover:bg-muted"
                      >
                        기타 지역
                        <ChevronDown className="ml-1 h-3.5 w-3.5 opacity-60" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80 p-3" align="start">
                      <div className="text-xs font-bold text-muted-foreground mb-2 px-1">기타 지역 선택</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {REGIONS_FILTER
                          .filter((r) => !["all", "seoul", "gyeonggi", "incheon", "busan"].includes(r.value))
                          .map((r) => {
                            const isSelected = region === r.value
                            return (
                              <Button
                                key={r.value}
                                variant={isSelected ? "default" : "ghost"}
                                className={`h-9 text-xs font-medium justify-center ${
                                  isSelected ? "" : "text-foreground hover:bg-muted"
                                }`}
                                onClick={() => {
                                  setRegion(r.value)
                                  setIsPopoverOpen(false)
                                }}
                              >
                                {r.label}
                              </Button>
                            )
                          })}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {/* 행 2: 매물 유형 */}
              <div className="flex flex-col sm:flex-row border-b border-border/60">
                <div className="flex items-center bg-muted/40 px-4 py-3 sm:w-28 sm:justify-center shrink-0 border-b sm:border-b-0 sm:border-r border-border/60">
                  <span className="text-xs font-bold text-muted-foreground select-none">매물 유형</span>
                </div>
                <div className="flex-1 p-3.5 flex flex-wrap gap-2.5 items-center">
                  <Button
                    variant={propertyType === "all" ? "default" : "outline"}
                    size="sm"
                    className="h-9 text-xs font-semibold px-4 rounded-lg active:scale-95 transition-all"
                    onClick={() => setPropertyType(propertyType === "all" ? "all" : "all")}
                  >
                    전체
                  </Button>
                  {PROPERTY_TYPES_FULL.map((type) => (
                    <Button
                      key={type.value}
                      variant={propertyType === type.value ? "default" : "outline"}
                      size="sm"
                      className="h-9 text-xs font-semibold px-4 rounded-lg active:scale-95 transition-all"
                      onClick={() => setPropertyType(propertyType === type.value ? "all" : type.value)}
                    >
                      {type.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* 행 3: 거래 조건 */}
              <div className="flex flex-col sm:flex-row">
                <div className="flex items-center bg-muted/40 px-4 py-3 sm:w-28 sm:justify-center shrink-0 border-b sm:border-b-0 sm:border-r border-border/60">
                  <span className="text-xs font-bold text-muted-foreground select-none">거래 조건</span>
                </div>
                <div className="flex-1 p-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-2.5 items-center">
                    {TRANSACTION_TYPES.map((type) => (
                      <Button
                        key={type.value}
                        variant={transactionType === type.value ? "default" : "outline"}
                        size="sm"
                        className="h-9 text-xs font-semibold px-4 rounded-lg active:scale-95 transition-all"
                        onClick={() => setTransactionType(transactionType === type.value ? "all" : type.value)}
                      >
                        {type.label}
                      </Button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 border-t sm:border-t-0 pt-3 sm:pt-0">
                    {/* 가격 범위 */}
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="h-9 text-xs font-semibold px-4 rounded-lg border-muted-foreground/30 hover:bg-muted"
                        >
                          가격 범위: {priceRange[0].toLocaleString()}만원 ~ {priceRange[1] === 1000000 ? "1,000,000만원+" : `${priceRange[1].toLocaleString()}만원`}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-80 p-4" align="start">
                        <div className="space-y-4">
                          <h4 className="font-semibold text-sm select-none">가격 범위 설정</h4>
                          <Slider
                            value={tempPriceRange}
                            onValueChange={setTempPriceRange}
                            onValueCommit={setPriceRange}
                            min={0}
                            max={1000000}
                            step={5000}
                          />
                          <div className="flex justify-between text-xs text-muted-foreground select-none">
                            <span>{tempPriceRange[0].toLocaleString()}만원</span>
                            <span>{tempPriceRange[1] === 1000000 ? "1,000,000만원+" : `${tempPriceRange[1].toLocaleString()}만원`}</span>
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>

                    {/* 면적 범위 */}
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="h-9 text-xs font-semibold px-4 rounded-lg border-muted-foreground/30 hover:bg-muted"
                        >
                          면적 범위: {areaRange[0]}평 ~ {areaRange[1] === 3000 ? "3000평+" : `${areaRange[1]}평`}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-80 p-4" align="start">
                        <div className="space-y-4">
                          <h4 className="font-semibold text-sm select-none">면적 범위 설정</h4>
                          <Slider
                            value={tempAreaRange}
                            onValueChange={setTempAreaRange}
                            onValueCommit={setAreaRange}
                            min={0}
                            max={3000}
                            step={50}
                          />
                          <div className="flex justify-between text-xs text-muted-foreground select-none">
                            <span>{tempAreaRange[0]}평</span>
                            <span>{tempAreaRange[1] === 3000 ? "3000평+" : `${tempAreaRange[1]}평`}</span>
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
          <div className="w-full">
            {/* Results Count */}
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                총 <span className="font-medium text-foreground">{listings.length}</span>개의 매물
              </p>
            </div>

            {/* Grid/List View */}
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                <p className="mt-4 text-sm text-muted-foreground">매물 데이터를 불러오는 중...</p>
              </div>
            ) : listings.length > 0 ? (
              <>
                <div className={
                  viewMode === "grid" 
                    ? "grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
                    : "space-y-4"
                }>
                    {listings.map((listing, index) => {
                      const isInactive = ["expired", "sold", "withdrawn"].includes(listing.propertyStatus);
                      
                      return viewMode === "grid" ? (
                        isInactive ? (
                          <div key={listing.id} className="cursor-not-allowed opacity-85">
                            <Card className="overflow-hidden p-0 gap-0 border-slate-200/80 bg-slate-50/50">
                              <div className="relative aspect-[4/3] overflow-hidden grayscale-[30%]">
                                <Image
                                  src={listing.image}
                                  alt={listing.title}
                                  fill
                                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                                  className="h-full w-full object-cover"
                                  priority={index < 4}
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                                {/* 금액 삭제 */}
                              </div>

                              <CardContent className="p-4">
                                <div className="flex items-center gap-2 mb-2">
                                  <Badge variant="outline" className="text-xs">{listing.typeName}</Badge>
                                  <Badge variant="secondary" className="text-xs">{listing.transactionName}</Badge>
                                  <span className="text-sm text-muted-foreground font-semibold">
                                    매물번호 {listing.propertyNumber || ""}
                                  </span>
                                </div>
                                <h3 className="font-semibold text-slate-500 line-clamp-1">
                                  {listing.title}
                                </h3>

                                <div className="mt-2 flex items-center gap-1 text-sm text-slate-400">
                                  <MapPin className="h-3.5 w-3.5" />
                                  {/* 주소 삭제 */}
                                  <span className="line-clamp-1">-</span>
                                </div>

                                <div className="mt-3 flex items-center gap-4 text-sm text-slate-400">
                                  <div className="flex items-center gap-1">
                                    <Ruler className="h-3.5 w-3.5" />
                                    <span>대지 {listing.area}</span>
                                  </div>
                                  {listing.buildingArea !== "-" && (
                                    <div className="flex items-center gap-1">
                                      <Building2 className="h-3.5 w-3.5" />
                                      <span>연면적 {listing.buildingArea}</span>
                                    </div>
                                  )}
                                </div>

                                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-400">{listing.agentName}</span>
                                    {listing.propertyStatus === "expired" && (
                                      <Badge className="bg-red-50 text-red-700 border-red-200 text-[10px] py-0 px-1.5 h-4 hover:bg-red-50">기간 만료</Badge>
                                    )}
                                    {listing.propertyStatus === "sold" && (
                                      <Badge className="bg-blue-50 text-blue-700 border-blue-200/60 text-[10px] py-0 px-1.5 h-4 hover:bg-blue-100/50">거래 완료</Badge>
                                    )}
                                    {listing.propertyStatus === "withdrawn" && (
                                      <Badge className="bg-slate-100 text-slate-700 border-slate-200 text-[10px] py-0 px-1.5 h-4 hover:bg-slate-100">등록자 없음</Badge>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 text-xs text-slate-400">
                                    <span className="flex items-center gap-1">
                                      <Eye className="h-3 w-3" />
                                      {listing.views}
                                    </span>
                                    <span className="flex items-center gap-1">
                                      <Heart className="h-3 w-3" />
                                      {listing.likes}
                                    </span>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          </div>
                        ) : (
                          <Link key={listing.id} href={`/listings/${listing.id}`}>
                            <Card className="group overflow-hidden transition-all duration-500 ease-out hover:shadow-xl hover:-translate-y-1.5 p-0 gap-0">
                              <div className="relative aspect-[4/3] overflow-hidden">
                                {/* [한글 주석] 첫 4개 이미지는 LCP 최적화를 위해 priority eager 로딩 적용 */}
                                <Image
                                  src={listing.image}
                                  alt={listing.title}
                                  fill
                                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                                  priority={index < 4}
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                                
                                <div className="absolute left-3 top-3 flex gap-2">
                                  {listing.isNew && <Badge variant="secondary" className="text-xs">NEW</Badge>}
                                </div>

                                <div className="absolute bottom-3 left-3">
                                  <div className="text-xl font-bold text-white">{listing.price}</div>
                                </div>
                              </div>

                              <CardContent className="p-4">
                                <div className="flex items-center gap-2 mb-2">
                                  <Badge variant="outline" className="text-xs">{listing.typeName}</Badge>
                                  <Badge variant="secondary" className="text-xs">{listing.transactionName}</Badge>
                                  <span className="text-sm text-muted-foreground font-semibold">
                                    매물번호 {listing.propertyNumber || ""}
                                  </span>
                                </div>
                                <h3 className="font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                                  {listing.title}
                                </h3>

                                <div className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
                                  <MapPin className="h-3.5 w-3.5" />
                                  <span className="line-clamp-1">{listing.address}</span>
                                </div>

                                <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground">
                                  <div className="flex items-center gap-1">
                                    <Ruler className="h-3.5 w-3.5" />
                                    <span>대지 {listing.area}</span>
                                  </div>
                                  {listing.buildingArea !== "-" && (
                                    <div className="flex items-center gap-1">
                                      <Building2 className="h-3.5 w-3.5" />
                                      <span>연면적 {listing.buildingArea}</span>
                                    </div>
                                  )}
                                </div>

                                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                                  <span className="text-xs text-muted-foreground">{listing.agentName}</span>
                                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                    <span className="flex items-center gap-1">
                                      <Eye className="h-3 w-3" />
                                      {listing.views}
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
                        )
                      ) : (
                        isInactive ? (
                          <div key={listing.id} className="cursor-not-allowed opacity-85">
                            <Card className="overflow-hidden p-0 gap-0 border-slate-200/80 bg-slate-50/50">
                              <div className="flex flex-col sm:flex-row">
                                <div className="relative aspect-[4/3] w-full overflow-hidden sm:aspect-auto sm:w-64 lg:w-80 grayscale-[30%]">
                                  <Image
                                    src={listing.image}
                                    alt={listing.title}
                                    fill
                                    sizes="(max-width: 768px) 100vw, 320px"
                                    className="h-full w-full object-cover"
                                    priority={index < 4}
                                  />
                                </div>
                                <CardContent className="flex-1 py-1.5 px-4">
                                  <div className="flex items-start justify-between">
                                    <div>
                                      <div className="flex flex-wrap items-center gap-2 mb-0.5">
                                        <Badge variant="outline" className="text-xs">{listing.typeName}</Badge>
                                        <Badge variant="secondary" className="text-xs">{listing.transactionName}</Badge>
                                        <span className="text-sm text-slate-500 font-semibold">
                                          매물번호 {listing.propertyNumber || ""}
                                        </span>
                                      </div>
                                      <h3 className="text-base font-semibold text-slate-500">
                                        {listing.title}
                                      </h3>
                                    </div>
                                    {/* 금액 삭제 */}
                                    <div className="text-sm font-semibold text-slate-400">-</div>
                                  </div>

                                  <div className="mt-1 flex items-center gap-1 text-sm text-slate-400">
                                    <MapPin className="h-3.5 w-3.5" />
                                    {/* 주소 삭제 */}
                                    <span>-</span>
                                  </div>

                                  <p className="mt-1 text-sm text-slate-400 line-clamp-2">
                                    {listing.description}
                                  </p>

                                  <div className="mt-1.5 flex flex-wrap items-center gap-4 text-sm text-slate-400">
                                    <div className="flex items-center gap-1">
                                      <Ruler className="h-3.5 w-3.5" />
                                      <span>대지 {listing.area}</span>
                                    </div>
                                    {listing.buildingArea !== "-" && (
                                      <div className="flex items-center gap-1">
                                        <Building2 className="h-3.5 w-3.5" />
                                        <span>연면적 {listing.buildingArea}</span>
                                      </div>
                                    )}
                                  </div>

                                  <div className="mt-2 flex items-center justify-between border-t border-border pt-1.5">
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm text-slate-400">{listing.agentName}</span>
                                      {listing.propertyStatus === "expired" && (
                                        <Badge className="bg-red-50 text-red-700 border-red-200 text-[10px] py-0 px-1.5 h-4 hover:bg-red-50">기간 만료</Badge>
                                      )}
                                      {listing.propertyStatus === "sold" && (
                                        <Badge className="bg-blue-50 text-blue-700 border-blue-200/60 text-[10px] py-0 px-1.5 h-4 hover:bg-blue-100/50">거래 완료</Badge>
                                      )}
                                      {listing.propertyStatus === "withdrawn" && (
                                        <Badge className="bg-slate-100 text-slate-700 border-slate-200 text-[10px] py-0 px-1.5 h-4 hover:bg-slate-100">등록자 없음</Badge>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-4">
                                      <span className="flex items-center gap-1 text-sm text-slate-400">
                                        <Eye className="h-4 w-4" />
                                        {listing.views}
                                      </span>
                                      <span className="flex items-center gap-1 text-sm text-slate-400">
                                        <Heart className="h-4 w-4" />
                                        {listing.likes}
                                      </span>
                                    </div>
                                  </div>
                                </CardContent>
                              </div>
                            </Card>
                          </div>
                        ) : (
                          <Link key={listing.id} href={`/listings/${listing.id}`}>
                            <Card className="group overflow-hidden transition-all duration-500 ease-out hover:shadow-lg hover:-translate-y-1 p-0 gap-0">
                              <div className="flex flex-col sm:flex-row">
                                <div className="relative aspect-[4/3] w-full overflow-hidden sm:aspect-auto sm:w-64 lg:w-80">
                                  <Image
                                    src={listing.image}
                                    alt={listing.title}
                                    fill
                                    sizes="(max-width: 768px) 100vw, 320px"
                                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                                    priority={index < 4}
                                  />
                                </div>
                                <CardContent className="flex-1 py-1.5 px-4">
                                  <div className="flex items-start justify-between">
                                    <div>
                                      <div className="flex flex-wrap items-center gap-2 mb-0.5">
                                        <Badge variant="outline" className="text-xs">{listing.typeName}</Badge>
                                        <Badge variant="secondary" className="text-xs">{listing.transactionName}</Badge>
                                        <span className="text-xs text-muted-foreground font-medium">
                                          매물번호 {listing.propertyNumber || ""}
                                        </span>
                                        {listing.isNew && <Badge variant="secondary" className="text-xs">NEW</Badge>}
                                      </div>
                                      <h3 className="text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                                        {listing.title}
                                      </h3>
                                    </div>
                                    <div className="text-lg font-bold text-primary">{listing.price}</div>
                                  </div>

                                  <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                                    <MapPin className="h-3.5 w-3.5" />
                                    <span>{listing.address}</span>
                                  </div>

                                  <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                                    {listing.description}
                                  </p>

                                  <div className="mt-1.5 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                                    <div className="flex items-center gap-1">
                                      <Ruler className="h-3.5 w-3.5" />
                                      <span>대지 {listing.area}</span>
                                    </div>
                                    {listing.buildingArea !== "-" && (
                                      <div className="flex items-center gap-1">
                                        <Building2 className="h-3.5 w-3.5" />
                                        <span>연면적 {listing.buildingArea}</span>
                                      </div>
                                    )}
                                  </div>

                                  <div className="mt-2 flex items-center justify-between border-t border-border pt-1.5">
                                    <span className="text-sm text-muted-foreground">{listing.agentName}</span>
                                    <div className="flex items-center gap-4">
                                      <span className="flex items-center gap-1 text-sm text-muted-foreground">
                                        <Eye className="h-4 w-4" />
                                        {listing.views}
                                      </span>
                                      <button 
                                        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-destructive transition-colors"
                                        onClick={(e) => {
                                          e.preventDefault()
                                          toggleFavorite(listing.id)
                                        }}
                                      >
                                        <Heart className={`h-4 w-4 ${favorites.includes(listing.id) ? "fill-destructive text-destructive" : ""}`} />
                                        {listing.likes}
                                      </button>
                                      <Button size="sm" variant="outline">
                                        <MessageCircle className="h-4 w-4 mr-1" />
                                        문의
                                      </Button>
                                    </div>
                                  </div>
                                </CardContent>
                              </div>
                            </Card>
                          </Link>
                        )
                      )
                    })}
                </div>

                {/* 더보기 버튼 */}
                {hasMore && (
                  <div className="mt-10 flex justify-center">
                    <Button
                      onClick={() => fetchListings(false)}
                      disabled={isFetchingNextPage}
                      variant="outline"
                      className="border-primary text-primary hover:bg-primary hover:text-primary-foreground px-8 py-5 rounded-lg text-sm font-semibold shadow-sm transition-all"
                    >
                      {isFetchingNextPage ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          불러오는 중...
                        </>
                      ) : (
                        "매물 더보기"
                      )}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Building2 className="h-16 w-16 text-muted-foreground/50" />
                <h3 className="mt-4 text-lg font-medium text-foreground">검색 결과가 없습니다</h3>
                <p className="mt-2 text-muted-foreground">다른 조건으로 검색해 보세요</p>
                <Button 
                  variant="outline" 
                  className="mt-4"
                  onClick={() => {
                    setPropertyType("all")
                    setTransactionType("all")
                    setRegion("all")
                    setSearchInput("")
                    setKeyword("")
                    setPriceRange([0, 100])
                    setAreaRange([0, 3000])
                  }}
                >
                  필터 초기화
                </Button>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

// [한글 주석] Suspense 경계로 감싼 실제 export default 컴포넌트
// initialListings를 Server Component에서 전달받아 초기 로딩 스피너 없이 즉시 표시합니다.
export default function ListingsPage({
  initialListings,
  initialTotal,
}: {
  initialListings?: MappedProperty[]
  initialTotal?: number
}) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground">매물 목록을 불러오는 중...</div>
      </div>
    }>
      <ListingsContent
        initialListings={initialListings ?? []}
        initialTotal={initialTotal ?? 0}
      />
    </Suspense>
  )
}
