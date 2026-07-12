import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { HeroSearch } from "@/components/home/hero-search"
import { FeaturedListings } from "@/components/home/featured-listings"
import { CategorySection } from "@/components/home/category-section"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { mapPropertyData } from "@/lib/property-utils"

// [한글 주석] force-dynamic 대신 ISR(Incremental Static Regeneration)을 적용합니다.
// 추천 매물은 자주 바뀌지 않으므로 5분(300초) 캐시를 사용하여 TTFB를 대폭 단축시킵니다.
export const revalidate = 300

export default async function HomePage() {
  let listings: any[] = []
  
  try {
    // [한글 주석] ISR 호환을 위해 cookies()에 의존하는 서버 클라이언트 대신
    // 환경 변수에서 직접 anon 클라이언트를 생성합니다. (쿠키 없음 → 정적 캐싱 가능)
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    )
    // [한글 주석] select('*') 대신 카드 표시에 필요한 컬럼만 조회하여 네트워크 전송량을 절감합니다.
    const { data, error } = await supabase
      .from("properties")
      .select(`
        id,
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
      `)
      .eq("is_featured", true)
      .eq("property_status", "active") // [한글 주석] 활성화(게시 중) 상태의 매물만 메인 추천 영역에 노출되도록 필터를 동기화합니다.
      .order("created_at", { ascending: false })
      .limit(24)

    if (data && !error) {
      listings = data.map(mapPropertyData)
    }
  } catch (err) {
    console.error("Home featured listings fetch error:", err)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <HeroSearch />
        <FeaturedListings initialListings={listings} />
        {/* 매물 유형별 검색 카드 섹션 */}
        <CategorySection />
      </main>
      <Footer />
    </div>
  )
}
