"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { compressImage } from "@/lib/image-utils"
import Link from "next/link"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  ChevronLeft,
  ChevronRight,
  Upload,
  X,
  Image as ImageIcon,
  MapPin,
  Map,
  Building,
  Building2,
  Factory,
  Warehouse,
  LandPlot,
  Zap,
  Droplets,
  Flame,
  Car,
  FileText,
  AlertCircle,
  CheckCircle2,
  Lock,
  CreditCard,
  Calendar,
  Wallet,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { AuthModal } from "@/components/auth/auth-modal"
import Script from "next/script"
import { createPropertyAction, updatePropertyAction } from "@/actions/property"
import { formatKoreanAmount } from "@/lib/format"
import {
  REGIONS_FORM,
  DISTRICTS_FORM,
  REGION_KO_TO_EN,
  JIMOKS,
  USE_ZONES,
  BUILDING_STRUCTURES,
  ROAD_ACCESSES,
  DIRECTIONS,
} from "@/lib/constants"

const steps = [
  { id: 1, name: "기본 정보" },
  { id: 2, name: "상세 정보" },
  { id: 3, name: "사진 등록" },
  { id: 4, name: "결제 확인" },
  { id: 5, name: "등록 완료" },
]

const propertyTypes = [
  { value: "factory_warehouse", label: "공장 창고", icon: Factory, description: "제조업용 공장 및 물류 창고" },
  { value: "knowledge_industry_center", label: "지식산업센터", icon: Building2, description: "지식산업센터 및 사무실" },
  { value: "factory_site", label: "공장 부지", icon: LandPlot, description: "공장 및 창고 건축용 부지" },
  { value: "land", label: "토지", icon: Map, description: "도시, 비도시의 일반 토지" },
  { value: "building", label: "건물", icon: Building, description: "상업, 업무용 건물" },
]


function NewListingPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams.get("id")
  const isEditMode = !!editId

  const [currentStep, setCurrentStep] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // [한글 주석] 마이페이지 필수 계정정보가 모두 등록되었는지 체크하는 상태 및 안내 모달 팝업 오픈 상태 추가
  const [isAccountConfigured, setIsAccountConfigured] = useState<boolean | null>(null)
  const [accountModalOpen, setAccountModalOpen] = useState(false)
  // [한글 주석] 플랫폼 정책 및 회원 정보를 바탕으로 계산된 기본 게시 기간(디폴트 값)을 기억하는 상태
  const [defaultDuration, setDefaultDuration] = useState<number>(3)
  // ─────────────────────────────────────────────
  // 면적 단위 관리 및 환산 관련 상태 및 함수
  // ─────────────────────────────────────────────
  // 각 면적 필드의 현재 단위 상태 관리 (기본값: ㎡)
  const [landAreaUnit, setLandAreaUnit] = useState<"평" | "㎡">("㎡")
  const [buildingAreaUnit, setBuildingAreaUnit] = useState<"평" | "㎡">("㎡")
  const [totalFloorAreaUnit, setTotalFloorAreaUnit] = useState<"평" | "㎡">("㎡")
  // 지식산업센터 전용 공급/전용면적 단위 상태 추가 (기본값: ㎡)
  const [supplyAreaUnit, setSupplyAreaUnit] = useState<"평" | "㎡">("㎡")
  const [privateAreaUnit, setPrivateAreaUnit] = useState<"평" | "㎡">("㎡")

  // 단위 변환 유틸리티 함수 (소수점 둘째 자리까지 반올림)
  // - 1평 = 3.305785㎡
  // - 1㎡ = 0.3025평
  const convertArea = (value: string, fromUnit: "평" | "㎡", toUnit: "평" | "㎡"): string => {
    if (!value) return ""
    const num = parseFloat(value)
    if (isNaN(num)) return value
    if (fromUnit === "평" && toUnit === "㎡") {
      return (Math.round(num * 3.305785 * 100) / 100).toString()
    } else if (fromUnit === "㎡" && toUnit === "평") {
      return (Math.round(num * 0.3025 * 100) / 100).toString()
    }
    return value
  }

  // 카카오(Daum) 우편번호 서비스 팝업 실행 및 행정구역(지역/시군구) 자동 매핑 핸들러
  const handleAddressSearch = () => {
    if (typeof window !== "undefined" && (window as any).daum) {
      new (window as any).daum.Postcode({
        oncomplete: function (data: any) {
          // 도로명 주소 또는 지번 주소 중 선택된 최종 주소 적용
          const fullAddress = data.roadAddress || data.jibunAddress

          // data.sido 앞 두 글자로 영문 지역 코드 획득 (예: "경기도" -> "경기" -> "gyeonggi")
          // [한글 주석] REGION_KO_TO_EN 상수 활용으로 중복 매핑 제거
          const sidoKey = data.sido.substring(0, 2)
          const mappedRegion = REGION_KO_TO_EN[sidoKey] || ""

          // 주소 완성 및 추출한 행정구역 정보(시도, 시군구) 드롭다운 상태 자동 동기화
          setFormData((prev: any) => ({
            ...prev,
            address: fullAddress,
            region: mappedRegion || prev.region,
            district: data.sigungu || prev.district
          }))
        }
      }).open()
    } else {
      alert("주소 검색 서비스가 로드되는 중입니다. 잠시 후 다시 시도해 주세요.")
    }
  }

  // [한글 주석] 직접 수동 입력한 주소로부터 시/도(region 영문코드) 및 시/군/구(district)를 실시간 매칭하는 함수
  const parseAddressToRegionDistrict = (addressText: string) => {
    // [한글 주석] "충청북도" -> "충북", "경상남도" -> "경남" 등 풀네임 도 명칭을 데이터 상수인 2글자 축약어로 보정(정규화)함
    const cleanAddr = addressText
      .trim()
      .replace("충청북도", "충북")
      .replace("충청남도", "충남")
      .replace("전라북도", "전북")
      .replace("전라남도", "전남")
      .replace("경상북도", "경북")
      .replace("경상남도", "경남")

    if (!cleanAddr) {
      setFormData((prev: any) => ({ ...prev, region: "", district: "" }))
      return
    }

    let detectedRegion = ""
    let detectedDistrict = ""

    // 1. 시/도 매칭 (REGION_KO_TO_EN의 한국어 키를 순회하며 입력 주소에 포함되어 있는지 탐색)
    // 예: "서울", "경기", "인천", "부산", "세종" 등 앞 2글자 매칭 방식
    for (const koRegion of Object.keys(REGION_KO_TO_EN)) {
      if (cleanAddr.includes(koRegion)) {
        detectedRegion = REGION_KO_TO_EN[koRegion]
        break
      }
    }

    // 2. 시/군/구 매칭 (매칭된 시/도 하위의 시군구 목록 중 포함된 단어가 있는지 탐색)
    if (detectedRegion && DISTRICTS_FORM[detectedRegion]) {
      for (const dist of DISTRICTS_FORM[detectedRegion]) {
        if (cleanAddr.includes(dist)) {
          detectedDistrict = dist
          break
        }
      }
    }

    // [한글 주석] 추출된 영문 region과 한글 district 상태를 폼 상태에 동기화
    setFormData((prev: any) => ({
      ...prev,
      region: detectedRegion,
      district: detectedDistrict
    }))
  }

  // ─────────────────────────────────────────────
  // 인증 및 로그인 유도 모달 상태 관리
  // ─────────────────────────────────────────────
  const [user, setUser] = useState<any | null>(null)
  const [isAuthLoading, setIsAuthLoading] = useState(true) // 인증 정보 로딩 상태 관리 추가
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">("login")

  // ─────────────────────────────────────────────
  // 지갑 잔액 및 포인트 결제 정책 상태 관리
  // ─────────────────────────────────────────────
  const [currentPoints, setCurrentPoints] = useState(0)
  const [policy, setPolicy] = useState({
    listing_tier1_max: 200000,
    listing_tier1_cost: 100,
    listing_tier2_max: 500000,
    listing_tier2_cost: 200,
    listing_tier3_cost: 300,
    featured_7days_cost: 50,
    featured_14days_cost: 90,
    featured_21days_cost: 130,
    featured_28days_cost: 160,
  })

  // 유저 지갑 잔액 및 사이트 포인트 결제 기준표 로딩
  useEffect(() => {
    if (!user) return

    const fetchPaymentData = async () => {
      try {
        const supabase = createClient()

        // 1. 포인트 차감 정책 설정 조회
        const { data: settingsData } = await supabase
          .from("site_settings")
          .select("value")
          .eq("key", "point_policy")
          .maybeSingle()

        if (settingsData && settingsData.value) {
          const val = settingsData.value as any
          setPolicy(val)
          // [한글 주석] 수정 모드가 아닌 경우, 플랫폼 공통 기본 게시 기간을 UI 초기 선택값으로 동적 바인딩합니다.
          if (val.default_listing_duration !== undefined && !isEditMode) {
            setDefaultDuration(val.default_listing_duration)
            setFormData(prev => ({
              ...prev,
              durationMonths: val.default_listing_duration
            }))
          }
        }

        // 2. 로그인 유저의 지갑 포인트 잔액 조회
        const { data: walletData } = await supabase
          .from("wallets")
          .select("balance")
          .eq("user_id", user.id)
          .maybeSingle()

        if (walletData) {
          setCurrentPoints(walletData.balance)
        }
      } catch (error) {
        console.error("결제 및 지갑 포인트 정보 로드 실패:", error)
      }
    }

    fetchPaymentData()
  }, [user])

  // 컴포넌트 마운트 시 Supabase 인증 세션 초기화 및 실시간 변경 사항 구독
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | null = null

    try {
      const supabase = createClient()

      // [한글 주석] 사용자가 마이페이지 내에 필수 정보를 올바르게 설정했는지 DB에서 조회하여 검증하는 함수
      const checkProfileConfigured = async (userId: string) => {
        try {
          const { data: dbUser } = await supabase
            .from("users")
            .select("*")
            .eq("id", userId)
            .maybeSingle()

          if (dbUser) {
            // [한글 주석] 회원 유형(공인중개사/일반)에 따른 필수 데이터 입력 유무 판별
            if (dbUser.user_role === "REALTOR") {
              const isRealtorConfigured =
                !!dbUser.name?.trim() &&
                !!dbUser.phone_number?.trim() &&
                !!dbUser.company_name?.trim() &&
                !!dbUser.registration_number?.trim()
              setIsAccountConfigured(isRealtorConfigured)
            } else {
              const isBuyerConfigured =
                !!dbUser.name?.trim() &&
                !!dbUser.phone_number?.trim()
              setIsAccountConfigured(isBuyerConfigured)
            }

            // [한글 주석] 회원 개별 설정에 저장된 기본 게시 기간(예: 3개월, 6개월 등)이 있다면 이를 우선하여 UI 초기 선택값으로 바인딩합니다.
            if (dbUser.default_listing_duration && dbUser.default_listing_duration > 0 && !isEditMode) {
              setDefaultDuration(dbUser.default_listing_duration)
              setFormData(prev => ({
                ...prev,
                durationMonths: dbUser.default_listing_duration
              }))
            }
          } else {
            setIsAccountConfigured(false)
          }
        } catch (err) {
          console.error("프로필 검증 오류:", err)
          setIsAccountConfigured(false)
        }
      }

      // 현재 로그인한 사용자 정보 조회
      const initUser = async () => {
        try {
          const { data: { user: authUser } } = await supabase.auth.getUser()
          setUser(authUser)
          if (authUser) {
            await checkProfileConfigured(authUser.id)
          }
        } catch (error) {
          console.error("사용자 정보 조회 중 오류가 발생했습니다:", error)
        } finally {
          setIsAuthLoading(false) // 정보 조회 완료 또는 실패 시 로딩 완료 처리
        }
      }
      initUser()

      // 실시간 인증 상태 변화 감지 구독
      const { data: { subscription: sub } } = supabase.auth.onAuthStateChange((_event, session) => {
        const authUser = session?.user ?? null
        setUser(authUser)
        if (authUser) {
          checkProfileConfigured(authUser.id)
        } else {
          setIsAccountConfigured(null)
        }
        setIsAuthLoading(false) // 실시간 세션 변경 감지 시에도 로딩 완료 처리
      })
      subscription = sub
    } catch (error) {
      console.error("Supabase 클라이언트 초기화 실패:", error)
      setIsAuthLoading(false) // 클라이언트 초기화 에러 발생 시에도 무한 로딩 방지
    }

    return () => {
      if (subscription) {
        subscription.unsubscribe()
      }
    }
  }, [])

  // 수정 모드일 때 기존 매물 데이터 로드 및 권한 체크
  useEffect(() => {
    const fetchOriginalProperty = async () => {
      if (!editId || !user) return

      try {
        const supabase = createClient()

        // 1. 매물 정보 조회
        const { data: item, error: fetchError } = await supabase
          .from("properties")
          .select("*")
          .eq("id", editId)
          .maybeSingle()

        if (fetchError) throw fetchError

        if (!item) {
          toast.error("수정할 매물을 찾을 수 없습니다.")
          router.push("/dashboard")
          return
        }

        // 2. 소유권 체크
        if (item.agent_id !== user.id) {
          toast.error("본인 매물만 수정할 수 있습니다.")
          router.push("/dashboard")
          return
        }

        // 3. 사용자 상세 정보 가져와서 중개사/개인 정보 동기화
        const { data: dbUser } = await supabase
          .from("users")
          .select("*")
          .eq("id", user.id)
          .maybeSingle()

        // 4. maintenance_fee 값 직접 매핑
        const maintenanceFeeText = item.maintenance_fee || ""
        // [한글 주석] 기존 상태값(결제 관련 필드 등)을 보존하기 위해 함수형 상태 업데이트(setFormData(prev => ({ ...prev, ... }))) 방식을 적용합니다.
        setFormData((prev: any) => ({
          ...prev,
          propertyType: item.property_type || "",
          transactionType: item.transaction_type || "",
          title: item.title || "",
          region: item.region || "",
          district: item.district || "",
          address: item.address || "",
          detailAddress: item.detail_address || "",
          price: item.price ? String(item.price) : "",
          priceUnit: "만원",
          deposit: item.deposit ? String(item.deposit) : "",
          depositUnit: "만원",
          landArea: item.land_area ? String(item.land_area) : "",
          buildingArea: item.building_area ? String(item.building_area) : "",
          totalFloorArea: item.total_floor_area ? String(item.total_floor_area) : "",
          supplyArea: item.supply_area ? String(item.supply_area) : "",
          privateArea: item.private_area ? String(item.private_area) : "",
          floorPosition: item.floor_position || "",
          jimok: item.jimok || "",
          useZone: item.use_zone || "",
          buildingStructure: item.building_structure || "",
          roadAccess: item.road_access || "",
          floors: item.floors ? String(item.floors) : "",
          ceilingHeight: item.ceiling_height || "",
          direction: item.direction || "",
          officeCount: item.office_count || "",
          parkingCount: item.parking_count || "",
          elevatorCount: item.elevator_count || "",
          electricityCapacity: item.electricity_capacity || "",
          hoist: item.hoist || "",
          approvalDate: item.approval_date || "",
          moveInDate: item.move_in_date || "",
          maintenanceFee: maintenanceFeeText,
          propertyStatus: item.property_status || "active",
          description: item.description || "",
          images: item.images || [],
          youtubeUrl: item.youtube_url || ""
        }))
      } catch (err) {
        console.error("수정 매물 정보 조회 실패:", err)
        toast.error("수정할 매물 정보를 불러오는데 실패했습니다.")
      }
    }

    fetchOriginalProperty()
  }, [editId, user])

  // 신규 업로드용으로 대기 중인 이미지 파일 목록 (blob URL과 파일 매핑)
  const [imageFiles, setImageFiles] = useState<{ url: string; file: File }[]>([])

  // Form data
  const [formData, setFormData] = useState({
    // Step 1: 기본 정보
    propertyType: "",
    transactionType: "",
    title: "",
    region: "",
    district: "",
    address: "",
    detailAddress: "",

    // Step 2: 상세 정보
    price: "",
    priceUnit: "만원",
    deposit: "", // 보증금 상태 필드 추가
    depositUnit: "만원", // 보증금 단위 상태 필드 초기화 (실재하는 옵션으로 매핑)
    landArea: "",
    buildingArea: "",
    totalFloorArea: "", // 연면적 상태
    supplyArea: "", // 공급면적 상태 추가 (지식산업센터용)
    privateArea: "", // 전용면적 상태 추가 (지식산업센터용)
    floorPosition: "", // 층위치 상태 추가 (지식산업센터용)
    jimok: "",
    useZone: "",
    buildingStructure: "",
    roadAccess: "",
    floors: "", // 건물 층수
    ceilingHeight: "", // 층고
    direction: "", // 방향 (주 출입구 기준)
    officeCount: "", // 사무실 수
    parkingCount: "", // 주차대수
    elevatorCount: "", // 엘리베이터 수
    electricityCapacity: "", // 전기 용량
    hoist: "", // 호이스트 현황
    approvalDate: "", // 사용 승인일
    moveInDate: "", // 입주 가능일
    maintenanceFee: "", // 관리비
    propertyStatus: "active", // 매물 상태 (기본값: 매물게시)
    description: "",

    // Step 3: 사진
    images: [] as string[],

    // 결제 관련 추가 상태
    durationMonths: 1,
    isFeatured: false,
    featuredDurationDays: 7,
    youtubeUrl: ""
  })

  // [한글 주석] 사용 승인일 년/월 드롭다운 데이터 생성 (올해부터 1960년까지 역순 정렬)
  const currentYear = new Date().getFullYear()
  const approvalYears = Array.from({ length: currentYear - 1960 + 1 }, (_, i) => String(currentYear - i))
  const approvalMonths = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))

  // 폼에 저장된 YYYY-MM-DD 날짜 데이터에서 년도와 월을 개별적으로 추출 (formData 선언 완료 이후이므로 참조 안전)
  const approvalYear = formData.approvalDate ? formData.approvalDate.split("-")[0] : ""
  const approvalMonth = formData.approvalDate ? formData.approvalDate.split("-")[1] : ""

  // 년도 변경 시 처리 핸들러 (선택 안 함일 경우 공백 처리, 아닐 시 기존 월 혹은 1월로 기본값 연동)
  const handleYearChange = (year: string) => {
    if (!year || year === "none") {
      updateFormData("approvalDate", "")
    } else {
      updateFormData("approvalDate", `${year}-${approvalMonth || "01"}-01`)
    }
  }

  // 월 변경 시 처리 핸들러 (선택 안 함일 경우 공백 처리, 아닐 시 기존 년도 혹은 현재 연도로 기본값 연동)
  const handleMonthChange = (month: string) => {
    if (!month || month === "none") {
      updateFormData("approvalDate", "")
    } else {
      updateFormData("approvalDate", `${approvalYear || String(new Date().getFullYear())}-${month}-01`)
    }
  }

  // '공장 부지(factory_site)' 혹은 '토지(land)' 매물 유형인 경우 건물이 없는 땅 상태로 간주
  const isNoBuildingType = formData.propertyType === "factory_site" || formData.propertyType === "land"
  // '건물(building)' 매물 유형인 경우 간주
  const isBuildingType = formData.propertyType === "building"
  // '지식산업센터' 매물 유형인 경우 간주
  const isKnowledgeIndustryCenter = formData.propertyType === "knowledge_industry_center"

  // 필수 입력 마크 (*) 공통 렌더링 컴포넌트 (디자인 통일 및 중복 코드 최적화)
  const RequiredMark = () => (
    <span className="text-blue-600 dark:text-blue-400 font-bold ml-1">*</span>
  )

  // ─────────────────────────────────────────────
  // 포인트 결제 금액 및 지갑 정밀 계산 로직
  // ─────────────────────────────────────────────

  // 가격 단위를 고려하여 숫자를 만원 단위로 통일해 반환하는 헬퍼 함수
  const getAmountInManwon = (valueStr: string, unit: string) => {
    if (!valueStr) return 0
    const num = parseFloat(valueStr)
    if (isNaN(num)) return 0
    if (unit === "억") return num * 10000
    if (unit === "천만원") return num * 1000
    if (unit === "백만원") return num * 100
    if (unit === "십만원") return num * 10
    return num
  }

  // 매매일 때는 매매가(price), 임대일 때는 보증금(deposit) 기준으로 포인트 구간을 책정합니다.
  const priceInManwon = getAmountInManwon(formData.price, formData.priceUnit)
  const depositInManwon = getAmountInManwon(formData.deposit, formData.depositUnit)
  const propertyValueInManwon = formData.transactionType === "rent" ? depositInManwon : priceInManwon

  // 요금제 기준표(policy)에 따른 월 차감 기본 포인트 계산
  let pointsPerMonth = 0
  if (propertyValueInManwon < policy.listing_tier1_max) {
    pointsPerMonth = policy.listing_tier1_cost
  } else if (propertyValueInManwon < policy.listing_tier2_max) {
    pointsPerMonth = policy.listing_tier2_cost
  } else {
    pointsPerMonth = policy.listing_tier3_cost
  }

  // 추천 매물 노출 옵션 선택 및 차감 포인트 계산
  const isFeatured = formData.isFeatured || false
  const featuredDuration = formData.featuredDurationDays || 7
  let featuredPoints = 0

  if (isFeatured) {
    if (featuredDuration === 7) featuredPoints = policy.featured_7days_cost
    else if (featuredDuration === 14) featuredPoints = policy.featured_14days_cost
    else if (featuredDuration === 21) featuredPoints = policy.featured_21days_cost
    else if (featuredDuration === 28) featuredPoints = policy.featured_28days_cost
  }

  // 총 소요 및 잔여 포인트 계산
  const duration = formData.durationMonths || 1
  const listingRequiredPoints = pointsPerMonth * duration
  const totalRequiredPoints = listingRequiredPoints + featuredPoints
  const remainingPoints = currentPoints - totalRequiredPoints

  const updateFormData = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  // 새 매물 등록을 위해 폼의 모든 상태를 초기 상태로 리셋하는 핸들러
  const handleReset = () => {
    // [한글 주석] 기존 업로드 대기 이미지의 임시 blob URL들을 메모리에서 완전히 해제하여 메모리 누수를 차단합니다.
    imageFiles.forEach(item => {
      if (item.url.startsWith('blob:')) {
        URL.revokeObjectURL(item.url)
      }
    })
    // [한글 주석] 업로드용 이미지 파일 목록 상태도 함께 초기화합니다.
    setImageFiles([])

    // 1단계(기본 정보)로 이동
    setCurrentStep(1)

    // 면적 단위 초기화 (㎡ 기본 설정)
    setLandAreaUnit("㎡")
    setBuildingAreaUnit("㎡")
    setTotalFloorAreaUnit("㎡")
    setSupplyAreaUnit("㎡")
    setPrivateAreaUnit("㎡")

    // 폼 데이터 최초 초기 상태로 리셋
    setFormData({
      propertyType: "",
      transactionType: "",
      title: "",
      region: "",
      district: "",
      address: "",
      detailAddress: "",
      price: "",
      priceUnit: "억",
      deposit: "",
      depositUnit: "천만원",
      landArea: "",
      buildingArea: "",
      totalFloorArea: "",
      supplyArea: "",
      privateArea: "",
      floorPosition: "",
      jimok: "",
      useZone: "",
      buildingStructure: "",
      roadAccess: "",
      floors: "",
      ceilingHeight: "",
      direction: "",
      officeCount: "",
      parkingCount: "",
      elevatorCount: "",
      electricityCapacity: "",
      hoist: "",
      approvalDate: "",
      moveInDate: "",
      maintenanceFee: "",
      propertyStatus: "active",
      description: "",
      images: [],
      durationMonths: defaultDuration,
      isFeatured: false,
      featuredDurationDays: 7,
      youtubeUrl: ""
    })
  }



  // 이미지 업로드 핸들러 - 업로드된 파일을 클라이언트 측에서 압축 후 임시 blob URL로 저장
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files) {
      const fileList = Array.from(files)

      // 이미지 등록 개수 제한 체크 (기존 이미지 + 신규 이미지 최대 5장)
      if (formData.images.length + fileList.length > 5) {
        toast.error("사진은 최대 5장까지만 등록 가능합니다.")
        return
      }

      toast.info("사진을 최적화(압축)하는 중입니다...")
      try {
        // 모든 파일을 병렬로 압축 및 리사이징 수행 (1200x1200px, 0.85 화질)
        const compressedFiles = await Promise.all(
          fileList.map(file => compressImage(file, { maxWidth: 1200, maxHeight: 1200, quality: 0.85 }))
        )

        // 화면 렌더링용 임시 blob URL 생성
        const newImageItems = compressedFiles.map(file => ({
          url: URL.createObjectURL(file),
          file
        }))

        // 로컬 업로드 대기 목록에 추가
        setImageFiles(prev => [...prev, ...newImageItems])

        // 폼 이미지 URL 배열에 임시 blob URL 추가
        setFormData(prev => ({
          ...prev,
          images: [...prev.images, ...newImageItems.map(item => item.url)].slice(0, 5)
        }))
      } catch (error) {
        console.error("이미지 압축 중 오류가 발생했습니다:", error)
        toast.error("사진 최적화 중 오류가 발생했습니다. 다시 시도해 주세요.")
      }
    }
  }

  const removeImage = (index: number) => {
    setFormData(prev => {
      const nextImages = prev.images.filter((_, i) => i !== index)
      // 업로드 대기 목록에서도 해제된 파일 삭제 및 임시 blob URL 메모리 해제
      setImageFiles(prevFiles => {
        const removedFile = prevFiles.find(f => !nextImages.includes(f.url))
        if (removedFile) {
          URL.revokeObjectURL(removedFile.url) // 메모리 누수 방지
        }
        return prevFiles.filter(f => nextImages.includes(f.url))
      })
      return {
        ...prev,
        images: nextImages
      }
    })
  }

  // 매물 등록 제출 핸들러 - Supabase properties 테이블에 입력 데이터를 실제 인서트
  const handleSubmit = async () => {
    setIsSubmitting(true)
    try {
      const supabase = createClient()

      // 현재 세션의 로그인 유저 확인
      const { data: { user: currentUser } } = await supabase.auth.getUser()
      if (!currentUser) {
        // 비로그인 상태일 경우 로그인 유도 모달 오픈
        setAuthModalTab("login")
        setAuthModalOpen(true)
        setIsSubmitting(false)
        return
      }

      // ─────────────────────────────────────────────
      // 사진 업로드 처리 (신규 대기 파일들 Supabase Storage 업로드)
      // ─────────────────────────────────────────────
      let uploadedImageUrls: string[] = formData.images.filter(url => !url.startsWith('blob:'))

      if (imageFiles.length > 0) {
        toast.info("사진을 업로드하는 중입니다...")
        for (const { file } of imageFiles) {
          // 고유 파일명 생성 (.jpg로 유지)
          const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.jpg`
          const filePath = `${fileName}`

          const { error: uploadError } = await supabase.storage
            .from('properties')
            .upload(filePath, file, {
              contentType: 'image/jpeg',
              cacheControl: '3600',
              upsert: false
            })

          if (uploadError) {
            console.error("사진 업로드 실패:", uploadError)
            alert(`사진 업로드 실패: ${uploadError.message}`)
            setIsSubmitting(false)
            return
          }

          const { data: { publicUrl } } = supabase.storage
            .from('properties')
            .getPublicUrl(filePath)

          uploadedImageUrls.push(publicUrl)
        }
      }

      // 입력 단위에 따라 데이터베이스 최종 저장용 규격인 제곱미터(㎡) 실수 값을 반환하는 헬퍼 함수
      const getM2Value = (val: string, unit: "평" | "㎡") => {
        if (!val) return null
        const num = parseFloat(val)
        if (isNaN(num)) return null
        // 입력 단위가 '평'일 경우 제곱미터(㎡) 단위(3.305785 배수)로 정확히 환산
        const m2 = unit === "평" ? num * 3.305785 : num
        // 소수점 둘째 자리까지의 정밀도를 실수 형태로 안전하게 저장합니다
        return Math.round(m2 * 100) / 100
      }

      // properties 테이블에 최종적으로 저장될 면적은 모두 ㎡(제곱미터) 단위로 보정됩니다
      // 지식산업센터일 경우 대지면적도 null로 처리합니다.
      const landArea = isKnowledgeIndustryCenter ? null : getM2Value(formData.landArea, landAreaUnit)
      // 공장 부지, 토지 혹은 지식산업센터일 경우, 건축면적과 연면적은 확실하게 제외(null)하여 데이터 오염을 예방합니다.
      const buildingArea = (isNoBuildingType || isKnowledgeIndustryCenter) ? null : getM2Value(formData.buildingArea, buildingAreaUnit)
      const totalFloorArea = (isNoBuildingType || isKnowledgeIndustryCenter) ? null : getM2Value(formData.totalFloorArea, totalFloorAreaUnit)
      // 공급면적, 전용면적 역시 ㎡(제곱미터) 단위로 보정하여 저장
      const supplyArea = getM2Value(formData.supplyArea, supplyAreaUnit)
      const privateArea = getM2Value(formData.privateArea, privateAreaUnit)
      const priceStr = formData.price ? String(formData.price).replace(/,/g, "") : ""
      const price = priceStr ? Math.round(parseFloat(priceStr)) : null
      // 보증금 데이터 파싱 (정수 변환)
      const depositStr = formData.deposit ? String(formData.deposit).replace(/,/g, "") : ""
      const deposit = depositStr ? Math.round(parseFloat(depositStr)) : null

      // 날짜 데이터가 비어 있을 경우 PostgreSQL의 날짜 정합성 에러를 피하기 위해 null로 가공
      const approvalDate = formData.approvalDate ? formData.approvalDate : null

      // properties 테이블에 매핑될 데이터 구조 조립 (서버 액션용 CamelCase 규격)
      const actionData = {
        type: formData.propertyType as any,
        // [한글 주석] DB 스키마 표준 규격인 영문 코드('sale'/'rent') 그대로 서버 액션에 전달
        dealType: formData.transactionType as any,
        title: formData.title,
        region: formData.region,
        district: formData.district,
        address: formData.address,
        detailAddress: formData.detailAddress || "",
        area: landArea || 0,
        buildArea: buildingArea || undefined,
        totalFloorArea: totalFloorArea || undefined,
        supplyArea: isNoBuildingType ? undefined : (supplyArea || undefined),
        privateArea: isNoBuildingType ? undefined : (privateArea || undefined),
        floorPosition: isNoBuildingType ? undefined : (formData.floorPosition || undefined),
        price: price || 0,
        deposit: deposit || undefined,
        jimok: formData.jimok || undefined,
        useZone: formData.useZone || undefined,
        buildingStructure: formData.buildingStructure || undefined,
        roadAccess: formData.roadAccess || undefined,
        floors: isNoBuildingType ? undefined : (formData.floors || undefined),
        ceilingHeight: (isNoBuildingType || isBuildingType) ? undefined : (formData.ceilingHeight || undefined),
        direction: isNoBuildingType ? undefined : (formData.direction || undefined),
        electricityCapacity: (isNoBuildingType || isBuildingType) ? undefined : (formData.electricityCapacity || undefined),
        officeCount: (isNoBuildingType || isBuildingType) ? undefined : (formData.officeCount || undefined),
        parkingCount: isNoBuildingType ? undefined : (formData.parkingCount || undefined),
        elevatorCount: isNoBuildingType ? undefined : (formData.elevatorCount || undefined),
        hoist: (isNoBuildingType || isBuildingType) ? undefined : (formData.hoist || undefined),
        approvalDate: isNoBuildingType ? undefined : (approvalDate || undefined),
        moveInDate: isNoBuildingType ? undefined : (formData.moveInDate || undefined),
        maintenanceFee: isNoBuildingType ? undefined : (formData.maintenanceFee || undefined),
        propertyStatus: isNoBuildingType ? undefined : (formData.propertyStatus || undefined),
        description: formData.description || "",
        images: uploadedImageUrls,
        // 결제 및 노출 기간 옵션 전달 (수정 시에는 생략)
        durationMonths: isEditMode ? undefined : formData.durationMonths,
        isFeatured: isEditMode ? undefined : formData.isFeatured,
        featuredDurationDays: (isEditMode || !formData.isFeatured) ? undefined : formData.featuredDurationDays,
        youtubeUrl: formData.youtubeUrl || undefined
      }

      if (isEditMode) {
        // 서버 액션을 통한 매물 정보 업데이트 호출
        const result = await updatePropertyAction(editId, actionData)

        if (!result.success) {
          console.error("매물 수정 API 에러:", result.error)
          alert(`매물 수정 실패: ${result.error}`)
          setIsSubmitting(false)
          return
        }

        toast.success("매물이 성공적으로 수정되었습니다.")
        router.refresh()
        router.push(`/listings/${editId}?u=${Date.now()}`)
      } else {
        // 서버 액션을 통한 신규 매물 등록 호출
        const result = await createPropertyAction(actionData)

        if (!result.success) {
          console.error("매물 등록 API 에러:", result.error)
          alert(`매물 등록 실패: ${result.error}`)
          setIsSubmitting(false)
          return
        }

        // [한글 주석] 매물 등록 성공 시 Next.js의 라우터 캐시를 무효화하여 세션 포인트 등의 데이터 갱신을 즉각 보장함
        router.refresh()

        // 성공 시 등록 완료 5단계 뷰로 전환
        setCurrentStep(5)
      }
    } catch (err: any) {
      console.error("매물 등록 처리 도중 에러가 발생했습니다:", err)
      alert("매물 등록 과정에 오류가 발생했습니다. 다시 시도해 주세요.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const canProceed = () => {
    switch (currentStep) {
      case 1: {
        const isJisan = formData.propertyType === "knowledge_industry_center";

        // 지식산업센터인 경우 필수 검증 조건
        if (isJisan) {
          const hasPrice = formData.transactionType === "sale"
            ? !!formData.price
            : (!!formData.deposit && !!formData.price);

          // [한글 주석] 직접 주소 입력 시에도 region, district가 정상 추출되어야 다음 단계로 진행을 허용함
          return !!(
            formData.propertyType &&
            formData.transactionType &&
            formData.address &&
            formData.region &&
            formData.district &&
            formData.supplyArea &&
            formData.privateArea &&
            formData.floorPosition &&
            hasPrice
          );
        }

        // 일반 매물 유형인 경우 필수 검증 조건
        // [한글 주석] 직접 주소 입력 시에도 region, district가 정상 추출되어야 다음 단계로 진행을 허용함
        return !!(
          formData.propertyType &&
          formData.transactionType &&
          formData.address &&
          formData.region &&
          formData.district &&
          formData.landArea &&
          formData.price &&
          (isNoBuildingType || formData.totalFloorArea)
        );
      }
      case 2:
        // 2단계 검증 항목: 매물 제목(title)만 체크됩니다.
        return !!formData.title
      case 3:
        // 3단계 검증 항목: 사진 등록 (최소 1장) 검증
        return formData.images.length > 0
      case 4:
        // 4단계 검증 항목: 결제 진행 가능 여부 (보유 포인트가 차감 예정 포인트보다 크거나 같아야 함)
        return remainingPoints >= 0
      default:
        return true
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-muted/30">
        <div className="mx-auto max-w-4xl px-4 py-8 lg:px-8">
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground">
              {isEditMode ? "매물 정보 수정" : "새 매물 등록"}
            </h1>
            <p className="text-muted-foreground">
              {isEditMode ? "매물 정보를 수정하여 반영하세요" : "매물 정보를 입력하여 등록하세요"}
            </p>
          </div>

          {/* Progress Steps */}
          {currentStep < (isEditMode ? 4 : 5) && (
            <div className="mb-8 bg-card rounded-xl border p-4 shadow-sm">
              <div className="grid relative" style={{ gridTemplateColumns: `repeat(${isEditMode ? 3 : 4}, minmax(0, 1fr))` }}>
                {(isEditMode ? steps.slice(0, 3) : steps.slice(0, 4)).map((step) => {
                  const isActive = currentStep === step.id
                  const isCompleted = currentStep > step.id

                  return (
                    <div key={step.id} className="flex flex-col items-center text-center relative z-10">
                      {/* Step Circle */}
                      <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-300 ${isCompleted
                        ? "bg-primary border-primary text-primary-foreground shadow-sm shadow-primary/30"
                        : isActive
                          ? "bg-background border-primary text-primary ring-4 ring-primary/10 font-bold"
                          : "bg-background border-muted text-muted-foreground"
                        }`}>
                        {isCompleted ? (
                          <CheckCircle2 className="h-5 w-5 animate-in fade-in zoom-in-75 duration-300" />
                        ) : (
                          step.id
                        )}
                      </div>

                      {/* Step Name */}
                      <span className={`mt-2 text-xs sm:text-sm font-medium transition-colors duration-300 ${isActive || isCompleted ? "text-foreground font-semibold" : "text-muted-foreground"
                        }`}>
                        {step.name}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Step Content */}
          <Card className="relative overflow-hidden min-h-[400px]">
            {/* 비로그인 사용자용 화면 블러 오버레이 안내막 */}
            {!isAuthLoading && !user && (
              <div className="absolute inset-0 z-30 bg-background/60 backdrop-blur-[6px] flex flex-col items-center justify-center p-6 text-center">
                <div className="mx-auto w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Lock className="h-6 w-6 text-primary animate-pulse" />
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">로그인이 필요한 서비스입니다</h3>
                <p className="text-muted-foreground text-sm max-w-sm mb-6">
                  매물 등록은 로그인한 회원만 진행할 수 있습니다. 아래 버튼을 통해 로그인하거나 회원가입을 완료해주세요.
                </p>
                <Button
                  size="lg"
                  onClick={() => {
                    setAuthModalTab("login")
                    setAuthModalOpen(true)
                  }}
                  className="font-semibold px-8 shadow-md"
                >
                  로그인 / 회원가입
                </Button>
              </div>
            )}
            <CardContent className="p-6">
              {/* Step 1: 기본 정보 */}
              {currentStep === 1 && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <CardTitle className="text-lg mb-1">기본 정보</CardTitle>
                      <CardDescription>매물의 기본 정보를 입력하세요</CardDescription>
                    </div>
                    {/* [한글 주석] 매물 상태 셀렉터 - 매물게시(active)와 거래완료(sold)를 선택할 수 있게 배치 */}
                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                      <Label htmlFor="propertyStatus" className="text-sm font-semibold text-slate-700 whitespace-nowrap">매물 상태</Label>
                      <Select
                        value={formData.propertyStatus}
                        onValueChange={(val) => updateFormData("propertyStatus", val)}
                      >
                        <SelectTrigger className="w-[120px] bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800 h-9">
                          <SelectValue placeholder="매물 상태" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">매물게시</SelectItem>
                          <SelectItem value="sold">거래완료</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Separator />

                  {/* Property Type */}
                  <div className="space-y-3">
                    <Label>매물 유형 <RequiredMark /></Label>
                    {/* [한글 주석] 매물유형 5개 버튼이 보통 크기 웹 화면에서 한 줄에 모두 나타나도록 5열 그리드로 조정 (모바일은 2열 구성) */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {propertyTypes.map((type) => {
                        const Icon = type.icon
                        // [한글 주석] 가로폭 축소에 따라 여백(p-2.5 py-3.5) 및 간격(gap-1.5)을 좁혀 텍스트 잘림을 예방함
                        return (
                          <button
                            key={type.value}
                            type="button"
                            onClick={() => {
                              // 로그인 상태일 때만 정상적으로 매물 유형을 업데이트함
                              // (현재는 블러 오버레이에 의해 차단되나 안전을 위해 user 존재 여부를 재확인합니다.)
                              if (!user) return

                              // [한글 주석] 계정 필수 정보 미등록 상태일 시 경고 모달을 띄우고 진입을 차단합니다.
                              if (isAccountConfigured === false) {
                                setAccountModalOpen(true)
                                return
                              }

                              // 매물 유형 변경 시 금액 및 면적 데이터를 리셋합니다
                              setFormData((prev: any) => {
                                const nextPropertyType = type.value;
                                const isNextJisan = nextPropertyType === "knowledge_industry_center";
                                const isNextNoBuilding = nextPropertyType === "factory_site" || nextPropertyType === "land";

                                return {
                                  ...prev,
                                  propertyType: nextPropertyType,
                                  price: "",
                                  deposit: "",
                                  // 지식산업센터인 경우 대지 면적, 연면적, 건축 면적을 리셋합니다.
                                  ...(isNextJisan ? {
                                    landArea: "",
                                    totalFloorArea: "",
                                    buildingArea: ""
                                  } : {}),
                                  // 공장 부지 또는 토지인 경우 연면적, 건축 면적을 리셋합니다.
                                  ...(isNextNoBuilding ? {
                                    totalFloorArea: "",
                                    buildingArea: ""
                                  } : {}),
                                  // 지식산업센터가 아닌 경우 공급면적, 전용면적, 층위치 항목을 리셋합니다.
                                  ...(!isNextJisan ? {
                                    supplyArea: "",
                                    privateArea: "",
                                    floorPosition: ""
                                  } : {})
                                };
                              })
                            }}
                            className={`flex flex-col items-center gap-1.5 rounded-lg border-2 p-2.5 py-3.5 transition-colors ${formData.propertyType === type.value
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-primary/50"
                              }`}
                          >
                            <Icon className={`h-8 w-8 ${formData.propertyType === type.value ? "text-primary" : "text-muted-foreground"
                              }`} />
                            <span className="font-medium text-sm sm:text-xs md:text-sm whitespace-nowrap">{type.label}</span>
                            {/* [한글 주석] 간결한 구성을 위해 각 버튼 하단의 매물유형 상세설명 문구(type.description) 노출을 삭제함 */}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Transaction Type */}
                  <div className="space-y-3">
                    <Label>거래 유형 <RequiredMark /></Label>
                    <div className="grid grid-cols-2 gap-3 sm:flex sm:w-auto">
                      {/* [한글 주석] constants.ts의 TRANSACTION_TYPES 공통 상수 활용 */}
                      {([{ value: "sale", label: "매매" }, { value: "rent", label: "임대" }]).map((type) => (
                        <button
                          key={type.value}
                          type="button"
                          onClick={() => {
                            // 거래 유형 변경 시 금액 데이터를 리셋하고 가격 단위를 만원으로 고정합니다
                            setFormData((prev: any) => ({
                              ...prev,
                              transactionType: type.value,
                              price: "",
                              deposit: "",
                              priceUnit: "만원",
                              depositUnit: "만원"
                            }))
                          }}
                          className={`w-full sm:w-32 rounded-lg border-2 py-3 px-4 font-medium transition-colors ${formData.transactionType === type.value
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border hover:border-primary/50"
                            }`}
                        >
                          {type.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Region, District & Address */}
                  {/* Address Input Section */}
                  {/* [한글 주석] 상세 주소 노출 회피(매물 가로채기 방지)를 위해 주소란에 직접 손으로 입력할 수 있게 허용하며, 입력값에서 시도/시군구를 추출해 region/district 상태에 자동 매핑합니다. */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="address">주소 (도로명/지번) <RequiredMark /></Label>
                      <div className="flex gap-2">
                        {/* [한글 주석] 직접 수동 타이핑 및 주소검색을 지원하며, 입력값 실시간 변동(onChange) 및 포커스 아웃(onBlur) 시점에 파싱 검증을 수행합니다. */}
                        <Input
                          id="address"
                          placeholder="주소검색 또는 시/도, 시/군/구 포함 직접입력"
                          value={formData.address}
                          onChange={(e) => {
                            const val = e.target.value
                            updateFormData("address", val)
                            parseAddressToRegionDistrict(val)
                          }}
                          onBlur={(e) => {
                            parseAddressToRegionDistrict(e.target.value)
                          }}
                          className="flex-1"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleAddressSearch}
                          className="shrink-0 font-semibold"
                        >
                          주소검색
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="detailAddress">상세 주소</Label>
                      <Input
                        id="detailAddress"
                        placeholder="추가표기 입력 (동, 호수)"
                        value={formData.detailAddress}
                        onChange={(e) => updateFormData("detailAddress", e.target.value)}
                      />
                    </div>
                  </div>

                  {/* 면적 (대지 면적, 건축 면적, 연면적을 한 줄에 배치. 단, 공장 부지 또는 토지인 경우 대지만 단독 노출) */}
                  {/* 지식산업센터(knowledge_industry_center)일 경우에는 대지/연면적/건축면적을 모두 보이지 않게 처리합니다 */}
                  {!isKnowledgeIndustryCenter && (
                    <div className={`grid gap-4 ${isNoBuildingType ? "sm:grid-cols-1 max-w-xs" : "sm:grid-cols-3"}`}>
                      {/* 1. 대지 면적 */}
                      <div className="space-y-2">
                        <Label htmlFor="landArea">대지 면적 <RequiredMark /></Label>
                        <div className="flex gap-2 items-center">
                          <div className="relative flex-1">
                            <Input
                              id="landArea"
                              type="number"
                              placeholder="면적"
                              value={formData.landArea}
                              onChange={(e) => updateFormData("landArea", e.target.value)}
                              className="pr-10 bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                            />
                            {/* up/down 스피너 버튼 우측에 현재 단위를 정렬 표시합니다 */}
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground pointer-events-none select-none">
                              {landAreaUnit}
                            </span>
                          </div>
                          {/* 단위 전환 버튼: 현재 단위가 아닌 상대 단위로의 전환 동작을 명시합니다 */}
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              const nextUnit = landAreaUnit === "평" ? "㎡" : "평"
                              setLandAreaUnit(nextUnit)
                              if (formData.landArea) {
                                const converted = convertArea(formData.landArea, landAreaUnit, nextUnit)
                                updateFormData("landArea", converted)
                              }
                            }}
                            className="px-2.5 bg-muted hover:bg-muted/80 text-xs shrink-0 select-none transition-all active:scale-95"
                          >
                            {landAreaUnit === "평" ? "㎡ 변환" : "평 변환"}
                          </Button>
                        </div>
                      </div>

                      {/* 공장 부지(factory_site) 및 토지(land)가 아닐 경우에만 연면적과 건축면적을 노출합니다 */}
                      {!isNoBuildingType && (
                        <>
                          {/* 2. 연면적 */}
                          <div className="space-y-2">
                            <Label htmlFor="totalFloorArea">연면적 <RequiredMark /></Label>
                            <div className="flex gap-2 items-center">
                              <div className="relative flex-1">
                                <Input
                                  id="totalFloorArea"
                                  type="number"
                                  placeholder="면적"
                                  value={formData.totalFloorArea}
                                  onChange={(e) => updateFormData("totalFloorArea", e.target.value)}
                                  className="pr-10 bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                                />
                                {/* up/down 스피너 버튼 우측에 현재 단위를 정렬 표시합니다 */}
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground pointer-events-none select-none">
                                  {totalFloorAreaUnit}
                                </span>
                              </div>
                              {/* 단위 전환 버튼: 현재 단위가 아닌 상대 단위로의 전환 동작을 명시합니다 */}
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  const nextUnit = totalFloorAreaUnit === "평" ? "㎡" : "평"
                                  setTotalFloorAreaUnit(nextUnit)
                                  if (formData.totalFloorArea) {
                                    const converted = convertArea(formData.totalFloorArea, totalFloorAreaUnit, nextUnit)
                                    updateFormData("totalFloorArea", converted)
                                  }
                                }}
                                className="px-2.5 bg-muted hover:bg-muted/80 text-xs shrink-0 select-none transition-all active:scale-95"
                              >
                                {totalFloorAreaUnit === "평" ? "㎡ 변환" : "평 변환"}
                              </Button>
                            </div>
                          </div>

                          {/* 3. 건축 면적 */}
                          <div className="space-y-2">
                            <Label htmlFor="buildingArea">건축 면적</Label>
                            <div className="flex gap-2 items-center">
                              <div className="relative flex-1">
                                <Input
                                  id="buildingArea"
                                  type="number"
                                  placeholder="면적"
                                  value={formData.buildingArea}
                                  onChange={(e) => updateFormData("buildingArea", e.target.value)}
                                  className="pr-10 bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                                />
                                {/* up/down 스피너 버튼 우측에 현재 단위를 정렬 표시합니다 */}
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground pointer-events-none select-none">
                                  {buildingAreaUnit}
                                </span>
                              </div>
                              {/* 단위 전환 버튼: 현재 단위가 아닌 상대 단위로의 전환 동작을 명시합니다 */}
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  const nextUnit = buildingAreaUnit === "평" ? "㎡" : "평"
                                  setBuildingAreaUnit(nextUnit)
                                  if (formData.buildingArea) {
                                    const converted = convertArea(formData.buildingArea, buildingAreaUnit, nextUnit)
                                    updateFormData("buildingArea", converted)
                                  }
                                }}
                                className="px-2.5 bg-muted hover:bg-muted/80 text-xs shrink-0 select-none transition-all active:scale-95"
                              >
                                {buildingAreaUnit === "평" ? "㎡ 변환" : "평 변환"}
                              </Button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* 매물 유형이 '지식산업센터'일 경우 공급면적, 전용면적, 층위치 추가 항목을 조건부 노출합니다 */}
                  {formData.propertyType === "knowledge_industry_center" && (
                    <div className="grid gap-4 sm:grid-cols-3 mt-4 animate-in fade-in slide-in-from-top-3 duration-300">
                      {/* 공급 면적 */}
                      <div className="space-y-2">
                        <Label htmlFor="supplyArea">공급 면적 <RequiredMark /></Label>
                        <div className="flex gap-2 items-center">
                          <div className="relative flex-1">
                            <Input
                              id="supplyArea"
                              type="number"
                              placeholder="면적"
                              value={formData.supplyArea}
                              onChange={(e) => updateFormData("supplyArea", e.target.value)}
                              className="pr-10 bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                            />
                            {/* up/down 스피너 버튼 우측에 현재 단위를 정렬 표시합니다 */}
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground pointer-events-none select-none">
                              {supplyAreaUnit}
                            </span>
                          </div>
                          {/* 공급 면적 단위 전환 버튼: 클릭 시 평 ↔ ㎡ 로 자동 계산 환산 */}
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              const nextUnit = supplyAreaUnit === "평" ? "㎡" : "평"
                              setSupplyAreaUnit(nextUnit)
                              if (formData.supplyArea) {
                                const converted = convertArea(formData.supplyArea, supplyAreaUnit, nextUnit)
                                updateFormData("supplyArea", converted)
                              }
                            }}
                            className="px-2.5 bg-muted hover:bg-muted/80 text-xs shrink-0 select-none transition-all active:scale-95"
                          >
                            {supplyAreaUnit === "평" ? "㎡ 변환" : "평 변환"}
                          </Button>
                        </div>
                      </div>

                      {/* 전용 면적 */}
                      <div className="space-y-2">
                        <Label htmlFor="privateArea">전용 면적 <RequiredMark /></Label>
                        <div className="flex gap-2 items-center">
                          <div className="relative flex-1">
                            <Input
                              id="privateArea"
                              type="number"
                              placeholder="면적"
                              value={formData.privateArea}
                              onChange={(e) => updateFormData("privateArea", e.target.value)}
                              className="pr-10 bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                            />
                            {/* up/down 스피너 버튼 우측에 현재 단위를 정렬 표시합니다 */}
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground pointer-events-none select-none">
                              {privateAreaUnit}
                            </span>
                          </div>
                          {/* 전용 면적 단위 전환 버튼: 클릭 시 평 ↔ ㎡ 로 자동 계산 환산 */}
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              const nextUnit = privateAreaUnit === "평" ? "㎡" : "평"
                              setPrivateAreaUnit(nextUnit)
                              if (formData.privateArea) {
                                const converted = convertArea(formData.privateArea, privateAreaUnit, nextUnit)
                                updateFormData("privateArea", converted)
                              }
                            }}
                            className="px-2.5 bg-muted hover:bg-muted/80 text-xs shrink-0 select-none transition-all active:scale-95"
                          >
                            {privateAreaUnit === "평" ? "㎡ 변환" : "평 변환"}
                          </Button>
                        </div>
                      </div>

                      {/* 층위치 (예: 7/12) */}
                      <div className="space-y-2">
                        <Label htmlFor="floorPosition">층위치 <RequiredMark /></Label>
                        <Input
                          id="floorPosition"
                          placeholder="예: 7/12 (12층 건물 중 7층)"
                          value={formData.floorPosition}
                          onChange={(e) => updateFormData("floorPosition", e.target.value)}
                          className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                          autoComplete="off"
                        />
                      </div>
                    </div>
                  )}

                  {/* 가격 (매매가/임대료 - 면적 항목 아래에 배치) */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    {/* 거래 유형이 '임대'일 경우 보증금 입력 항목을 전면에 노출합니다 */}
                    {formData.transactionType === "rent" && (
                      <div className="space-y-2">
                        <Label htmlFor="deposit">보증금 <RequiredMark /></Label>
                        <div className="flex gap-2 items-center">
                          <Input
                            id="deposit"
                            type="text"
                            placeholder="금액 입력 (만원)"
                            value={formData.deposit}
                            onChange={(e) => {
                              const rawValue = e.target.value.replace(/[^0-9]/g, "");
                              updateFormData("deposit", rawValue);
                            }}
                            className="flex-1 bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                          />
                          <span className="text-sm font-semibold text-slate-500 shrink-0 w-12 text-center">만원</span>
                        </div>
                        {formData.deposit && (
                          <p className="text-xs text-muted-foreground font-semibold pl-1">
                            환산: {formatKoreanAmount(formData.deposit)}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      <Label htmlFor="price">
                        {formData.transactionType === "rent" ? "임대료" : "매매가"} <RequiredMark />
                      </Label>
                      <div className="flex gap-2 items-center">
                        <Input
                          id="price"
                          type="text"
                          placeholder="금액 입력 (만원)"
                          value={formData.price}
                          onChange={(e) => {
                            const rawValue = e.target.value.replace(/[^0-9]/g, "");
                            updateFormData("price", rawValue);
                          }}
                          className="flex-1 bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                        />
                        <span className="text-sm font-semibold text-slate-500 shrink-0 w-12 text-center">
                          {formData.transactionType === "rent" ? "만원/월" : "만원"}
                        </span>
                      </div>
                      {formData.price && (
                        <p className="text-xs text-primary font-bold pl-1">
                          환산: {formatKoreanAmount(formData.price)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: 상세 정보 */}
              {currentStep === 2 && (
                <div className="space-y-6">
                  <div>
                    <CardTitle className="text-lg mb-1">상세 정보</CardTitle>
                    <CardDescription>* 표시 항목은 필수이며 그외 항목은 선택입니다.</CardDescription>
                  </div>

                  <Separator />

                  {/* Land Info (지목, 용도지역, 건물구조, 도로접면) */}
                  <div className="grid gap-4 sm:grid-cols-4">
                    <div className="space-y-2">
                      <Label htmlFor="jimok">지목</Label>
                      <Select
                        value={formData.jimok}
                        onValueChange={(v) => updateFormData("jimok", v)}
                      >
                        <SelectTrigger id="jimok">
                          <SelectValue placeholder="지목 선택" />
                        </SelectTrigger>
                        <SelectContent>
                          {JIMOKS.map((item) => (
                            <SelectItem key={item} value={item}>{item}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="useZone">용도 지역</Label>
                      <Select
                        value={formData.useZone}
                        onValueChange={(v) => updateFormData("useZone", v)}
                      >
                        <SelectTrigger id="useZone">
                          <SelectValue placeholder="용도 지역 선택" />
                        </SelectTrigger>
                        <SelectContent>
                          {USE_ZONES.map((item) => (
                            <SelectItem key={item} value={item}>{item}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {!isNoBuildingType && (
                      <div className="space-y-2">
                        <Label htmlFor="buildingStructure">건물 구조</Label>
                        <Select
                          value={formData.buildingStructure}
                          onValueChange={(v) => updateFormData("buildingStructure", v)}
                        >
                          <SelectTrigger id="buildingStructure">
                            <SelectValue placeholder="건물 구조 선택" />
                          </SelectTrigger>
                          <SelectContent>
                            {BUILDING_STRUCTURES.map((item) => (
                              <SelectItem key={item} value={item}>{item}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="roadAccess">도로 접면</Label>
                      <Select
                        value={formData.roadAccess}
                        onValueChange={(v) => updateFormData("roadAccess", v)}
                      >
                        <SelectTrigger id="roadAccess">
                          <SelectValue placeholder="도로 접면 선택" />
                        </SelectTrigger>
                        <SelectContent>
                          {ROAD_ACCESSES.map((item) => (
                            <SelectItem key={item} value={item}>{item}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* 건물 정보 (층수, 층고, 방향) - 공장 부지나 토지가 아닐 때만 노출 (건물 유형인 경우 층고는 제외) */}
                  {!isNoBuildingType && (
                    <div className={`grid gap-4 animate-in fade-in duration-300 ${isBuildingType ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
                      <div className="space-y-2">
                        <Label htmlFor="direction">방향(주 출입구)</Label>
                        <Select
                          value={formData.direction}
                          onValueChange={(v) => updateFormData("direction", v)}
                        >
                          <SelectTrigger id="direction">
                            <SelectValue placeholder="방향 선택" />
                          </SelectTrigger>
                          <SelectContent>
                            {DIRECTIONS.map((d) => (
                              <SelectItem key={d} value={d}>{d}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="floors">층수(지산센터 위치층)</Label>
                        <Input
                          id="floors"
                          placeholder="예: 5층"
                          value={formData.floors}
                          onChange={(e) => updateFormData("floors", e.target.value)}
                          className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                          autoComplete="off"
                        />
                      </div>
                      {!isBuildingType && (
                        <div className="space-y-2">
                          <Label htmlFor="ceilingHeight">층고</Label>
                          <Input
                            id="ceilingHeight"
                            placeholder="예: 10m"
                            value={formData.ceilingHeight}
                            onChange={(e) => updateFormData("ceilingHeight", e.target.value)}
                            className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                            autoComplete="off"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* 내부 시설 및 스펙 (사무실 수, 주차대수, 엘리베이터) - 공장 부지나 토지가 아닐 때만 노출 (건물 유형인 경우 사무실 제외, 엘리베이터는 주차대수 우측 배치) */}
                  {!isNoBuildingType && (
                    <div className={`grid gap-4 animate-in fade-in duration-300 ${isBuildingType ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
                      {!isBuildingType && (
                        <div className="space-y-2">
                          <Label htmlFor="officeCount">사무동(사무실)</Label>
                          <Input
                            id="officeCount"
                            placeholder="예: 독립된 사무동, 40평 2층건물"
                            value={formData.officeCount}
                            onChange={(e) => updateFormData("officeCount", e.target.value)}
                            className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                            autoComplete="off"
                          />
                        </div>
                      )}
                      <div className="space-y-2">
                        <Label htmlFor="parkingCount">주차대수</Label>
                        <Input
                          id="parkingCount"
                          placeholder="예: 50대"
                          value={formData.parkingCount}
                          onChange={(e) => updateFormData("parkingCount", e.target.value)}
                          className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                          autoComplete="off"
                        />
                      </div>
                      <div className="space-y-2">
                        {/* 엘리베이터: 사용자의 요청에 따라 윗줄의 주차대수 우측에 배치 */}
                        <Label htmlFor="elevatorCount">엘리베이터</Label>
                        <Input
                          id="elevatorCount"
                          placeholder="예: 1대"
                          value={formData.elevatorCount}
                          onChange={(e) => updateFormData("elevatorCount", e.target.value)}
                          className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                          autoComplete="off"
                        />
                      </div>
                    </div>
                  )}

                  {/* 이송/설비 및 승인 정보 (전기 용량, 호이스트, 사용 승인일) - 공장 부지나 토지가 아닐 때만 노출 (건물 유형인 경우 전기 용량과 호이스트 제외) */}
                  {!isNoBuildingType && (
                    <div className={`grid gap-4 animate-in fade-in duration-300 ${isBuildingType ? "sm:grid-cols-1 max-w-xs" : "sm:grid-cols-3"}`}>
                      {!isBuildingType && (
                        <div className="space-y-2">
                          <Label htmlFor="electricityCapacity" className="flex items-center gap-2">
                            <Zap className="h-4 w-4 text-chart-4" />
                            전기 용량(kw)
                          </Label>
                          <Input
                            id="electricityCapacity"
                            placeholder="예: 50kw"
                            value={formData.electricityCapacity}
                            onChange={(e) => updateFormData("electricityCapacity", e.target.value)}
                            className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                            autoComplete="off"
                          />
                        </div>
                      )}
                      {!isBuildingType && (
                        <div className="space-y-2">
                          <Label htmlFor="hoist">호이스트</Label>
                          <Input
                            id="hoist"
                            placeholder="예: 2.8톤 2기"
                            value={formData.hoist}
                            onChange={(e) => updateFormData("hoist", e.target.value)}
                            className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                            autoComplete="off"
                          />
                        </div>
                      )}
                      <div className="space-y-2">
                        <Label>사용승인 년월</Label>
                        <div className="flex gap-2">
                          {/* 년도 선택 드롭다운 */}
                          <div className="flex-1">
                            <Select
                              value={approvalYear || ""}
                              onValueChange={handleYearChange}
                            >
                              <SelectTrigger className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800 text-left font-normal">
                                <SelectValue placeholder="년도 선택" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">선택 안 함</SelectItem>
                                {approvalYears.map((y) => (
                                  <SelectItem key={y} value={y}>{y}년</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          {/* 월 선택 드롭다운 */}
                          <div className="w-[120px]">
                            <Select
                              value={approvalMonth || ""}
                              onValueChange={handleMonthChange}
                            >
                              <SelectTrigger className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800 text-left font-normal">
                                <SelectValue placeholder="월 선택" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">선택 안 함</SelectItem>
                                {approvalMonths.map((m) => (
                                  <SelectItem key={m} value={m}>{Number(m)}월</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 입주 및 관리비 정보 (관리비, 매물 상태, 입주 가능일) - 공장 부지나 토지가 아닐 때만 노출 */}
                  {!isNoBuildingType && (
                    <div className="grid gap-4 sm:grid-cols-3 animate-in fade-in duration-300">
                      <div className="space-y-2">
                        <Label htmlFor="maintenanceFee">관리비</Label>
                        <Input
                          id="maintenanceFee"
                          placeholder="관리비 정보 (예: 10만원)"
                          value={formData.maintenanceFee}
                          onChange={(e) => updateFormData("maintenanceFee", e.target.value)}
                          className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                          autoComplete="off"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="moveInDate">입주 가능일</Label>
                        <Input
                          id="moveInDate"
                          placeholder="예: 즉시 입주 / 협의"
                          value={formData.moveInDate}
                          onChange={(e) => updateFormData("moveInDate", e.target.value)}
                          className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                          autoComplete="off"
                        />
                      </div>
                    </div>
                  )}

                  {/* 매물 제목 (1단계에서 상세 정보 단계인 2단계로 이동) */}
                  <div className="space-y-2">
                    <Label htmlFor="title">매물 제목 <RequiredMark /></Label>
                    <Input
                      id="title"
                      placeholder="~ 매물의 장점을 잘 어필할 수 있도록 작성하세요."
                      value={formData.title}
                      onChange={(e) => updateFormData("title", e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      지역과 특징을 포함하면 검색에 유리합니다
                    </p>
                  </div>

                  {/* Description */}
                  <div className="space-y-2">
                    <Label htmlFor="description">상세 설명</Label>
                    <Textarea
                      id="description"
                      placeholder="~ 매물의 특징, 장점, 주변 환경 등을 자세히 설명해주세요"
                      value={formData.description}
                      onChange={(e) => updateFormData("description", e.target.value)}
                      className="min-h-[300px]"
                      rows={18}
                    />
                    <p className="text-xs text-muted-foreground">
                      상세한 설명은 구매자의 관심을 높입니다
                    </p>
                  </div>
                </div>
              )}

              {/* Step 3: 사진 등록 */}
              {currentStep === 3 && (
                <div className="space-y-6">
                  <div>
                    <CardTitle className="text-lg mb-1">사진 등록</CardTitle>
                    <CardDescription>매물 사진을 등록하세요</CardDescription>
                  </div>

                  <Separator />

                  {/* Upload Area */}
                  <div className="space-y-4">
                    {/* 5장이 모두 선택되었을 때(formData.images.length >= 5) 클릭 이벤트와 파일 다이얼로그 호출을 차단하기 위해 htmlFor를 동적으로 해제하고 비활성화 스타일을 입힙니다. */}
                    <label
                      htmlFor={formData.images.length >= 5 ? undefined : "image-upload"}
                      className={`flex flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed p-8 transition-colors ${formData.images.length >= 5
                        ? "border-muted bg-muted/20 cursor-not-allowed text-muted-foreground"
                        : "border-muted-foreground/30 cursor-pointer hover:border-primary/50 text-foreground"
                        }`}
                    >
                      <div className="rounded-full bg-muted p-4">
                        {formData.images.length >= 5 ? (
                          // 5장이 모두 선택된 경우 완료 체크 아이콘 노출
                          <CheckCircle2 className="h-8 w-8 text-success animate-in fade-in duration-300" />
                        ) : (
                          <Upload className="h-8 w-8 text-muted-foreground" />
                        )}
                      </div>
                      <div className="text-center">
                        <p className={`font-semibold ${formData.images.length >= 5 ? "text-success" : "text-foreground"}`}>
                          {formData.images.length >= 5 ? "5장의 사진이 모두 선택되었습니다" : "클릭하여 사진 업로드"}
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                          {formData.images.length >= 5
                            ? "추가로 등록하시려면 기존 사진을 먼저 삭제해 주세요."
                            : "JPG, PNG 형식 지원 (최대 10MB/장, 최대 5장)"}
                        </p>
                      </div>
                      <input
                        id="image-upload"
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleImageUpload}
                        disabled={formData.images.length >= 5}
                        className="hidden"
                      />
                    </label>

                    {/* Image Preview */}
                    {formData.images.length > 0 && (
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                        {formData.images.map((image, index) => (
                          <div key={index} className="relative aspect-[4/3] group">
                            <img
                              src={image}
                              alt={`Preview ${index + 1}`}
                              className="h-full w-full rounded-lg object-cover"
                            />
                            {index === 0 && (
                              <Badge className="absolute left-2 top-2 bg-primary">대표</Badge>
                            )}
                            <button
                              type="button"
                              onClick={() => removeImage(index)}
                              className="absolute right-2 top-2 rounded-full bg-destructive p-1 text-destructive-foreground opacity-100 md:opacity-0 transition-opacity md:group-hover:opacity-100"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <p className="text-sm text-muted-foreground">
                      * 첫 번째 사진이 대표 이미지로 설정됩니다
                    </p>
                  </div>

                  <Separator className="my-6" />

                  {/* 유튜브 링크 입력 영역: 매물 동영상 홍보 연동을 위한 인풋 제공 */}
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                        <svg className="w-5 h-5 text-red-600 fill-current" viewBox="0 0 24 24">
                          <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.507a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11C4.482 20.455 12 20.455 12 20.455s7.518 0 9.388-.507a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                        </svg>
                        유튜브 동영상 링크 (선택)
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        매물 홍보 동영상이 있다면 유튜브 동영상 주소를 입력해 주세요. 상세페이지에서 동영상이 함께 표시됩니다.
                      </p>
                    </div>
                    <Input
                      id="youtubeUrl"
                      type="url"
                      placeholder="예: https://www.youtube.com/watch?v=... 또는 https://youtu.be/..."
                      value={formData.youtubeUrl}
                      onChange={(e) => updateFormData("youtubeUrl", e.target.value)}
                      className="bg-blue-50/40 border-slate-200/80 dark:bg-blue-950/20 dark:border-slate-800"
                      autoComplete="off"
                    />
                  </div>

                </div>
              )}

              {/* Step 4: 결제 확인 (추가) */}
              {!isEditMode && currentStep === 4 && (
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-left">
                  <div>
                    <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                      <CreditCard className="w-5.5 h-5.5 text-primary" />
                      게시 기간 설정 및 결제
                    </h2>
                    <p className="text-muted-foreground mt-2 text-sm">
                      매물의 게시 기간을 선택해주세요. 기간과 가격 구간에 따라 포인트가 차감됩니다.
                    </p>
                  </div>

                  {/* [한글 주석] 가격 구간 안내 패널: 이전 단계 입력 폼들과 톤을 맞춘 연파란색 배경 및 부드러운 테두리 적용 */}
                  <div className="bg-blue-50/20 dark:bg-blue-950/10 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center shrink-0">
                      <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 dark:text-slate-200">이 매물의 차감 기준</h4>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 mb-2">
                        입력하신 금액 기준으로 <strong className="text-blue-600 dark:text-blue-400">월 {pointsPerMonth}P</strong>가 차감됩니다.
                      </p>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="px-2 py-1 bg-white/80 dark:bg-slate-900/80 rounded border border-slate-200/60 dark:border-slate-800 text-slate-600 dark:text-slate-400">{policy.listing_tier1_max / 10000}억 미만: {policy.listing_tier1_cost}P/월</span>
                        <span className="px-2 py-1 bg-white/80 dark:bg-slate-900/80 rounded border border-slate-200/60 dark:border-slate-800 text-slate-600 dark:text-slate-400">{policy.listing_tier1_max / 10000}~{policy.listing_tier2_max / 10000}억: {policy.listing_tier2_cost}P/월</span>
                        <span className="px-2 py-1 bg-white/80 dark:bg-slate-900/80 rounded border border-slate-200/60 dark:border-slate-800 text-slate-600 dark:text-slate-400">{policy.listing_tier2_max / 10000}억 이상: {policy.listing_tier3_cost}P/월</span>
                      </div>
                    </div>
                  </div>

                  {/* 기간 선택 */}
                  <div className="space-y-4">
                    <Label className="text-base font-semibold">게시 기간 선택</Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        { value: 1, label: "1개월" },
                        { value: 3, label: "3개월", discount: "추천" },
                        { value: 6, label: "6개월" },
                        { value: 12, label: "12개월" },
                      ].map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => updateFormData("durationMonths", option.value)}
                          className={`relative flex flex-col p-5 rounded-2xl border-2 transition-all text-left group ${duration === option.value
                            ? "border-primary bg-primary/5 shadow-sm"
                            : "border-border hover:border-primary/50 hover:bg-blue-50/10 dark:hover:bg-blue-950/10"
                            }`}
                        >
                          {option.discount && (
                            <span className="absolute -top-3 -right-2 bg-red-500 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm z-10 animate-bounce">
                              {option.discount}
                            </span>
                          )}
                          <div className="flex items-center justify-between w-full mb-3">
                            <div className="flex items-center gap-2">
                              <Calendar className={`w-5 h-5 ${duration === option.value ? "text-primary" : "text-slate-400"}`} />
                              <span className={`font-bold text-lg ${duration === option.value ? "text-primary" : "text-slate-700 dark:text-slate-300"}`}>
                                {option.label}
                              </span>
                            </div>
                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${duration === option.value ? "border-primary bg-primary" : "border-slate-300 dark:border-zinc-700"
                              }`}>
                              {duration === option.value && <div className="w-2 h-2 bg-white rounded-full" />}
                            </div>
                          </div>
                          <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                            {pointsPerMonth * option.value} <span className="text-sm font-medium text-slate-500 dark:text-slate-400">P</span>
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* [한글 주석] 추천 매물 신청 (옵션): 이전 스텝에 맞춰 기존 보라색 톤을 메인 primary 파란색 톤으로 일원화함 */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-base font-semibold flex items-center gap-2 text-primary">
                          <CheckCircle2 className="w-5 h-5" />
                          메인 페이지 추천매물 등록 (선택)
                        </Label>
                        <p className="text-sm text-muted-foreground mt-1">
                          메인 페이지 '추천 매물' 영역에 우선 노출되어 더 많은 문의를 받을 수 있습니다.
                        </p>
                      </div>
                      <Switch
                        checked={isFeatured}
                        onCheckedChange={(checked) => updateFormData("isFeatured", checked)}
                      />
                    </div>

                    {isFeatured && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 animate-in fade-in slide-in-from-top-2">
                        {[7, 14, 21, 28].map((days) => {
                          let cost = 0;
                          if (days === 7) cost = policy.featured_7days_cost;
                          if (days === 14) cost = policy.featured_14days_cost;
                          if (days === 21) cost = policy.featured_21days_cost;
                          if (days === 28) cost = policy.featured_28days_cost;

                          return (
                            <button
                              key={`featured-${days}`}
                              type="button"
                              onClick={() => updateFormData("featuredDurationDays", days)}
                              className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${featuredDuration === days
                                ? "border-primary bg-primary/5 text-primary shadow-sm"
                                : "border-border hover:border-primary/50 hover:bg-blue-50/10 dark:hover:bg-blue-950/10"
                                }`}
                            >
                              <span className="font-bold mb-1">{days}일 노출</span>
                              <span className="text-sm font-semibold">+{cost}P</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* [한글 주석] 영수증 UI 리팩토링: 이질적이었던 검은색 패널(bg-slate-900) 대신 라이트/다크 모드에 모두 자연스러운 연파란색 배경의 카드 형태로 변경 */}
                  <div className="bg-blue-50/30 dark:bg-blue-950/10 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 md:p-8 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-10 -mt-10 blur-2xl pointer-events-none select-none" />

                    <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-foreground">
                      <Wallet className="w-5 h-5 text-primary" />
                      최종 결제 정보
                    </h3>

                    <div className="space-y-4">
                      <div className="flex justify-between items-center pb-4 border-b border-slate-200/60 dark:border-slate-800 text-muted-foreground">
                        <span>현재 보유 포인트</span>
                        <span className="font-medium text-lg text-foreground">{currentPoints.toLocaleString()} P</span>
                      </div>

                      <div className="space-y-2 pb-4 border-b border-slate-200/60 dark:border-slate-800">
                        <div className="flex justify-between items-center text-muted-foreground">
                          <span>기본 매물 게시 ({duration}개월)</span>
                          <span className="text-foreground">-{listingRequiredPoints.toLocaleString()} P</span>
                        </div>
                        {isFeatured && (
                          <div className="flex justify-between items-center text-primary">
                            <span>추천 매물 노출 ({featuredDuration}일)</span>
                            <span className="font-semibold">-{featuredPoints.toLocaleString()} P</span>
                          </div>
                        )}
                      </div>

                      <div className="flex justify-between items-center text-muted-foreground">
                        <span>총 차감 예정 포인트</span>
                        <span className="font-semibold text-lg text-destructive">-{totalRequiredPoints.toLocaleString()} P</span>
                      </div>

                      <div className="flex justify-between items-center pt-2 mt-2 border-t border-slate-200/80 dark:border-slate-800">
                        <span className="font-bold text-lg text-foreground">결제 후 잔여 포인트</span>
                        <span className={`font-black text-2xl ${remainingPoints < 0 ? "text-destructive" : "text-primary"}`}>
                          {remainingPoints.toLocaleString()} P
                        </span>
                      </div>
                    </div>

                    {/* [한글 주석] 포인트 부족 경고창: 카드 내부 톤에 맞도록 가독성 높은 적색 톤박스로 구성 */}
                    {remainingPoints < 0 && (
                      <div className="mt-6 bg-destructive/10 border border-destructive/20 rounded-xl p-4 text-sm text-destructive dark:text-red-400">
                        보유 포인트가 부족합니다. 먼저 포인트를 충전해 주세요.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 5: 완료 (기존 Step 4) */}
              {currentStep === 5 && (
                <div className="py-12 text-center animate-in fade-in duration-300">
                  <div className="mx-auto w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mb-6">
                    <CheckCircle2 className="h-10 w-10 text-success" />
                  </div>
                  <h2 className="text-2xl font-bold text-foreground">매물 등록이 완료되었습니다!</h2>
                  <p className="mt-2 text-muted-foreground">
                    등록한 매물은 검토 후 게시됩니다. (평균 1시간 이내)
                  </p>
                  {/* [한글 주석] 완료 화면에 마이페이지 등록 확인 버튼을 추가하고 클릭 시 router.refresh()로 데이터 갱신 동기화 처리 */}
                  <div className="mt-8 flex justify-center gap-4 flex-wrap">
                    <Button onClick={handleReset} variant="outline" className="rounded-xl">
                      새 매물 등록
                    </Button>
                    <Button
                      onClick={() => {
                        router.push("/mypage?tab=listings")
                        router.refresh()
                      }}
                      className="rounded-xl font-bold"
                    >
                      등록한 매물 확인 (마이페이지)
                    </Button>
                  </div>
                </div>
              )}

              {/* Navigation Buttons */}
              {currentStep < (isEditMode ? 4 : 5) && (
                <>
                  {/* [한글 주석] 수동으로 주소를 직접 입력했으나 올바른 행정구역(시도, 시군구)이 매칭되지 않은 경우 경고 메시지 배너 출력 */}
                  {currentStep === 1 && formData.address && (!formData.region || !formData.district) && (
                    <div className="mb-4 rounded-xl border border-destructive/20 bg-destructive/5 p-3.5 text-xs text-destructive flex items-start gap-2.5 animate-in fade-in duration-300">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">주소 행정구역 매칭 실패:</span> 입력하신 주소에서 시/도(예: 서울, 경기 등) 및 시/군/구(예: 강남구, 김포시 등) 행정구역이 감지되지 않았습니다. 올바른 행정관청 명칭이 주소 문자열에 포함되도록 정확하게 직접 기입하시거나, 우측의 <strong className="underline">주소검색</strong> 버튼을 클릭하여 입력해 주세요.
                      </div>
                    </div>
                  )}

                  <Separator className="my-6" />
                  <div className="flex justify-between">
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        onClick={() => setCurrentStep(prev => prev - 1)}
                        disabled={currentStep === 1}
                        type="button"
                      >
                        <ChevronLeft className="h-4 w-4 mr-2" />
                        이전
                      </Button>
                      {/* [한글 주석] 수정 모드일 때 안전장치(confirm)와 함께 원래의 상세페이지로 라우팅하는 수정 취소 버튼 추가 */}
                      {isEditMode && (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            if (confirm("수정을 취소하고 원래 상세페이지로 돌아가시겠습니까?")) {
                              router.push(`/listings/${editId}`)
                            }
                          }}
                          type="button"
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/5"
                        >
                          수정 취소
                        </Button>
                      )}
                    </div>



                    {isEditMode ? (
                      // 수정 모드일 때의 제어 흐름
                      currentStep < 3 ? (
                        <Button
                          onClick={() => setCurrentStep(prev => prev + 1)}
                          disabled={!canProceed()}
                          type="button"
                        >
                          다음
                          <ChevronRight className="h-4 w-4 ml-2" />
                        </Button>
                      ) : (
                        <Button
                          onClick={handleSubmit}
                          disabled={!canProceed() || isSubmitting}
                          type="button"
                        >
                          {isSubmitting ? "수정 중..." : "매물 수정 완료"}
                        </Button>
                      )
                    ) : (
                      // 신규 등록 모드일 때의 제어 흐름
                      currentStep < 4 ? (
                        <Button
                          onClick={() => setCurrentStep(prev => prev + 1)}
                          disabled={!canProceed()}
                          type="button"
                        >
                          다음
                          <ChevronRight className="h-4 w-4 ml-2" />
                        </Button>
                      ) : (
                        <Button
                          onClick={handleSubmit}
                          disabled={!canProceed() || isSubmitting}
                          type="button"
                        >
                          {isSubmitting ? "등록 중..." : "결제 및 등록 완료"}
                        </Button>
                      )
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Help Text */}
          {currentStep < (isEditMode ? 4 : 5) && (
            <div className="mt-6 rounded-lg border border-primary/20 bg-primary/5 p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div className="text-sm">
                  <div className="font-medium text-primary">* 표시 필수항목을 모두 입력하셔야 다음 &gt; 버튼이 활성화됩니다.</div>
                  <p className="mt-1 text-muted-foreground">
                    주소 입력은 지역(예:서울,경기)과 시/군/구(예:강남구,김포시)를 반드시 포함하여 입력해야 합니다.<br />
                    상세정보에서 '매물제목'은 반드시 입력해야 합니다. <br />
                    유튜브 동영상 링크는 없으면 그대로 두고 다음으로 진행하면 됩니다.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />

      {/* 로그인 및 회원가입 유도를 위한 팝업 모달 */}
      <AuthModal
        open={authModalOpen}
        defaultTab={authModalTab}
        onOpenChange={setAuthModalOpen}
        onAuthSuccess={() => {
          // 인증이 성공적으로 완료되면 최신 로그인 세션 데이터를 동기화하기 위해 페이지를 리프레시함
          router.refresh()
        }}
      />
      {/* [한글 주석] 계정 정보 미등록 회원 진입 차단 및 마이페이지 유도 안내 모달 팝업 추가 */}
      <Dialog open={accountModalOpen} onOpenChange={setAccountModalOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <AlertCircle className="w-5 h-5 text-amber-500" /> 계정 정보 등록 필요
            </DialogTitle>
            <DialogDescription className="text-slate-700 pt-3 leading-relaxed">
              나의 계정정보를 등록한 회원만 진행할 수 있습니다.<br />
              아래 버튼을 통해 회원 유형 선택, 항목 입력 후 정보 저장을 완료해주세요.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 pt-4">
            <Button variant="outline" onClick={() => setAccountModalOpen(false)} className="rounded-xl">
              취소
            </Button>
            <Button
              onClick={() => {
                setAccountModalOpen(false)
                router.push("/mypage")
              }}
              className="bg-primary hover:bg-primary/90 font-bold rounded-xl"
            >
              나의 계정 정보 입력하기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* 카카오(Daum) 우편번호 서비스 API 스크립트 CDN 로드 */}
      <Script src="//t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js" strategy="lazyOnload" />
    </div>
  )
}

export default function NewListingPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1 flex flex-col items-center justify-center py-40 bg-muted/10">
          <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
          <p className="text-sm text-muted-foreground font-semibold">로딩 중...</p>
        </main>
        <Footer />
      </div>
    }>
      <NewListingPageContent />
    </Suspense>
  )
}
