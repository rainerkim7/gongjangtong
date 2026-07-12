"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { createClient } from "@/lib/supabase/client"
import {
  Search,
  MapPin,
  Building2,
  Star,
  Phone,
  Mail,
  MessageCircle,
  Shield,
  Award,
  CheckCircle,
  ExternalLink,
  Loader2,
  Sparkles,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"

// [한글 주석] 지역 카테고리 정의 (매물 등록 폼의 광역시도 분류와 일치화)
const regions = [
  "전체", "서울", "경기", "인천", "부산", "대구", "광주", "대전", "울산",
  "세종", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"
]

export default function AgentsPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedRegion, setSelectedRegion] = useState("전체")
  // [한글 주석] 전문 분야 필터 상태(selectedSpecialty) 제거
  const [sortBy, setSortBy] = useState("rating")
  
  // [한글 주석] 중개사 페이지 개설 안내 팝업 오픈 상태 추가
  const [isGuideOpen, setIsGuideOpen] = useState(false)

  // [한글 주석] 실제 DB 데이터를 담을 상태 관리
  const [agentsList, setAgentsList] = useState<any[]>([])
  const [propertiesCount, setPropertiesCount] = useState<Record<string, number>>({})
  const [isLoading, setIsLoading] = useState(true)

  const supabase = createClient()

  // [한글 주석] Supabase DB로부터 중개사(REALTOR) 정보 및 매물 개수 정보를 병렬로 가져옵니다.
  useEffect(() => {
    const fetchAgentsData = async () => {
      setIsLoading(true)
      try {
        // 1. users 테이블에서 user_role이 REALTOR인 유저 중 탈퇴하지 않은(deleted_at이 null인) 유저 목록 조회
        const { data: usersData, error: usersError } = await supabase
          .from("users")
          .select("*")
          .eq("user_role", "REALTOR")
          .is("deleted_at", null)

        if (usersError) throw usersError

        // 2. properties 테이블에서 agent_id를 조회하여 각 중개사별 등록 매물 개수를 집계합니다.
        const { data: propsData, error: propsError } = await supabase
          .from("properties")
          .select("agent_id")

        if (propsError) throw propsError

        // [한글 주석] 중개사 ID별 매물 개수 맵핑 생성
        const countMap: Record<string, number> = {}
        if (propsData) {
          propsData.forEach((p: any) => {
            if (p.agent_id) {
              countMap[p.agent_id] = (countMap[p.agent_id] || 0) + 1
            }
          })
        }

        setAgentsList(usersData || [])
        setPropertiesCount(countMap)
      } catch (err: any) {
        console.error("중개사 목록 로드 중 오류 발생:", err.message || err)
      } finally {
        setIsLoading(false)
      }
    }

    fetchAgentsData()
  }, [supabase])

  // [한글 주석] 소개글 기반 전문 분야 동적 추출 헬퍼 함수
  const getSpecialties = (intro: string) => {
    const list = []
    const introText = intro || ""
    if (introText.includes("공장") || introText.includes("제조")) list.push("제조공장")
    if (introText.includes("창고") || introText.includes("물류")) list.push("물류창고")
    if (introText.includes("토지") || introText.includes("부지")) list.push("공장부지")
    if (introText.includes("스마트")) list.push("스마트공장")
    if (list.length === 0) list.push("산업용부동산")
    return list
  }

  // [한글 주석] 주소 정보를 바탕으로 시/도 필터 매칭 판단 헬퍼 함수 (광역시도 한글 라벨 기준 유연한 매칭)
  const matchesRegion = (address: string, region: string) => {
    if (region === "전체") return true
    const addr = address || ""
    if (region === "경기") return addr.includes("경기") || addr.includes("경기도")
    if (region === "강원") return addr.includes("강원") || addr.includes("강원도")
    if (region === "충북") return addr.includes("충북") || addr.includes("충청북도")
    if (region === "충남") return addr.includes("충남") || addr.includes("충청남도")
    if (region === "전북") return addr.includes("전북") || addr.includes("전라북도")
    if (region === "전남") return addr.includes("전남") || addr.includes("전라남도")
    if (region === "경북") return addr.includes("경북") || addr.includes("경상북도")
    if (region === "경남") return addr.includes("경남") || addr.includes("경상남도")
    if (region === "제주") return addr.includes("제주") || addr.includes("제주도")
    return addr.includes(region)
  }

  // [한글 주석] 실시간 필터링 및 정렬 연산 (useMemo 성능 최적화)
  const filteredAgents = useMemo(() => {
    return agentsList
      .map((agent: any) => {
        const agentId = agent.id
        const activeListings = propertiesCount[agentId] || 0
        const specialtiesList = getSpecialties(agent.introduction)

        // [한글 주석] DB에 없는 항목들은 ID 해시값을 활용하여 중개사마다 일관된 더미 데이터가 렌더링되게 처리합니다.
        const numHash = agentId.split("").reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0)
        const rating = (4.5 + (numHash % 5) * 0.1).toFixed(1)
        const reviewCount = 10 + (numHash % 90)
        const verified = !!agent.registration_number

        return {
          id: agentId,
          name: agent.name || "이름 없음",
          company: agent.company_name || "정왕공인중개사사무소",
          avatar: agent.profile_image_url || "/placeholder.svg",
          location: agent.office_address || "주소 정보 없음",
          specialties: specialtiesList,
          rating: Number(rating),
          reviewCount,
          verified,
          activeListings,
          description: agent.owner_introduction || "시흥, 안산 지역 산업단지 전문 공인중개사입니다. 신뢰할 수 있는 거래를 약속드립니다.",
          mainRegions: agent.main_regions || (agent.office_address ? agent.office_address.split(" ").slice(0, 2).join(" ") : "시흥/안산 등"),
        }
      })
      .filter((agent) => {
        // [한글 주석] 검색어 필터링 (이름, 상호명, 주소, 소개 내용 포괄)
        const search = searchQuery.toLowerCase().trim()
        const matchesSearch =
          !search ||
          agent.name.toLowerCase().includes(search) ||
          agent.company.toLowerCase().includes(search) ||
          agent.location.toLowerCase().includes(search) ||
          agent.description.toLowerCase().includes(search)

        // [한글 주석] 지역 필터링
        const matchesReg = matchesRegion(agent.location, selectedRegion)

        // [한글 주석] 전문 분야 필터링 제거
        return matchesSearch && matchesReg
      })
      .sort((a, b) => {
        // [한글 주석] 정렬 분기 (평점순, 매물등록수순)
        if (sortBy === "rating") return b.rating - a.rating
        return b.activeListings - a.activeListings
      })
  }, [agentsList, propertiesCount, searchQuery, selectedRegion, sortBy])

  // [한글 주석] 데이터 로딩 뷰
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <main className="flex-1 flex flex-col justify-center items-center py-20">
          <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
          <p className="text-muted-foreground animate-pulse font-medium">검증된 중개사 데이터를 불러오는 중입니다...</p>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-12">
          {/* [한글 주석] 레이아웃 정렬 통일을 위해 max-w-7xl mx-auto px-4 lg:px-8 규격 적용 */}
          <div className="max-w-7xl mx-auto px-4 lg:px-8">
            <div className="max-w-3xl mx-auto text-center">
              <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
                검증된 산업용 부동산 전문가
              </h1>
              <p className="text-lg text-muted-foreground mb-8">
                공장, 창고, 산업단지 전문 공인중개사를 찾아보세요
              </p>
              <div className="relative max-w-xl mx-auto">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  placeholder="중개사 이름, 지역 등으로 검색..."
                  className="pl-12 h-12 text-base"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              {/* 공인중개사 리스트 노출 안내 문구 추가 */}
              <div className="max-w-xl mx-auto mt-2 text-right">
                <p className="text-[11px] sm:text-xs text-muted-foreground leading-normal">
                  * <strong className="font-semibold text-foreground">공인중개사 등록</strong>(마이페이지/나의 계정정보)을 하시면 중개사 찾기 페이지 리스트에 게시됩니다.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Filters */}
        <section className="border-b border-border bg-card/50">
          {/* [한글 주석] 레이아웃 정렬 통일을 위해 max-w-7xl mx-auto px-4 lg:px-8 규격 적용 */}
          <div className="max-w-7xl mx-auto px-4 lg:px-8 py-4">
            <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
              <div className="flex items-center gap-2 shrink-0 py-1">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">지역:</span>
              </div>
              {/* [한글 주석] 모바일 화면에서도 모든 버튼이 한눈에 보이도록 flex-wrap 설정 */}
              <div className="flex flex-wrap gap-1.5">
                {regions.map((region) => (
                  <Button
                    key={region}
                    variant={selectedRegion === region ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedRegion(region)}
                  >
                    {region}
                  </Button>
                ))}
              </div>
              {/* [한글 주석] 전문분야 필터 UI 제거 */}
            </div>
          </div>
        </section>

        {/* Agents List */}
        <section className="py-8">
          {/* [한글 주석] 레이아웃 정렬 통일을 위해 max-w-7xl mx-auto px-4 lg:px-8 규격 적용 */}
          <div className="max-w-7xl mx-auto px-4 lg:px-8">
            {/* Results Header */}
            <div className="flex items-center justify-between mb-6">
              <p className="text-muted-foreground">
                <span className="font-semibold text-foreground">{filteredAgents.length}명</span>의 중개사
              </p>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">정렬:</span>
                {/* [한글 주석] 정렬 필터를 탭이 아닌 select 드롭다운으로 반응성 있게 연동합니다. */}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-background border border-border rounded-md px-2.5 py-1 text-sm font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                >
                  <option value="rating">평점순</option>
                  <option value="listings">등록매물순</option>
                </select>
              </div>
            </div>

            {/* Agents Grid */}
            {filteredAgents.length === 0 ? (
              <div className="text-center py-20 bg-card rounded-2xl border border-border max-w-3xl mx-auto">
                <Building2 className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-foreground mb-1">검색 조건에 맞는 중개사가 없습니다.</h3>
                <p className="text-sm text-muted-foreground">다른 지역 또는 검색어로 다시 시도해 주세요.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredAgents.map((agent) => (
                  <div
                    key={agent.id}
                    className="bg-card rounded-xl border border-border p-5 hover:border-primary/50 hover:shadow-md transition-all flex flex-col justify-between h-full animate-in fade-in duration-300"
                  >
                    <div>
                      {/* [한글 주석] 중개사 프로필 사진 및 정보 (상단 가로 정렬 - 여백 및 갭 축소) */}
                      <div className="flex gap-3 items-start">
                        <div className="relative shrink-0">
                          <Avatar className="h-16 w-16 border-2 border-primary/10 shadow-sm">
                            <AvatarImage src={agent.avatar} />
                            <AvatarFallback className="bg-primary/10 text-primary text-base font-black">
                              {agent.name[0]}
                            </AvatarFallback>
                          </Avatar>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <Link
                              href={`/agents/${agent.id}`}
                              className="text-base font-bold text-foreground hover:text-primary transition-colors truncate block"
                            >
                              {agent.name}
                            </Link>
                            {agent.verified && (
                              <CheckCircle className="h-4 w-4 text-primary shrink-0" />
                            )}
                          </div>
                          <p className="text-sm text-slate-600 font-bold truncate">{agent.company}</p>
                        </div>
                      </div>

                      {/* [한글 주석] 사무소 주소 노출 (주요지역 바로 위로 이동 - 폰트 크기 확대) */}
                      <p className="text-[13px] text-slate-600 mt-2.5 mb-1.5 flex items-center gap-1 truncate" title={agent.location}>
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="font-bold text-slate-800 shrink-0">사무소 주소:</span> {agent.location}
                      </p>

                      {/* [한글 주석] 주요 중개 지역 및 평점 영역 (폰트 크기 확대) */}
                      <div className="flex items-start justify-between gap-3 text-[13px] text-muted-foreground mt-2 border-t border-dashed border-slate-100 pt-2">
                        <span className="flex items-start gap-1 flex-1 min-w-0" title={agent.mainRegions}>
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-primary mt-0.5" />
                          <span className="font-bold text-slate-800 shrink-0">주요지역:</span>
                          <span className="text-slate-700 font-semibold break-words leading-tight">{agent.mainRegions}</span>
                        </span>
                        <span className="flex items-center gap-1 shrink-0 bg-amber-50/80 text-amber-700 px-2 py-0.5 rounded-lg border border-amber-200/50 self-start text-xs font-bold">
                          <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500 shrink-0" />
                          <span className="font-extrabold text-amber-800">{agent.rating}</span>
                          <span className="text-[10px] text-amber-600 font-normal">({agent.reviewCount})</span>
                        </span>
                      </div>

                      {/* [한글 주석] 등록자 소개글 영역 (독립된 카드 패널 패딩 및 마진 축소) */}
                      <div className="mt-3 bg-slate-50/60 p-2.5 rounded-xl border border-slate-100/60">
                        <p className="text-xs sm:text-sm text-slate-500 font-medium line-clamp-2 leading-relaxed min-h-[40px] break-keep">
                          {agent.description}
                        </p>
                      </div>
                    </div>

                    {/* [한글 주석] 매물 수 및 중개사 페이지 버튼 영역 (마진, 패딩, 텍스트 크기 축소) */}
                    <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">등록 매물</span>
                        <span className="text-sm sm:text-base font-extrabold text-primary">{agent.activeListings}개</span>
                      </div>
                      <Link href={`/agents/${agent.id}`} className="shrink-0">
                        <Button size="sm" className="gap-1 h-9 px-4 font-bold text-xs rounded-xl shadow-sm hover:shadow transition-all">
                          중개사 페이지
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* CTA Section */}
        <section className="bg-primary/5 py-12">
          {/* [한글 주석] 레이아웃 정렬 통일을 위해 max-w-7xl mx-auto px-4 lg:px-8 규격 적용 */}
          <div className="max-w-7xl mx-auto px-4 lg:px-8">
            <div className="max-w-3xl mx-auto text-center">
              <h2 className="text-2xl font-bold text-foreground mb-4">
                공인중개사이신가요?
              </h2>
              <p className="text-muted-foreground mb-6">
                공장통에 중개사 회원으로 가입하여 더 많은 고객을 만나보세요. 공인중개사 회원으로 등록하면 <b>중개사 페이지</b>를 생성하여 고객이 중개사의 매물을 쉽게 찾을 수 있고, 고객의 문의 및 공장톡을 통한 채팅 상담을 할 수 있습니다.
              </p>
              <div className="flex justify-center gap-4">
                <Button variant="outline" size="lg" onClick={() => setIsGuideOpen(true)}>
                  자세히 알아보기
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* [한글 주석] 중개사 페이지 개설 단계 및 생성 안내 팝업창 모달 */}
      <Dialog open={isGuideOpen} onOpenChange={setIsGuideOpen}>
        <DialogContent className="w-[92vw] sm:max-w-lg md:max-w-2xl rounded-3xl p-6 md:p-8 bg-card border border-border/80 shadow-2xl">
          <DialogHeader className="text-center pb-2">
            <DialogTitle className="text-xl sm:text-2xl font-extrabold text-foreground flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-primary animate-pulse shrink-0" />
              개별 중개사 페이지 생성 안내
            </DialogTitle>
            <DialogDescription className="text-slate-500 pt-1 text-xs sm:text-sm font-medium">
              아래의 5단계 간편 절차를 진행하시면 중개사님 전용 페이지가 자동으로 활성화됩니다.
            </DialogDescription>
          </DialogHeader>

          {/* Timeline flow: 모바일에서는 세로형 목록, 데스크톱(md)에서는 가로형 타임라인 */}
          <div className="py-6 flex flex-col md:flex-row items-center md:items-start justify-between gap-3 md:gap-2 relative">
            {/* Horizontal progress bar line (desktop only) */}
            <div className="hidden md:block absolute top-[20px] left-[8%] right-[8%] h-0.5 bg-slate-100 -z-10" />

            {/* Step 1 */}
            <div className="flex flex-row md:flex-col items-center gap-3 md:gap-2 text-left md:text-center md:flex-1 w-full md:w-auto">
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-extrabold text-sm shrink-0 shadow-sm">
                1
              </div>
              <div className="flex flex-col md:items-center">
                <p className="font-bold text-sm text-foreground break-keep">회원 가입</p>
                <span className="text-[10px] text-muted-foreground uppercase hidden md:inline-block">Step 1</span>
              </div>
            </div>

            <div className="text-slate-300 font-bold md:rotate-0 rotate-90 text-sm shrink-0 md:mt-2.5">➔</div>

            {/* Step 2 */}
            <div className="flex flex-row md:flex-col items-center gap-3 md:gap-2 text-left md:text-center md:flex-1 w-full md:w-auto">
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-extrabold text-sm shrink-0 shadow-sm">
                2
              </div>
              <div className="flex flex-col md:items-center">
                <p className="font-bold text-sm text-foreground break-keep">마이페이지</p>
                <span className="text-[10px] text-muted-foreground uppercase hidden md:inline-block">Step 2</span>
              </div>
            </div>

            <div className="text-slate-300 font-bold md:rotate-0 rotate-90 text-sm shrink-0 md:mt-2.5">➔</div>

            {/* Step 3 */}
            <div className="flex flex-row md:flex-col items-center gap-3 md:gap-2 text-left md:text-center md:flex-1 w-full md:w-auto">
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-extrabold text-sm shrink-0 shadow-sm">
                3
              </div>
              <div className="flex flex-col md:items-center">
                <p className="font-bold text-sm text-foreground break-keep">나의 계정정보</p>
                <span className="text-[10px] text-muted-foreground uppercase hidden md:inline-block">Step 3</span>
              </div>
            </div>

            <div className="text-slate-300 font-bold md:rotate-0 rotate-90 text-sm shrink-0 md:mt-2.5">➔</div>

            {/* Step 4 */}
            <div className="flex flex-row md:flex-col items-center gap-3 md:gap-2 text-left md:text-center md:flex-1 w-full md:w-auto">
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-extrabold text-sm shrink-0 shadow-sm">
                4
              </div>
              <div className="flex flex-col md:items-center">
                <p className="font-bold text-sm text-foreground break-keep">공인중개사 등록</p>
                <span className="text-[10px] text-muted-foreground uppercase hidden md:inline-block">Step 4</span>
              </div>
            </div>

            <div className="text-slate-300 font-bold md:rotate-0 rotate-90 text-sm shrink-0 md:mt-2.5">➔</div>

            {/* Step 5 */}
            <div className="flex flex-row md:flex-col items-center gap-3 md:gap-2 text-left md:text-center md:flex-1 w-full md:w-auto">
              <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-extrabold text-sm shrink-0 shadow-md">
                5
              </div>
              <div className="flex flex-col md:items-center">
                <p className="font-bold text-sm text-foreground break-keep">정보저장하기</p>
                <span className="text-[10px] text-muted-foreground uppercase hidden md:inline-block">Step 5</span>
              </div>
            </div>
          </div>

          {/* Banner: 모바일에서 줄바꿈이 깨지지 않도록 break-keep 처리 */}
          <div className="p-5 bg-gradient-to-br from-primary/10 to-accent/5 rounded-2xl border border-primary/20 text-center relative overflow-hidden break-keep">
            <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-8 -mt-8 -z-10" />
            <p className="text-primary font-black text-sm sm:text-base md:text-lg flex items-center justify-center gap-1.5 flex-wrap break-keep">
              <CheckCircle className="w-5 h-5 text-primary shrink-0" />
              개별 중개사 페이지가 생성됩니다.
            </p>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-2 leading-relaxed break-keep">
              페이지 개설 시, 중개사님만의 전용 매물 리스트를 별도 노출하고 공장톡(1:1 채팅) 및 비공개 고객 문의를 빠르게 접수할 수 있습니다.
            </p>
          </div>

          <div className="mt-6 flex justify-center">
            <Button
              onClick={() => setIsGuideOpen(false)}
              className="px-10 h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl shadow-lg shadow-primary/25 text-sm"
            >
              확인 완료
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
