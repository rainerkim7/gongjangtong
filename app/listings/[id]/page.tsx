"use client"

import { useState, use, useEffect } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel"
import {
  MapPin,
  Ruler,
  Building2,
  Heart,
  Share2,
  MessageCircle,
  MessageSquare,
  Star,
  Calendar,
  Eye,
  CheckCircle2,
  ChevronLeft,
  Zap,
  Car,
  Droplets,
  Flame,
  FileText,
  AlertCircle,
  Loader2,
  Edit2,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import { AuthModal } from "@/components/auth/auth-modal"
import KakaoMap from "@/components/listings/kakao-map"
import { format } from "date-fns"
import { ko } from "date-fns/locale/ko"
import { formatNumberWithFinanceManwon } from "@/lib/property-utils"
import { formatKoreanAmount } from "@/lib/format"



export default function ListingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const searchParams = useSearchParams()
  const cacheBuster = searchParams.get("u")
  const [listing, setListing] = useState<any | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentUser, setCurrentUser] = useState<any | null>(null)
  const [authModalOpen, setAuthModalOpen] = useState(false)

  // [한글 주석] 썸네일 클릭 시 캐러셀 스크롤 이동 및 썸네일 보더 활성화 피드백을 위한 Embla API 상태 바인딩
  const [api, setApi] = useState<CarouselApi>()
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    if (!api) return

    setCurrent(api.selectedScrollSnap())

    api.on("select", () => {
      setCurrent(api.selectedScrollSnap())
    })
  }, [api])

  const [isFavorite, setIsFavorite] = useState(false)
  const [showContactDialog, setShowContactDialog] = useState(false)
  const [contactMessage, setContactMessage] = useState("")
  const [submitting, setSubmitting] = useState(false)

  // Supabase 클라이언트
  const supabase = createClient()

  // 데이터 조회 로직
  useEffect(() => {
    const initData = async () => {
      setLoading(true)
      try {
        // 1. 현재 사용자 세션 확인
        const { data: { user } } = await supabase.auth.getUser()
        setCurrentUser(user)



        // 3. 실제 DB 매물 조회 (등록 중개인/등록자 유저 데이터 조인)
        const { data: item, error: fetchError } = await supabase
          .from("properties")
          .select(`
            *,
            users:agent_id (
              id,
              name,
              email,
              user_role,
              company_name,
              phone_number,
              hide_phone,
              hide_office_phone,
              office_phone,
              profile_image_url,
              registration_number,
              office_address,
              introduction,
              owner_introduction
            )
          `)
          .eq("id", id)
          .maybeSingle()

        // If there was an error fetching the property, handle it early
        if (fetchError) {
          console.error('Error fetching property:', fetchError);
          toast.error('매물 정보를 불러오는 데 실패했습니다.');
          // Exit early; no valid `item` to process
          return;
        }

        // Debug: inspect fetched user data when the request succeeds
        console.log('Fetched user data:', item.users);

        if (!item) {
          toast.error("매물을 찾을 수 없습니다.")
          router.push("/listings")
          return
        }

        // 4. 조회수(views) 증가 처리 (동시성 안전하게 DB 단일값 업데이트)
        // [한글 주석] 동일한 세션 내에서 매물 상세 페이지를 재방문하거나 새로고침할 때는 조회수가 계속 증가하는 어뷰징을 sessionStorage 플래그로 방지합니다.
        const viewedSessionKey = `viewed_property_${id}`;
        const hasViewedInSession = sessionStorage.getItem(viewedSessionKey);

        if (!hasViewedInSession) {
          await supabase.rpc("increment_property_views", { p_property_id: id });
          sessionStorage.setItem(viewedSessionKey, "true");
          // 로컬 상태의 views도 임시로 동기화해서 실시간 반영되도록 표시
          item.views = (item.views || 0) + 1;
        }

        // 5. 찜(관심 등록) 상태 확인
        if (user) {
          const { data: likeData } = await supabase
            .from("property_likes")
            .select("id")
            .eq("property_id", id)
            .eq("user_id", user.id)
            .maybeSingle()

          setIsFavorite(!!likeData)
        }

        // 6. DB 매물 규격 매핑
        const landAreaNum = Number(item.land_area || 0)
        const landAreaPyung = landAreaNum ? Math.round(landAreaNum * 0.3025) : 0
        const landAreaStr = landAreaPyung > 0 ? `${landAreaPyung}평 (${landAreaNum.toLocaleString()}㎡)` : "-"

        const buildingAreaNum = Number(item.building_area || 0)
        const buildingAreaPyung = buildingAreaNum ? Math.round(buildingAreaNum * 0.3025) : 0
        const buildingAreaStr = buildingAreaPyung > 0 ? `${buildingAreaPyung}평 (${buildingAreaNum.toLocaleString()}㎡)` : "-"

        const totalFloorAreaNum = Number(item.total_floor_area || 0)
        const totalFloorAreaPyung = totalFloorAreaNum ? Math.round(totalFloorAreaNum * 0.3025) : 0
        const totalFloorAreaStr = totalFloorAreaPyung > 0 ? `${totalFloorAreaPyung}평 (${totalFloorAreaNum.toLocaleString()}㎡)` : "-"

        // 지식산업센터 전용 공급/전용면적 및 층위치 데이터 매핑
        const supplyAreaNum = Number(item.supply_area || 0)
        const supplyAreaPyung = supplyAreaNum ? Math.round(supplyAreaNum * 0.3025) : 0
        const supplyAreaStr = supplyAreaPyung > 0 ? `${supplyAreaPyung}평 (${supplyAreaNum.toLocaleString()}㎡)` : "-"

        const privateAreaNum = Number(item.private_area || 0)
        const privateAreaPyung = privateAreaNum ? Math.round(privateAreaNum * 0.3025) : 0
        const privateAreaStr = privateAreaPyung > 0 ? `${privateAreaPyung}평 (${privateAreaNum.toLocaleString()}㎡)` : "-"

        const floorPositionStr = item.floor_position || "-"

        const transactionName = item.transaction_type === "sale" ? "매매" : "임대"

        const typeLabels: Record<string, string> = {
          factory_warehouse: "공장/창고",
          knowledge_industry_center: "지식산업센터",
          factory_site: "공장 부지",
          land: "토지",
          building: "건물"
        }
        const typeName = typeLabels[item.property_type] || "기타"

        let priceStr = ""
        if (item.transaction_type === "rent") {
          const depositStr = item.deposit ? `보증금 ${formatNumberWithFinanceManwon(item.deposit)}만원` : ""
          const rentStr = item.price ? `월 ${formatNumberWithFinanceManwon(item.price)}만원` : ""
          priceStr = depositStr && rentStr ? `${depositStr} / ${rentStr}` : (rentStr || depositStr || "문의")
        } else {
          priceStr = item.price ? `${formatNumberWithFinanceManwon(item.price)}만원` : "문의"
        }

        // 평당가 계산 (만원 단위를 원화 단위 수치로 환산하여 평당가 계산 보장)
        const priceValue = (item.price || 0) * 10000

        let pricePerPyeong = ""
        if (item.transaction_type === "sale" && priceValue > 0 && landAreaPyung > 0) {
          const perPyeong = Math.round((priceValue / landAreaPyung) / 10000)
          pricePerPyeong = `${perPyeong.toLocaleString()}만원/평`
        } else if (item.transaction_type === "rent" && item.price && landAreaPyung > 0) {
          const monthlyVal = item.price // 만원 단위
          const perPyeong = Math.round(monthlyVal / landAreaPyung)
          pricePerPyeong = `월 ${perPyeong.toLocaleString()}만원/평`
        }

        // 시설 현황(features) 동적 구성
        const features = []
        if (item.electricity_capacity) {
          features.push({ icon: Zap, label: "전기", value: item.electricity_capacity })
        }
        if (item.parking_count) {
          features.push({ icon: Car, label: "주차", value: item.parking_count })
        }
        if (item.ceiling_height) {
          features.push({ icon: Building2, label: "층고", value: item.ceiling_height })
        }

        const isNew = item.created_at
          ? (new Date().getTime() - new Date(item.created_at).getTime()) < 7 * 24 * 60 * 60 * 1000
          : false

        // 담당자 정보 매핑 (마이페이지의 사용자 계정 설정을 1순위로 연동하여 정보 정합성 보장)
        const agentName = item.users?.name || item.contact_name || "등록자 정보 없음"
        // [한글 주석] 유저의 실제 역할(user_role === 'REALTOR') 및 매물 설정을 결합하여 중개사 소속 구분 지정
        const isRealtor = item.users ? (item.users.user_role === "REALTOR") : !!item.is_realtor
        const agentCompany = isRealtor ? (item.users?.company_name || "등록 개업중개사") : "개인등록자"
        const agentPhone = item.users?.hide_phone
          ? "비공개 (메일/문의/채팅 이용)"
          : (item.users?.phone_number || item.phone_number || "")
        const officePhone = item.users?.hide_office_phone
          ? "비공개 (메일/문의/채팅 이용)"
          : (item.users?.office_phone || "")
        const agentEmail = item.users?.email || item.email || ""
        const agentImage = item.users?.profile_image_url || "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&h=200&fit=crop"

        const formattedListing = {
          id: item.id,
          propertyNumber: item.property_number || "",
          title: item.title || "제목 없음",
          type: item.property_type,
          typeName,
          transactionType: item.transaction_type,
          transactionName,
          price: priceStr,
          priceValue,
          pricePerPyeong,
          koreanPrice: item.transaction_type === "sale"
            ? (item.price ? formatKoreanAmount(item.price) : "")
            : (item.price || item.deposit
              ? `${item.deposit ? `보증금 ${formatKoreanAmount(item.deposit)}` : ""}${item.deposit && item.price ? " / " : ""}${item.price ? `월 ${formatKoreanAmount(item.price)}` : ""}`
              : ""),
          // [한글 주석] 상세 주소(detailAddress)는 지도 위치 검색 시 배제하기 위해 도로명/지번 주소와 결합하지 않고 분리 저장합니다.
          address: item.address || "",
          detailAddress: item.detail_address || "",
          region: item.region,
          jimok: item.jimok || "-",
          useZone: item.use_zone || "-",
          buildingStructure: item.building_structure || "-",
          roadAccess: item.road_access || "-",
          landArea: landAreaStr,
          buildingArea: buildingAreaStr,
          totalFloorArea: totalFloorAreaStr,
          supplyArea: supplyAreaStr,
          privateArea: privateAreaStr,
          floorPosition: floorPositionStr,
          direction: item.direction || "-",
          officeCount: item.office_count || "-",
          parkingCount: item.parking_count || "-",
          elevatorCount: item.elevator_count || "-",
          electricityCapacity: item.electricity_capacity || "-",
          hoist: item.hoist || "-",
          approvalDate: (() => {
            if (!item.approval_date) return "-";
            const parts = item.approval_date.split("-");
            if (parts.length >= 2) {
              return `${parts[0]}년 ${Number(parts[1])}월`;
            }
            return item.approval_date;
          })(),
          moveInDate: item.move_in_date || "-",
          maintenanceFee: item.maintenance_fee || "없음",
          propertyStatus: item.property_status || "-",
          youtubeUrl: item.youtube_url || "-",
          floors: item.floors || "-",
          ceilingHeight: item.ceiling_height || "-",
          images: (item.images && item.images.length > 0) ? item.images : [
            "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=1200&h=800&fit=crop"
          ],
          description: item.description || "",
          features,
          isNew,
          isPremium: !!item.is_premium,
          views: item.views || 0,
          likes: item.likes || 0,
          createdAt: item.created_at ? format(new Date(item.created_at), "yyyy-MM-dd", { locale: ko }) : "-",
          agent_id: item.agent_id,
          agent: {
            id: item.agent_id || "default",
            name: agentName,
            company: agentCompany,
            image: agentImage,
            phone: agentPhone,
            email: agentEmail,
            isRealtor: isRealtor,
            introduction: item.users?.introduction || "",
            ownerIntroduction: item.users?.owner_introduction || "",
            registrationNumber: item.users?.registration_number || "",
            officePhone: officePhone,
            officeAddress: item.users?.office_address || "",
            verified: true,
          }
        }

        setListing(formattedListing)

      } catch (err: any) {
        console.error("매물 상세 조회 오류:", err)
        toast.error("매물 정보를 불러오는 데 실패했습니다.")
      } finally {
        setLoading(false)
      }
    }

    initData()
  }, [id, cacheBuster])

  // 로그인한 유저가 매물 소유자(등록자)인지 여부 판별 (소유자 본인의 매물인 경우 대화 버튼 비활성화를 위해 사용)
  const isOwner = currentUser && listing && (listing.agent_id === currentUser.id || listing.agent?.id === currentUser.id);

  // 찜하기 버튼 토글 핸들러
  const handleToggleFavorite = async () => {
    if (!currentUser) {
      setAuthModalOpen(true)
      return
    }

    try {
      if (isFavorite) {
        const { error } = await supabase
          .from("property_likes")
          .delete()
          .eq("property_id", listing.id)
          .eq("user_id", currentUser.id)

        if (error) throw error

        await supabase
          .from("properties")
          .update({ likes: Math.max(0, (listing.likes || 0) - 1) })
          .eq("id", listing.id)

        setListing((prev: any) => prev ? { ...prev, likes: Math.max(0, (prev.likes || 0) - 1) } : null)
        setIsFavorite(false)
        toast.success("관심 매물에서 제외되었습니다.")
      } else {
        const { error } = await supabase
          .from("property_likes")
          .insert({
            property_id: listing.id,
            user_id: currentUser.id
          })

        if (error) throw error

        await supabase
          .from("properties")
          .update({ likes: (listing.likes || 0) + 1 })
          .eq("id", listing.id)

        setListing((prev: any) => prev ? { ...prev, likes: (prev.likes || 0) + 1 } : null)
        setIsFavorite(true)
        toast.success("관심 매물로 등록되었습니다.")
      }
    } catch (err: any) {
      toast.error("관심 등록 처리 중 오류가 발생했습니다.")
    }
  }

  // 매물 문의 등록 핸들러
  const handleContact = async () => {
    if (!currentUser) {
      setAuthModalOpen(true)
      return
    }

    if (!contactMessage.trim()) {
      toast.error("문의 내용을 입력하세요.")
      return
    }

    if (listing.agent_id === currentUser.id) {
      toast.error("본인이 등록한 매물에는 문의를 보낼 수 없습니다.")
      return
    }

    setSubmitting(true)
    try {
      const { error } = await supabase
        .from("property_inquiries")
        .insert({
          property_id: listing.id,
          user_id: currentUser.id,
          message: contactMessage.trim()
        })

      if (error) throw error

      toast.success("문의가 성공적으로 전달되었습니다.")
      setShowContactDialog(false)
      setContactMessage("")
    } catch (err: any) {
      // [한글 주석] Supabase 에러 객체는 stringify 시 {} 로 표시되는 경우가 있으므로
      // message, code, details를 명시적으로 꺼내어 콘솔에 출력합니다.
      const errMsg = err?.message || JSON.stringify(err) || "알 수 없는 오류"
      const errCode = err?.code || ""
      const errDetails = err?.details || ""
      console.error("문의 전송 오류:", errMsg, "| code:", errCode, "| details:", errDetails)
      toast.error(`문의 전송에 실패했습니다. (${errMsg})`)
    } finally {
      setSubmitting(false)
    }
  }

  // 공장톡 1:1 대화방 이동 및 개설 핸들러 (비동기 및 포인트 연동 적용)
  const handleChatNavigation = async () => {
    // 1. 로그인 상태 확인 (비로그인인 경우 로그인 모달 표시)
    if (!currentUser) {
      setAuthModalOpen(true)
      return
    }

    // 2. 본인 매물 체크 (자신의 매물에는 1:1 채팅 개설 차단)
    const agentId = listing.agent_id || listing.agent?.id;

    if (currentUser.id === agentId) {
      toast.error("자신의 매물에는 채팅을 시작할 수 없습니다.")
      return
    }

    setSubmitting(true)
    try {
      // 3. 기존에 이미 개설된 채팅방이 있는지 확인
      const { data: existingRoom, error: checkError } = await supabase
        .from("chat_rooms")
        .select("id")
        .eq("property_id", listing.id)
        .eq("buyer_id", currentUser.id)
        .maybeSingle()

      if (checkError) {
        console.error("기존 채팅방 조회 실패 (checkError):", checkError.message || checkError)
      }

      // 이미 채팅방이 존재한다면 추가 개설 없이 기존 대화함으로 이동 (삭제된 경우 복원)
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

      // 4. site_settings에서 포인트 정책(chat_open_cost) 가져오기
      const { data: settings, error: settingsError } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "point_policy")
        .maybeSingle()

      if (settingsError) {
        console.warn("포인트 설정 조회 실패, 기본값으로 대체합니다:", settingsError)
      }

      // 포인트 정책 객체 파싱 (기본값: 100P)
      const chatCost = (settings?.value as any)?.chat_open_cost ?? 100;

      // 5. 대화방 개설 동의 확인창 노출
      if (!window.confirm(`공장톡 대화를 시작하시겠습니까?\n(${chatCost}포인트가 차감됩니다.)`)) {
        return
      }

      // 6. DB open_chat_v2 RPC 함수 호출하여 트랜잭션 수행 (UUID 타입 매물 ID 사용)
      const { data: result, error: rpcError } = await supabase.rpc("open_chat_v2", {
        p_property_id: listing.id,
        p_buyer_id: currentUser.id,
        p_seller_id: agentId,
        p_first_message: `안녕하세요, '${listing.title}' 매물에 대해 상세 문의드립니다.`
      })

      if (rpcError) {
        console.error("채팅방 생성 RPC 오류 (rpcError):", rpcError.message || rpcError)
        throw rpcError
      }

      // RPC 반환 결과 검증 (포인트 부족 등의 문제 처리)
      if (result && !result.success) {
        toast.error(result.error || "대화방 생성에 실패했습니다.")
        return
      }

      toast.success(`${chatCost}포인트가 차감되었습니다. 공장톡 톡 대화방이 개설되었습니다!`)

      // 1:1 메시지가 있는 마이페이지의 공장톡 탭으로 이동
      router.push("/mypage?tab=chat")

    } catch (err: any) {
      console.error("채팅 개설 처리 중 예외 발생:", err)
      toast.error(`채팅 시작 중 오류가 발생했습니다: ${err.message || "알 수 없는 오류"}`)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1 flex flex-col items-center justify-center py-40 bg-muted/10">
          <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
          <p className="text-sm text-muted-foreground font-semibold">매물 정보를 불러오는 중...</p>
        </main>
        <Footer />
      </div>
    )
  }

  if (!listing) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1 flex flex-col items-center justify-center py-40 bg-muted/10">
          <AlertCircle className="h-10 w-10 text-destructive mb-4" />
          <p className="text-sm text-muted-foreground font-semibold">매물 정보를 찾을 수 없습니다.</p>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 pb-24 lg:pb-0">
        {/* Breadcrumb */}
        <div className="border-b bg-muted/30">
          <div className="mx-auto max-w-7xl px-4 py-3 lg:px-8">
            <div className="flex items-center gap-2 text-sm">
              <Link href="/listings" className="text-muted-foreground hover:text-foreground">
                <ChevronLeft className="h-4 w-4 inline" />
                매물 목록
              </Link>
              <span className="text-muted-foreground">/</span>
              <span className="text-foreground">{listing.title}</span>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-6">
              {/* Image Gallery */}
              <Carousel setApi={setApi} className="w-full">
                <CarouselContent>
                  {listing.images.map((image: string, index: number) => (
                    <CarouselItem key={index}>
                      <div className="relative aspect-[16/10] overflow-hidden rounded-xl">
                        <img
                          src={image}
                          alt={`${listing.title} - ${index + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </CarouselItem>
                  ))}
                </CarouselContent>
                <CarouselPrevious className="left-4" />
                <CarouselNext className="right-4" />
              </Carousel>

              {/* Thumbnails */}
              <div className="flex gap-2 overflow-x-auto pb-2">
                {listing.images.map((image: string, index: number) => (
                  <div
                    key={index}
                    onClick={() => api?.scrollTo(index)}
                    className={`relative h-20 w-28 shrink-0 overflow-hidden rounded-lg border-2 cursor-pointer transition-all ${current === index
                      ? "border-primary shadow-sm scale-[1.02]"
                      : "border-transparent hover:border-primary/50"
                      }`}
                  >
                    <img
                      src={image}
                      alt={`Thumbnail ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>

              {/* Title & Info */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {listing.isPremium && (
                        <Badge className="bg-market text-market-foreground">프리미엄</Badge>
                      )}
                      {listing.isNew && <Badge variant="secondary">NEW</Badge>}
                      <Badge variant="outline">{listing.typeName}</Badge>
                      <Badge variant="outline">{listing.transactionName}</Badge>
                      {listing.propertyNumber && (
                        <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20 font-bold border-primary/20 text-sm py-1 px-3.5">
                          매물번호: {listing.propertyNumber}
                        </Badge>
                      )}
                    </div>

                    <span className="h-4 w-px bg-border hidden sm:inline-block" />

                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5" />
                        조회 {listing.views}
                      </span>
                      <span className="flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5" />
                        관심 {listing.likes}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {listing.createdAt}
                      </span>
                    </div>
                  </div>
                  {currentUser && currentUser.id && listing.agent_id && currentUser.id === listing.agent_id && (
                    <Button variant="outline" size="sm" className="h-8 border-blue-200 text-blue-600 hover:bg-blue-50 hover:text-blue-700" asChild>
                      <Link href={`/listings/new?id=${listing.id}`}>
                        <Edit2 className="h-3.5 w-3.5 mr-1.5" />
                        매물 정보 수정
                      </Link>
                    </Button>
                  )}
                </div>
                <h1 className="mt-3 text-2xl font-bold text-foreground lg:text-3xl">
                  {listing.title}
                </h1>
                <div className="mt-2 flex items-center gap-1 text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  {/* [한글 주석] 지도는 도로명/지번 주소로만 검색하되, 화면 텍스트에는 상세 주소를 이어 붙여 온전하게 표기합니다. */}
                  <span>{listing.address}{listing.detailAddress ? ` ${listing.detailAddress}` : ""}</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b pb-4">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-sm text-muted-foreground font-medium">{listing.transactionName}가</span>
                    <span className="text-2xl font-extrabold text-primary">
                      {listing.koreanPrice || listing.price}
                    </span>
                    {listing.pricePerPyeong && (
                      <span className="text-sm text-muted-foreground font-normal">({listing.pricePerPyeong})</span>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-sm">
                    <button
                      onClick={handleToggleFavorite}
                      className="flex items-center gap-1.5 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Heart
                        className={`h-4 w-4 ${isFavorite ? "fill-destructive text-destructive" : ""}`}
                      />
                      <span>관심 등록</span>
                    </button>
                    <button className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors">
                      <Share2 className="h-4 w-4" />
                      <span>공유하기</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <Tabs defaultValue="info" className="w-full">
                <TabsList className="w-full justify-start">
                  <TabsTrigger value="info">상세 정보</TabsTrigger>
                  <TabsTrigger value="map">위치 정보</TabsTrigger>
                </TabsList>

                <TabsContent value="info" className="mt-4">
                  <Card>
                    <CardContent className="p-6">
                      {/* Specs Grid */}
                      <div className="grid grid-cols-2 gap-y-6 gap-x-4 sm:grid-cols-3">
                        <div>
                          <div className="text-sm text-muted-foreground">지목</div>
                          <div className="font-medium">{listing.jimok}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">용도 지역</div>
                          <div className="font-medium">{listing.useZone}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">건물 구조</div>
                          <div className="font-medium">{listing.buildingStructure}</div>
                        </div>
                        {listing.type === "knowledge_industry_center" ? (
                          <>
                            <div>
                              <div className="text-sm text-muted-foreground">공급면적</div>
                              <div className="font-medium">{listing.supplyArea}</div>
                            </div>
                            <div>
                              <div className="text-sm text-muted-foreground">전용면적</div>
                              <div className="font-medium">{listing.privateArea}</div>
                            </div>
                            <div>
                              <div className="text-sm text-muted-foreground">층위치</div>
                              <div className="font-medium">{listing.floorPosition}</div>
                            </div>
                          </>
                        ) : (
                          <>
                            <div>
                              <div className="text-sm text-muted-foreground">대지면적</div>
                              <div className="font-medium">{listing.landArea}</div>
                            </div>
                            <div>
                              <div className="text-sm text-muted-foreground">연면적</div>
                              <div className="font-medium">{listing.totalFloorArea}</div>
                            </div>
                            <div>
                              <div className="text-sm text-muted-foreground">건축면적</div>
                              <div className="font-medium">{listing.buildingArea}</div>
                            </div>
                          </>
                        )}
                        <div>
                          <div className="text-sm text-muted-foreground">도로 접면</div>
                          <div className="font-medium">{listing.roadAccess}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">층수(층)</div>
                          <div className="font-medium">{listing.floors}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">층고</div>
                          <div className="font-medium">{listing.ceilingHeight}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">방향 (주 출입구 기준)</div>
                          <div className="font-medium">{listing.direction}</div>
                        </div>
                        <div>
                          {/* 사무실 수: 사용자의 요청에 따라 주차대수 바로 좌측(앞)에 배치 */}
                          <div className="text-sm text-muted-foreground">사무실 수</div>
                          <div className="font-medium">{listing.officeCount}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">주차대수</div>
                          <div className="font-medium">{listing.parkingCount}</div>
                        </div>
                        <div>
                          {/* 엘리베이터 수: 사용자의 요청에 따라 주차대수 바로 우측에 배치 */}
                          <div className="text-sm text-muted-foreground">엘리베이터</div>
                          <div className="font-medium">{listing.elevatorCount}</div>
                        </div>
                        <div>
                          {/* 전기 용량: 사용자의 요청에 따라 호이스트 바로 좌측(앞)에 배치 */}
                          <div className="text-sm text-muted-foreground">전기 용량(kw)</div>
                          <div className="font-medium">{listing.electricityCapacity}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">호이스트</div>
                          <div className="font-medium">{listing.hoist}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">사용승인 년 월</div>
                          <div className="font-medium">{listing.approvalDate}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">관리비</div>
                          <div className="font-medium">{listing.maintenanceFee || "없음"}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">입주 가능일</div>
                          <div className="font-medium">{listing.moveInDate}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">유튜브 동영상</div>
                          <div className="font-medium">
                            {listing.youtubeUrl && listing.youtubeUrl !== "-" ? (
                              <a
                                href={listing.youtubeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-foreground hover:text-primary hover:underline font-bold text-sm"
                              >
                                <svg className="w-4 h-4 text-red-600 fill-current shrink-0" viewBox="0 0 24 24">
                                  <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.507a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11C4.482 20.455 12 20.455 12 20.455s7.518 0 9.388-.507a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                                </svg>
                                <span>동영상 보기</span>
                              </a>
                            ) : (
                              "-"
                            )}
                          </div>
                        </div>
                      </div>

                      <Separator className="my-6" />

                      {/* Description */}
                      <div>
                        <h3 className="font-semibold text-foreground">상세 설명</h3>
                        <div className="mt-3 whitespace-pre-line text-muted-foreground leading-relaxed">
                          {listing.description}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="map" className="mt-4">
                  <Card>
                    <CardContent className="p-6">
                      <div className="w-full h-[400px]">
                        <KakaoMap
                          address={listing.address}
                          region={listing.region}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>

            {/* Sidebar */}
            <div className="lg:col-span-1">
              <div className="sticky top-24 space-y-4">
                {/* Agent Card */}
                <Card>
                  <CardContent className="p-6">
                    <Link href={`/agents/${listing.agent.id}`} className="flex items-center gap-4">
                      <Avatar className="h-14 w-14 border-2 border-primary shrink-0">
                        <AvatarImage src={listing.agent.image} alt={listing.agent.name} />
                        <AvatarFallback>{listing.agent.name[0]}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        {listing.agent.isRealtor ? (
                          /* [한글 주석] 공인중개사 모드: 이름 + 공인중개사, 평점, 리뷰를 한 줄에 표시 */
                          <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                            <span className="font-semibold text-foreground text-base truncate max-w-[180px]">
                              {listing.agent.name} 공인중개사
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <Star className="h-4 w-4 fill-market text-market" />
                              <span className="text-sm font-medium">{listing.agent.rating}</span>
                              <span className="text-xs text-muted-foreground">({listing.agent.reviews}개 리뷰)</span>
                            </div>
                            {listing.agent.verified && (
                              <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                            )}
                          </div>
                        ) : (
                          /* [한글 주석] 개인등록자 모드: 이름, 평점, 리뷰를 한 줄에 표시 (개인등록자 문구 삭제) */
                          <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                            <span className="font-semibold text-foreground text-base truncate max-w-[120px]">
                              {listing.agent.name}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <Star className="h-4 w-4 fill-market text-market" />
                              <span className="text-sm font-medium">{listing.agent.rating}</span>
                              <span className="text-xs text-muted-foreground">({listing.agent.reviews}개 리뷰)</span>
                            </div>
                            {listing.agent.verified && (
                              <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                            )}
                          </div>
                        )}
                      </div>
                    </Link>

                    <Separator className="my-4" />

                    {/* 마이페이지 계정정보에서 등록된 정보를 표시 */}
                    <div className="space-y-2 text-sm">
                      {listing.agent.isRealtor ? (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">상호명</span>
                            <span className="font-medium">{listing.agent.company}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">중개사 등록번호</span>
                            <span className="font-medium">{listing.agent.registrationNumber}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">중개사무소 주소</span>
                            <span className="font-medium">{listing.agent.officeAddress}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">전화번호(대표)</span>
                            <span className="font-medium">{listing.agent.phone}</span>
                          </div>
                          {listing.agent.officePhone && (
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground">사무소 전화번호</span>
                              <span className="font-medium">{listing.agent.officePhone}</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">구분</span>
                            {/* [한글 주석] '일반사용자' 명칭을 '개인등록자'로 변경 */}
                            <span className="font-medium">개인등록자</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">이름</span>
                            <span className="font-medium">{listing.agent.name}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">이메일</span>
                            <span className="font-medium">{listing.agent.email || "-"}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">전화번호</span>
                            <span className="font-medium">{listing.agent.phone || "-"}</span>
                          </div>
                        </>
                      )}
                      {listing.agent.ownerIntroduction && (
                        <div className="pt-2 border-t border-border/50">
                          <p className="text-muted-foreground text-xs leading-relaxed whitespace-pre-line">
                            {listing.agent.ownerIntroduction}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* [한글 주석] 문의하기 및 공장톡 대화 버튼을 등록자 요약 카드 내로 통합 */}
                    <div className="mt-4 space-y-2">
                      {/* 문의하기 버튼 */}
                      <Dialog open={showContactDialog} onOpenChange={setShowContactDialog}>
                        <DialogTrigger asChild>
                          <Button
                            variant="outline"
                            disabled={isOwner}
                            className="w-full disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <MessageCircle className="h-4 w-4 mr-2" />
                            문의하기
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>매물 문의하기</DialogTitle>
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
                            <Button onClick={handleContact} disabled={!contactMessage}>
                              문의 보내기
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>

                      {/* 공장톡 대화방 연결 버튼 (기본 outline 형태, 마우스 호버 시 초록색 테마 적용, 본인 매물은 비활성화) */}
                      <Button
                        variant="outline"
                        disabled={isOwner}
                        onClick={handleChatNavigation}
                        className="w-full hover:bg-[#00C73C] hover:text-white hover:border-[#00C73C] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <MessageSquare className="h-4 w-4 mr-2 text-[#00C73C]" />
                        공장톡 대화
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* [한글 주석] 중개사 페이지 보기 버튼을 카드 밖으로 분리하여 안전 거래 안내 위에 배치 (가로폭 50% 및 우측 정렬) */}
                {listing.agent.isRealtor && (
                  <Button variant="outline" className="w-1/2 ml-auto font-bold h-11 shadow-sm block text-center" asChild>
                    <Link href={`/agents/${listing.agent.id}`}>
                      중개사 페이지 보기
                    </Link>
                  </Button>
                )}

                {/* Safety Notice */}
                <Card className="border-primary/20 bg-primary/5">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <div className="font-medium text-primary">안전 거래 안내</div>
                        <p className="mt-1 text-muted-foreground">
                          공장통에서 인증된 중개사와 안전하게 거래하세요.
                          모든 매물은 등록 전 검증을 거칩니다.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* 모바일 기기용 하단 Sticky CTA 바 (lg 화면 이상에서는 숨김) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t bg-background/95 backdrop-blur-md p-4 pb-safe shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
        <div className="mx-auto flex max-w-7xl items-center gap-2">
          {currentUser && currentUser.id && listing.agent_id && currentUser.id === listing.agent_id ? (
            <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold h-11" asChild>
              <Link href={`/listings/new?id=${listing.id}`}>
                <Edit2 className="h-4 w-4 mr-2" />
                매물 정보 수정하기
              </Link>
            </Button>
          ) : (
            <>
              {/* 문의하기 버튼 (5:5 배치를 위해 flex-1 및 높이 지정) */}
              <Button variant="outline" className="flex-1 h-11" onClick={() => setShowContactDialog(true)}>
                <MessageCircle className="h-4 w-4 mr-1.5" />
                문의하기
              </Button>
              {/* 모바일용 공장톡 대화 버튼 (기본 outline 형태, 마우스 호버 시 초록색 테마 적용, 본인 매물은 비활성화) */}
              <Button
                variant="outline"
                disabled={isOwner}
                onClick={handleChatNavigation}
                className="flex-1 h-11 hover:bg-[#00C73C] hover:text-white hover:border-[#00C73C] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <MessageSquare className="h-4 w-4 mr-1.5 text-[#00C73C]" />
                공장톡 대화
              </Button>
            </>
          )}
        </div>
      </div>

      <AuthModal
        open={authModalOpen}
        onOpenChange={setAuthModalOpen}
      />
      <Footer />
    </div>
  )
}
