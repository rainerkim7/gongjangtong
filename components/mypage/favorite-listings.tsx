"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Building2, 
  MapPin, 
  Eye, 
  Heart, 
  Search,
  Maximize2,
  Trash2,
  MessageCircle,
  MessageSquare
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";
import { formatPrice, formatKoreanAmount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";


interface Property {
  id: string;
  title: string;
  type: string;
  property_type?: string;    // [한글 주석] 매물 유형 (factory_warehouse, knowledge_industry_center 등)
  transaction_type?: string; // [한글 주석] 거래 유형 (sale, rent)
  region: string;
  district: string;
  area: number;
  price: number;
  deposit: number;
  monthly_rent: number;
  images: string[];
  views: number;
  address: string;
  detail_address?: string;
  land_area?: number;
  total_floor_area?: number;
  agent_id: string;
  property_number?: string;
}

const regionLabels: Record<string, string> = {
  seoul: "서울",
  gyeonggi: "경기",
  incheon: "인천",
  busan: "부산",
  daegu: "대구",
  gwangju: "광주",
  daejeon: "대전",
  ulsan: "울산",
  sejong: "세종",
  gangwon: "강원",
  chungbuk: "충북",
  chungnam: "충남",
  jeonbuk: "전북",
  jeonnam: "전남",
  gyeongbuk: "경북",
  gyeongnam: "경남",
  jeju: "제주",
};

// [한글 주석] 매물 유형 영문 코드 → 한글 라벨 매핑
const propertyTypeLabels: Record<string, string> = {
  factory_warehouse: "공장 창고",
  knowledge_industry_center: "지식산업센터",
  factory_site: "공장 부지",
  land: "토지",
  building: "건물",
};

// [한글 주석] 거래 유형 영문 코드 → 한글 라벨 매핑
const transactionTypeLabels: Record<string, string> = {
  sale: "매매",
  rent: "임대",
};


export function FavoriteListings() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showContactDialog, setShowContactDialog] = useState(false);
  const [contactMessage, setContactMessage] = useState("");
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
    };
    getUser();
  }, [supabase]);

  const fetchFavorites = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    // 찜한 매물 ID 목록 가져오기
    const { data: likeData, error: likeError } = await (supabase
      .from("property_likes") as any)
      .select("property_id")
      .eq("user_id", user.id);

    if (likeError || !likeData || likeData.length === 0) {
      setProperties([]);
      setLoading(false);
      return;
    }

    // [한글 주석] properties 테이블의 primary key가 UUID(문자열)이므로, 찜 목록에서 받아온 property_id를 Number가 아닌 String으로 처리하여 찜 매핑 에러를 예방합니다.
    const propertyIds = Array.from(new Set(
      likeData
        .map((item: any) => String(item.property_id))
        .filter((id: string) => !!id)
    ));
    
    if (propertyIds.length === 0) {
      setProperties([]);
      setLoading(false);
      return;
    }

    // 해당 매물 정보들 가져오기
    const { data, error } = await (supabase
      .from("properties") as any)
      .select("*")
      .in("id", propertyIds)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setProperties(data as any);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchFavorites();
  }, [supabase]);

  const removeFavorite = async (id: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    try {
      const { error } = await (supabase
        .from("property_likes") as any)
        .delete()
        .eq("property_id", id)
        .eq("user_id", user.id);

      if (error) throw error;
      
      setProperties(prev => prev.filter(p => p.id !== id));
      toast.success("관심 매물에서 삭제되었습니다.");
    } catch (err) {
      toast.error("삭제 중 오류가 발생했습니다.");
    }
  };

  // 문의 팝업 열기
  const openContactDialog = (property: Property) => {
    setSelectedProperty(property);
    setContactMessage("");
    setShowContactDialog(true);
  };

  // 매물 문의 등록 핸들러
  const handleContact = async () => {
    if (!currentUser) {
      toast.error("로그인이 필요한 서비스입니다.");
      return;
    }
    if (!selectedProperty) return;
    if (!contactMessage.trim()) {
      toast.error("문의 내용을 입력하세요.");
      return;
    }

    if (selectedProperty.agent_id === currentUser.id) {
      toast.error("본인이 등록한 매물에는 문의를 보낼 수 없습니다.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from("property_inquiries")
        .insert({
          property_id: selectedProperty.id,
          user_id: currentUser.id,
          message: contactMessage.trim()
        });

      if (error) throw error;

      toast.success("문의가 성공적으로 전달되었습니다.");
      setShowContactDialog(false);
      setContactMessage("");
    } catch (err: any) {
      toast.error(`문의 전송에 실패했습니다. (${err.message || err})`);
    } finally {
      setSubmitting(false);
    }
  };

  // 공장톡 1:1 대화방 개설 및 이동 핸들러
  const handleChatNavigation = async (property: Property) => {
    if (!currentUser) {
      toast.error("로그인이 필요한 서비스입니다.");
      return;
    }

    const agentId = property.agent_id;
    if (currentUser.id === agentId) {
      toast.error("자신의 매물에는 채팅을 시작할 수 없습니다.");
      return;
    }

    setSubmitting(true);
    try {
      const { data: existingRoom } = await supabase
        .from("chat_rooms")
        .select("id")
        .eq("property_id", property.id)
        .eq("buyer_id", currentUser.id)
        .maybeSingle();

      if (existingRoom) {
        toast.info("기존 대화방으로 이동합니다.");
        router.push("/mypage?tab=chat");
        return;
      }

      const { data: settings } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "point_policy")
        .maybeSingle();

      const chatCost = (settings?.value as any)?.chat_open_cost ?? 100;

      if (!window.confirm(`공장톡 대화를 시작하시겠습니까?\n(${chatCost}포인트가 차감됩니다.)`)) {
        return;
      }

      const { data: result, error: rpcError } = await supabase.rpc("open_chat_v2", {
        p_property_id: property.id,
        p_buyer_id: currentUser.id,
        p_seller_id: agentId,
        p_first_message: `안녕하세요, '${property.title}' 매물에 대해 상세 문의드립니다.`
      });

      if (rpcError) throw rpcError;

      if (result && !result.success) {
        toast.error(result.error || "대화방 생성에 실패했습니다.");
        return;
      }

      toast.success(`${chatCost}포인트가 차감되었습니다. 공장톡 대화방이 개설되었습니다!`);
      router.push("/mypage?tab=chat");
    } catch (err: any) {
      console.error("채팅 개설 오류:", err);
      toast.error(`채팅 시작 중 오류가 발생했습니다: ${err.message || "알 수 없는 오류"}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-border/50">
        {/* [한글 주석] 스피너의 핑크색을 테마 강조색인 accent(Teal)로 이식합니다. */}
        <div className="w-10 h-10 border-4 border-accent/20 border-t-accent rounded-full animate-spin mb-4" />
        <p className="text-muted-foreground font-medium animate-pulse">관심 매물을 불러오는 중입니다...</p>
      </div>
    );
  }

  if (properties.length === 0) {
    return (
      <div className="text-center py-24 bg-white rounded-3xl border border-border/50 shadow-sm px-6">
        {/* [한글 주석] 찜한 매물 없음 화면의 빈 하트 아이콘 배경을 핑크에서 accent/5 및 accent로 변경합니다. */}
        <div className="w-20 h-20 bg-accent/5 rounded-full flex items-center justify-center mx-auto mb-6">
          <Heart className="w-10 h-10 text-accent/50" />
        </div>
        <h3 className="text-xl font-bold text-foreground mb-2">찜한 매물이 없습니다</h3>
        <p className="text-muted-foreground max-w-md mx-auto mb-8">
          마음에 드는 매물을 '하트'를 눌러 저장해 보세요! 언제든지 다시 확인하실 수 있습니다.
        </p>
        {/* [한글 주석] 이전 프로젝트의 경로인 /search를 현재 프로젝트의 매물 목록 경로인 /listings로 교정하고 버튼 색상도 변경합니다. */}
        <Link 
          href="/listings" 
          className="inline-flex items-center gap-2 bg-accent hover:bg-accent/90 text-accent-foreground font-bold px-6 py-3 rounded-xl transition-all shadow-md group cursor-pointer"
        >
          매물 둘러보기
          <Search className="w-4 h-4 group-hover:scale-110 transition-transform" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-xl font-black text-foreground flex items-center gap-2">
          {/* [한글 주석] 헤더 뱃지 바 및 찜 개수의 핑크색을 테마 강조색인 accent로 통합합니다. */}
          <div className="w-2 h-6 bg-primary rounded-full" />
          관심 매물 목록
          <span className="text-primary ml-1">{properties.length}건</span>
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {properties.map((property) => (
          <div key={property.id} className="relative flex flex-col h-full">
            <Link 
              href={`/listings/${property.id}`}
              /* [한글 주석] 카드 전체 영역을 링킹하고 호버 효과를 적용합니다. */
              className="bg-white rounded-2xl border border-border/60 overflow-hidden hover:shadow-xl hover:border-accent/30 transition-all group flex flex-col h-full cursor-pointer"
            >
              {/* Image section */}
              <div className="relative aspect-video w-full overflow-hidden">
                <Image 
                  src={property.images && property.images.length > 0 ? property.images[0] : "/images/factory-placeholder.jpg"} 
                  alt={property.title}
                  fill
                  /* [한글 주석] fill 속성을 사용하므로 반응형 이미지 다운로드 최적화를 위한 sizes 속성 추가 */
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  className="object-cover group-hover:scale-110 transition-transform duration-700"
                />
              </div>

              {/* Content area */}
              <div className="p-5 flex flex-col flex-1">
              {/* [한글 주석] 매물유형/거래유형 배지와 매물번호를 한 줄에 배치 */}
                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                  {property.property_type && (
                    <Badge variant="outline" className="text-[11px] px-2 py-0.5 font-semibold">
                      {propertyTypeLabels[property.property_type] ?? property.property_type}
                    </Badge>
                  )}
                  {property.transaction_type && (
                    <Badge variant="secondary" className="text-[11px] px-2 py-0.5 font-semibold">
                      {transactionTypeLabels[property.transaction_type] ?? property.transaction_type}
                    </Badge>
                  )}
                  {property.property_number && (
                    <span className="text-xs text-muted-foreground font-medium">
                      매물번호 {property.property_number}
                    </span>
                  )}
                </div>
                <div className="flex items-start gap-1.5 text-xs text-muted-foreground mb-2">
                  <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                  <p className="font-medium leading-relaxed">
                    {property.address} {property.detail_address || ""}
                  </p>
                </div>
                
                {/* [한글 주석] 제목 호버 시 색상을 테마 accent로 변경합니다. */}
                <h3 className="font-extrabold text-lg text-foreground mb-3 line-clamp-1 group-hover:text-primary transition-colors">
                  {property.title}
                </h3>

                <div className="flex items-center justify-between gap-2 mb-4">
                  {/* [한글 주석] 가격 텍스트의 핑크색을 테마 accent로 교체합니다. */}
                  <p className="text-xl font-black text-primary">
                    {property.transaction_type === "rent"
                      ? `${property.deposit ? `보증금 ${formatKoreanAmount(property.deposit)}` : ""}${property.deposit && property.price ? " / " : ""}${property.price ? `월 ${formatKoreanAmount(property.price)}` : ""}`
                      : (property.price ? formatKoreanAmount(property.price) : "문의")
                    }
                  </p>
                  
                  {/* [한글 주석] 문의 및 대화 아이콘 버튼 그룹 (Link 이벤트 전파 방지 처리) */}
                  <div className="flex items-center gap-1 shrink-0 z-10">
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        openContactDialog(property);
                      }}
                      className="p-1.5 text-muted-foreground hover:text-primary hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                      title="문의하기"
                    >
                      <MessageCircle className="w-5 h-5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleChatNavigation(property);
                      }}
                      className="p-1.5 text-[#00C73C] hover:text-[#00B135] hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                      title="공장톡 대화"
                    >
                      <MessageSquare className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* 대지면적 및 연면적 상세 노출 (구분선 적용) */}
                <div className="flex flex-col gap-1.5 mb-4 text-sm text-muted-foreground font-semibold border-t border-dashed border-border/60 pt-3">
                  <div className="flex items-center gap-1.5">
                    <Maximize2 className="w-3 h-3 shrink-0" />
                    <span>
                      대지면적: {property.land_area ? `${Math.round(Number(property.land_area) * 0.3025)}평 (${Number(property.land_area).toLocaleString()}㎡)` : "-"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Maximize2 className="w-3 h-3 shrink-0" />
                    <span>
                      연면적: {property.total_floor_area ? `${Math.round(Number(property.total_floor_area) * 0.3025)}평 (${Number(property.total_floor_area).toLocaleString()}㎡)` : "-"}
                    </span>
                  </div>
                </div>
              </div>
            </Link>

            {/* [한글 주석] 찜 취소 하트 버튼은 Link 전파를 방지하기 위해 형제 노드로 배치하고 absolute z-10 처리합니다. */}
            <div className="absolute top-3 right-3 z-10">
              <button 
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  removeFavorite(property.id);
                }}
                className="text-red-500 hover:text-red-600 transition-colors group/heart cursor-pointer p-1"
              >
                <Heart className="w-5 h-5 group-hover/heart:scale-110 transition-transform" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* [한글 주석] 매물 문의하기 Dialog 공용 모달 */}
      <Dialog open={showContactDialog} onOpenChange={setShowContactDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>매물 문의하기</DialogTitle>
            <DialogDescription>
              궁금한 점을 문의해 주세요. 등록한 중개사가 빠르게 답변드립니다.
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
            <Button variant="outline" onClick={() => setShowContactDialog(false)} disabled={submitting}>
              취소
            </Button>
            <Button onClick={handleContact} disabled={!contactMessage || submitting}>
              {submitting ? "보내는 중..." : "문의 보내기"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
