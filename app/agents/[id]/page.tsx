"use client"

import { useState, useEffect, use } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Progress } from "@/components/ui/progress"
import { createClient } from "@/lib/supabase/client"
import { formatNumberWithFinanceManwon } from "@/lib/property-utils"
import { formatKoreanAmount } from "@/lib/format"
import { toast } from "sonner"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { AuthModal } from "@/components/auth/auth-modal"
import {
  Star,
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  Building2,
  CheckCircle2,
  Clock,
  ThumbsUp,
  Eye,
  Award,
  Briefcase,
  Video,
  Loader2,
  ArrowLeft,
  MessageSquare,
} from "lucide-react"

export default function AgentProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [reviewsModalOpen, setReviewsModalOpen] = useState(false)

  // [한글 주석] 상세 페이지를 위한 실제 DB 데이터 상태 관리
  const [agent, setAgent] = useState<any>(null)
  const [listings, setListings] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")

  // [한글 주석] 문의하기 및 공장톡 대화방 개설 상태 관리 추가
  const [currentUser, setCurrentUser] = useState<any | null>(null)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [showContactDialog, setShowContactDialog] = useState(false)
  const [contactMessage, setContactMessage] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const supabase = createClient()

  // [한글 주석] 중개사 ID 기반 데이터 조회 및 매물 목록 조회
  useEffect(() => {
    if (!id) return

    const fetchAgentDetail = async () => {
      setIsLoading(true)
      try {
        // [한글 주석] 1. 현재 사용자 세션 확인
        const { data: { user } } = await supabase.auth.getUser()
        setCurrentUser(user)

        // 2. users 테이블에서 user_role = 'REALTOR' 이고 id가 일치하는 유저 데이터 단일 조회
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("*")
          .eq("id", id)
          .eq("user_role", "REALTOR")
          .maybeSingle()

        if (userError) throw userError

        if (!userData) {
          setErrorMsg("해당 공인중개사를 찾을 수 없거나 중개사 회원이 아닙니다.")
          setIsLoading(false)
          return
        }

        // 3. properties 테이블에서 agent_id가 중개사 id인 매물 목록 조회
        const { data: propsData, error: propsError } = await supabase
          .from("properties")
          .select("*")
          .eq("agent_id", id)
          .order("created_at", { ascending: false })

        if (propsError) throw propsError

        setAgent(userData)
        setListings(propsData || [])
      } catch (err: any) {
        console.error("중개사 상세 정보 조회 중 오류:", err.message || err)
        setErrorMsg("정보를 불러오는 도중 오류가 발생했습니다.")
      } finally {
        setIsLoading(false)
      }
    }

    fetchAgentDetail()
  }, [id, supabase])

  // [한글 주석] 로그인한 유저가 해당 중개사 본인인지 여부 판별
  const isOwner = currentUser && agent && (currentUser.id === agent.id)

  // [한글 주석] 중개사 문의 등록 핸들러 (중개사의 가장 최근 매물 정보를 기준으로 연결)
  const handleContact = async () => {
    if (!currentUser) {
      setAuthModalOpen(true)
      return
    }

    if (!contactMessage.trim()) {
      toast.error("문의 내용을 입력하세요.")
      return
    }

    if (agent.id === currentUser.id) {
      toast.error("본인에게는 문의를 보낼 수 없습니다.")
      return
    }

    if (!listings || listings.length === 0) {
      toast.error("등록된 매물이 없는 중개사에게는 문의를 보낼 수 없습니다.")
      return
    }

    const primaryProperty = listings[0]

    setSubmitting(true)
    try {
      const { error } = await supabase
        .from("property_inquiries")
        .insert({
          property_id: primaryProperty.id,
          user_id: currentUser.id,
          message: contactMessage.trim()
        })

      if (error) throw error

      toast.success("문의가 성공적으로 전달되었습니다.")
      setShowContactDialog(false)
      setContactMessage("")
    } catch (err: any) {
      const errMsg = err?.message || JSON.stringify(err) || "알 수 없는 오류"
      console.error("문의 전송 오류:", errMsg)
      toast.error(`문의 전송에 실패했습니다. (${errMsg})`)
    } finally {
      setSubmitting(false)
    }
  }

  // [한글 주석] 공장톡 1:1 대화방 이동 및 개설 핸들러 (포인트 연동)
  const handleChatNavigation = async () => {
    if (!currentUser) {
      setAuthModalOpen(true)
      return
    }

    if (currentUser.id === agent.id) {
      toast.error("자신과는 채팅을 시작할 수 없습니다.")
      return
    }

    if (!listings || listings.length === 0) {
      toast.error("등록된 매물이 없는 중개사와는 채팅을 시작할 수 없습니다.")
      return
    }

    const primaryProperty = listings[0]

    setSubmitting(true)
    try {
      const { data: existingRoom, error: checkError } = await supabase
        .from("chat_rooms")
        .select("id")
        .eq("property_id", primaryProperty.id)
        .eq("buyer_id", currentUser.id)
        .maybeSingle()

      if (checkError) {
        console.error("기존 채팅방 조회 실패:", checkError.message || checkError)
      }

      if (existingRoom) {
        // [한글 주석] 기존 방이 있으나 구매자가 삭제(숨김)했던 상태라면 buyer_deleted_at을 리셋(NULL)합니다.
        await supabase
          .from("chat_rooms")
          .update({ buyer_deleted_at: null })
          .eq("id", existingRoom.id);

        toast.info("기존 대화방으로 이동합니다.")
        router.push("/mypage?tab=chat")
        return
      }

      const { data: settings, error: settingsError } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "point_policy")
        .maybeSingle()

      if (settingsError) {
        console.warn("포인트 설정 조회 실패:", settingsError)
      }

      const chatCost = (settings?.value as any)?.chat_open_cost ?? 100

      if (!window.confirm(`공장톡 대화를 시작하시겠습니까?\n(${chatCost}포인트가 차감됩니다.)`)) {
        return
      }

      const { data: result, error: rpcError } = await supabase.rpc("open_chat_v2", {
        p_property_id: primaryProperty.id,
        p_buyer_id: currentUser.id,
        p_seller_id: agent.id,
        p_first_message: `안녕하세요, 중개사 페이지를 통해 문의드립니다.`
      })

      if (rpcError) {
        console.error("채팅방 생성 RPC 오류:", rpcError.message || rpcError)
        throw rpcError
      }

      if (result && !result.success) {
        toast.error(result.error || "대화방 생성에 실패했습니다.")
        return
      }

      toast.success(`${chatCost}포인트가 차감되었습니다. 공장톡 대화방이 개설되었습니다!`)
      router.push("/mypage?tab=chat")
    } catch (err: any) {
      console.error("채팅 개설 중 예외 발생:", err)
      toast.error(`채팅 시작 중 오류가 발생했습니다: ${err.message || "알 수 없는 오류"}`)
    } finally {
      setSubmitting(false)
    }
  }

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

  // [한글 주석] 데이터 로딩 뷰
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <main className="flex-1 flex flex-col justify-center items-center py-20">
          <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
          <p className="text-muted-foreground animate-pulse font-medium">중개사 프로필 정보를 조회 중입니다...</p>
        </main>
        <Footer />
      </div>
    )
  }

  // [한글 주석] 에러 뷰 (존재하지 않는 ID 등)
  if (errorMsg || !agent) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <main className="flex-1 flex flex-col justify-center items-center py-20 px-4">
          <div className="max-w-md w-full bg-card p-8 rounded-2xl border border-border text-center">
            <Building2 className="w-16 h-16 text-muted-foreground/40 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-foreground mb-2">중개사 정보 오류</h3>
            <p className="text-muted-foreground mb-6">{errorMsg || "정보를 불러올 수 없습니다."}</p>
            <Link href="/agents">
              <Button className="w-full gap-2">
                <ArrowLeft className="w-4 h-4" /> 중개사 목록으로 이동
              </Button>
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  // [한글 주석] DB에 없는 항목들은 ID 해시값을 활용해 고유한 더미 지표를 생성합니다.
  const numHash = agent.id.split("").reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0)
  const rating = (4.5 + (numHash % 5) * 0.1).toFixed(1)
  const verified = !!agent.registration_number

  const specialtiesList = getSpecialties(agent.introduction)
  const mockCoverImage = "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1600&h=400&fit=crop"
  const mockAvatar = agent.profile_image_url || "/placeholder.svg"

  // [한글 주석] 담당 지역 동적 생성 (주소 기반)
  const regionBadge = agent.office_address
    ? agent.office_address.split(" ").slice(0, 2).join(" ")
    : "경기 시흥"

  const mockReviews = [
    {
      id: "1",
      author: "이OO",
      rating: 5,
      date: "2024-01-15",
      content: "산업용 공장 매입 과정에서 매우 만족스러운 도움을 받았습니다. 전문적인 컨설팅과 정직한 안내가 인상 깊었습니다.",
      helpful: 12,
    },
    {
      id: "2",
      author: "박OO",
      rating: 5,
      date: "2024-01-10",
      content: "창고 임대를 진행했는데, 복잡한 임대 조건 협상을 꼼꼼하게 중개해 주셔서 성공적으로 입주할 수 있었습니다.",
      helpful: 8,
    },
  ]

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        {/* Cover Image */}
        <div className="relative h-48 lg:h-64">
          <img
            src={mockCoverImage}
            alt="Cover"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
        </div>

        {/* Profile Header */}
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="relative -mt-16 flex flex-col gap-6 lg:flex-row lg:items-end lg:-mt-20">
            {/* Avatar */}
            <Avatar className="h-32 w-32 border-4 border-background shadow-xl lg:h-40 lg:w-40">
              <AvatarImage src={mockAvatar} className="object-cover" />
              <AvatarFallback className="text-4xl font-bold bg-primary/10 text-primary">
                {agent.name[0]}
              </AvatarFallback>
            </Avatar>

            {/* Info */}
            <div className="flex-1 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-foreground lg:text-3xl">
                  {agent.name} 공인중개사
                </h1>
                {verified && (
                  <Badge className="bg-success text-success-foreground">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    인증됨
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-muted-foreground font-semibold">{agent.company_name || "정왕공인중개사사무소"}</p>

              {/* [한글 주석] 평점 및 리뷰 수 클릭 시 Dialog 모달이 열리도록 변경 */}
              <Dialog open={reviewsModalOpen} onOpenChange={setReviewsModalOpen}>
                <DialogTrigger asChild>
                  <button className="mt-3 flex flex-wrap items-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors cursor-pointer group">
                    <Star className="h-4 w-4 fill-market text-market group-hover:scale-110 transition-transform" />
                    <span className="font-medium text-foreground group-hover:underline">{rating}</span>
                    <span className="group-hover:underline">({mockReviews.length}개 리뷰)</span>
                  </button>
                </DialogTrigger>
                <DialogContent className="max-w-lg w-full max-h-[85vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="text-xl font-bold">{agent.name} 중개사 리뷰</DialogTitle>
                    <DialogDescription>
                      중개사를 이용한 고객들의 솔직한 후기입니다.
                    </DialogDescription>
                  </DialogHeader>

                  {/* [한글 주석] 평점 요약 통계 영역 */}
                  <div className="bg-muted/30 p-4 rounded-xl flex items-center justify-between gap-4 my-2 border border-border">
                    <div className="text-center flex-1">
                      <div className="text-3xl font-extrabold text-foreground">{rating}</div>
                      <div className="flex justify-center my-1">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-4 w-4 ${i < Math.round(Number(rating)) ? "fill-market text-market" : "text-muted-foreground/30"}`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-muted-foreground">총 {mockReviews.length}건의 평점</span>
                    </div>

                    <div className="flex-[2] space-y-1 text-xs text-muted-foreground border-l border-border/80 pl-4">
                      <div className="flex items-center gap-2">
                        <span>5점</span>
                        <Progress value={100} className="h-1.5 flex-1" />
                        <span className="w-6 text-right">2건</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span>4점</span>
                        <Progress value={0} className="h-1.5 flex-1" />
                        <span className="w-6 text-right">0건</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span>3점</span>
                        <Progress value={0} className="h-1.5 flex-1" />
                        <span className="w-6 text-right">0건</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span>2점</span>
                        <Progress value={0} className="h-1.5 flex-1" />
                        <span className="w-6 text-right">0건</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span>1점</span>
                        <Progress value={0} className="h-1.5 flex-1" />
                        <span className="w-6 text-right">0건</span>
                      </div>
                    </div>
                  </div>

                  {/* [한글 주석] 모달 내부 리뷰 리스트 */}
                  <div className="space-y-3 mt-4">
                    {mockReviews.map((review) => (
                      <div key={review.id} className="p-4 rounded-xl border border-border bg-card shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="font-semibold text-foreground text-sm">{review.author}</div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <div className="flex">
                                {Array.from({ length: 5 }).map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`h-3.5 w-3.5 ${i < review.rating ? "fill-market text-market" : "text-muted-foreground/30"}`}
                                  />
                                ))}
                              </div>
                              <span className="text-xs text-muted-foreground">{review.date}</span>
                            </div>
                          </div>
                        </div>
                        <p className="mt-2.5 text-muted-foreground leading-relaxed text-sm whitespace-pre-wrap font-medium">
                          {review.content}
                        </p>
                        <div className="mt-2.5 flex items-center gap-2">
                          <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground font-semibold px-2 hover:bg-muted/80">
                            <ThumbsUp className="h-3 w-3 mr-1" />
                            도움돼요 ({review.helpful})
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {/* Actions */}
            <div className="flex gap-2 pb-4">
              {/* 문의하기 */}
              <Dialog open={showContactDialog} onOpenChange={setShowContactDialog}>
                <DialogTrigger asChild>
                  <Button variant="outline" disabled={isOwner} className="font-bold">
                    <MessageCircle className="h-4 w-4 mr-2" />
                    문의하기
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>중개사 문의하기</DialogTitle>
                    <DialogDescription>
                      궁금한 점을 문의해 주세요. 중개사가 빠르게 답변드립니다.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <Textarea
                      placeholder="문의 내용을 입력하세요"
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      rows={5}
                    />
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setShowContactDialog(false)}>
                      취소
                    </Button>
                    <Button onClick={handleContact} disabled={!contactMessage || submitting}>
                      문의 보내기
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* 공장톡 대화 */}
              <Button
                variant="outline"
                disabled={isOwner || submitting}
                onClick={handleChatNavigation}
                className="font-bold hover:bg-[#00C73C] hover:text-white hover:border-[#00C73C] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <MessageSquare className="h-4 w-4 mr-2" />
                공장톡 대화
              </Button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 space-y-6">
          {/* [한글 주석] 연락처, 소개, 자격/인증 3단 그리드 레이아웃 (동일 높이 통일 디자인) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-2">
            {/* 연락처 */}
            <Card className="h-full flex flex-col shadow-sm">
              <CardHeader className="pb-0" style={{ paddingBottom: "0px" }}>
                <CardTitle className="text-lg">연락처</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 space-y-3 pt-2" style={{ paddingTop: "0px" }}>
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground leading-none">전화번호(대표)</span>
                    <span className="text-sm font-medium text-muted-foreground mt-1">
                      {agent.hide_phone 
                        ? "비공개 (메일/문의/채팅 이용)" 
                        : (agent.phone_number || "연락처 정보 없음")}
                    </span>
                  </div>
                </div>
                {agent.office_phone && (
                  <div className="flex items-center gap-3">
                    <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="flex flex-col">
                      <span className="text-[11px] text-muted-foreground leading-none">사무소 전화번호</span>
                      <span className="text-sm font-medium text-muted-foreground mt-1">
                        {agent.hide_office_phone 
                          ? "비공개 (메일/문의/채팅 이용)" 
                          : agent.office_phone}
                      </span>
                    </div>
                  </div>
                )}
                {agent.email && (
                  <div className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm font-medium text-muted-foreground">{agent.email}</span>
                  </div>
                )}
                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  <span className="text-sm font-medium text-muted-foreground">
                    {agent.office_address || "사무소 주소 정보 없음"}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* 소개 */}
            <Card className="h-full flex flex-col shadow-sm">
              <CardHeader className="pb-0" style={{ paddingBottom: "0px" }}>
                <CardTitle className="text-lg">소개</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 pt-2" style={{ paddingTop: "0px" }}>
                <p className="text-muted-foreground leading-relaxed text-sm font-medium whitespace-pre-wrap">
                  {agent.introduction || "등록된 소개글이 없습니다."}
                </p>
              </CardContent>
            </Card>

            {/* 자격 및 인증 */}
            <Card className="h-full flex flex-col shadow-sm">
              <CardHeader className="pb-0" style={{ paddingBottom: "0px" }}>
                <CardTitle className="text-lg">자격 및 인증</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 pt-2" style={{ paddingTop: "0px" }}>
                <ul className="space-y-3">
                  {agent.registration_number && (
                    <li className="flex items-start gap-2 text-sm text-muted-foreground font-medium">
                      <Award className="h-4 w-4 text-market shrink-0 mt-0.5" />
                      <span>개설등록번호: {agent.registration_number}</span>
                    </li>
                  )}
                  {agent.careers ? (
                    agent.careers
                      .split("\n")
                      .filter((line: string) => line.trim())
                      .map((line: string, index: number) => (
                        <li key={index} className="flex items-start gap-2 text-sm text-muted-foreground font-medium">
                          <Award className="h-4 w-4 text-market shrink-0 mt-0.5" />
                          <span>{line.trim()}</span>
                        </li>
                      ))
                  ) : (
                    <>
                      <li className="flex items-start gap-2 text-sm text-muted-foreground font-medium">
                        <Award className="h-4 w-4 text-market shrink-0 mt-0.5" />
                        <span>공인중개사 자격증</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-muted-foreground font-medium">
                        <Award className="h-4 w-4 text-market shrink-0 mt-0.5" />
                        <span>산업용 부동산 컨설팅 수료</span>
                      </li>
                    </>
                  )}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* [한글 주석] 등록 매물 영역 (기존의 Tabs를 걷어내고 바로 렌더링되도록 수정) */}
          <div className="w-full space-y-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <h2 className="text-xl font-bold text-foreground">
                등록 매물 <span className="text-primary">({listings.length})</span>
              </h2>
            </div>

            {listings.length === 0 ? (
              <div className="text-center py-12 bg-card border border-border rounded-xl">
                <Building2 className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
                <p className="text-muted-foreground text-sm font-semibold">현재 등록된 매물이 없습니다.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {listings.map((listing) => (
                  <Link key={listing.id} href={`/listings/${listing.id}`}>
                    <Card className="group overflow-hidden transition-all hover:shadow-lg flex flex-col h-full">
                      <div className="relative aspect-[4/3] overflow-hidden shrink-0">
                        <img
                          src={listing.images && listing.images.length > 0 ? listing.images[0] : "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=600&fit=crop"}
                          alt={listing.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                        {listing.is_featured && (
                          <Badge className="absolute left-3 top-3 bg-market text-market-foreground shadow-sm">
                            추천매물
                          </Badge>
                        )}
                        <div className="absolute bottom-3 left-3">
                          <div className="text-xl font-bold text-white">
                            {listing.transaction_type === 'rent'
                              ? `${listing.deposit ? `보증금 ${formatKoreanAmount(listing.deposit)}` : ""}${listing.deposit && listing.price ? " / " : ""}${listing.price ? `월 ${formatKoreanAmount(listing.price)}` : ""}`
                              : (listing.price ? formatKoreanAmount(listing.price) : "문의")}
                          </div>
                        </div>
                      </div>
                      <CardContent className="p-4 flex flex-col flex-1 justify-between">
                        <div>
                          {listing.property_number && (
                            <div className="text-xs text-muted-foreground mb-1.5 font-medium">
                              매물번호 {listing.property_number}
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs font-bold">
                              {listing.property_type === 'factory_warehouse' ? '공장/창고' :
                                listing.property_type === 'knowledge_industry_center' ? '지식산업센터' :
                                  listing.property_type === 'factory_site' ? '공장부지' :
                                    listing.property_type === 'land' ? '토지' :
                                      listing.property_type === 'building' ? '건물' : '매물'}
                            </Badge>
                            <Badge variant="outline" className="text-xs font-bold">
                              {listing.transaction_type === 'rent' ? '임대' : '매매'}
                            </Badge>
                          </div>
                          <h3 className="mt-2 font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                            {listing.title}
                          </h3>
                          <div className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="line-clamp-1">{listing.address}</span>
                          </div>
                        </div>
                        <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground font-semibold">
                          <span>대지: {listing.land_area ? Math.round(Number(listing.land_area) * 0.3025) : 0}평</span>
                          <span className="flex items-center gap-1">
                            <Eye className="h-3 w-3" />
                            {(listing.views || 0).toLocaleString()}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <AuthModal
        open={authModalOpen}
        onOpenChange={setAuthModalOpen}
      />
      <Footer />
    </div>
  )
}
