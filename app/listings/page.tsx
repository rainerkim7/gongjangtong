// [한글 주석] listings/page.tsx — Server Component 진입점
// 초기 데이터를 서버에서 조회하여 Client Component에 전달함으로써
// 초기 로딩 스피너 없이 즉시 매물 목록을 표시합니다. (FCP 개선, SEO 지원)
import { createClient } from "@/lib/supabase/server"
import { mapPropertyData, MappedProperty } from "@/lib/property-utils"
import { syncExpiredProperties } from "@/actions/property"
import ListingsPage from "./listings-client"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "매물찾기 | 공장통",
  description: "전국 공장, 창고, 공장부지, 토지, 건물 매물을 검색하세요. 공인중개사와 직접 소통하며 합리적인 거래를 경험하세요.",
}

// [한글 주석] 매물 목록 페이지는 필터링이 많으므로 캐시하지 않습니다.
export const dynamic = "force-dynamic"

export default async function ListingsServerPage() {
  let initialListings: MappedProperty[] = []
  let initialTotal = 0

  // [한글 주석] 매물을 불러오기 전, 기간이 만료된 active 매물들을 실시간으로 expired 상태로 동기화합니다.
  await syncExpiredProperties()

  try {
    const supabase = await createClient()
    // [한글 주석] 필요한 컬럼만 선택하여 초기 12개 매물 조회
    const { data, error, count } = await supabase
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
      .order("created_at", { ascending: false })
      .range(0, 11)

    if (data && !error) {
      initialListings = data.map(mapPropertyData)
      initialTotal = count ?? 0
    }
  } catch (err) {
    console.error("Listings initial fetch error:", err)
  }

  return (
    <ListingsPage
      initialListings={initialListings}
      initialTotal={initialTotal}
    />
  )
}
