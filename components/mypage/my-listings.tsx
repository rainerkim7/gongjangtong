"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Building2, 
  MapPin, 
  Eye, 
  Edit2, 
  Trash2, 
  Search, 
  Plus, 
  ArrowRight,
  Maximize2,
  Heart,
  FileText
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { deletePropertyAction } from "@/actions/property";
import { toast } from "sonner";
import { formatPrice, formatKoreanAmount } from "@/lib/format";
import { formatNumberWithFinanceManwon } from "@/lib/property-utils";
import { Sparkles } from "lucide-react";
import { FeaturedUpgradeModal } from "./featured-upgrade-modal";
import { Badge } from "@/components/ui/badge";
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

interface Property {
  id: string;
  title: string;
  property_type: string;
  transaction_type: string;
  region: string;
  district: string;
  land_area: number;
  price: number;
  deposit: number;
  images: string[];
  views: number;
  created_at: string;
  likes_count?: [{ count: number }];
  is_featured: boolean;
  agent_memo?: string;
  address: string;
  detail_address?: string;
  total_floor_area?: number;
  property_number?: string;
}

export function MyListings() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [upgradePropertyId, setUpgradePropertyId] = useState<string | null>(null);
  
  // [한글 주석] 중개사 전용 메모 관리를 위한 상태
  const [memoProperty, setMemoProperty] = useState<Property | null>(null);
  const [memoText, setMemoText] = useState("");
  const [savingMemo, setSavingMemo] = useState(false);
  // [한글 주석] 중개사 전용 메모 뷰어를 위한 상태
  const [viewMemoProperty, setViewMemoProperty] = useState<Property | null>(null);

  const supabase = createClient();

  const fetchProperties = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("properties")
        .select(`
          *,
          likes_count: property_likes(count)
        `)
        .eq("agent_id", user.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("[MyListings] 매물 조회 오류:", error.message, error.details);
        // [한글 주석] Failed to fetch 혹은 Network 관련 일시적 장애인 경우 사용자에게 별도 안내를 제공합니다.
        if (error.message?.includes("fetch") || error.message?.includes("Network") || error.message?.includes("Failed")) {
          toast.error("일시적인 네트워크 지연이 발생했습니다. 인터넷 연결을 확인하거나 새로고침해 주세요.");
        } else {
          toast.error("매물 정보를 불러오는 데 실패했습니다. DB 테이블 또는 외래 키(property_likes) 설정을 확인해 주세요.");
        }
      } else if (data) {
        setProperties(data as any);
      }
    } catch (err: any) {
      // [한글 주석] API 요청 실패 또는 JS 런타임 예외가 던져진 경우의 예외 복구 및 알림 처리
      console.error("[MyListings] 예외 발생:", err);
      toast.error("데이터 로드 중 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties();
  }, [supabase]);

  const handleDelete = async (id: string) => {
    if (!confirm("정말 이 매물을 삭제하시겠습니까? 관련 문의 내역도 모두 삭제됩니다.")) return;
    
    const result = await deletePropertyAction(id);
    if (result.success) {
      toast.success("매물이 성공적으로 삭제되었습니다.");
      fetchProperties();
    } else {
      toast.error(`삭제 실패: ${result.error}`);
    }
  };

  // [한글 주석] 매물 메모 저장 핸들러 함수
  const handleSaveMemo = async () => {
    if (!memoProperty) return;
    setSavingMemo(true);
    try {
      const { error } = await supabase
        .from("properties")
        .update({ agent_memo: memoText })
        .eq("id", memoProperty.id);

      if (error) throw error;

      toast.success("메모가 성공적으로 저장되었습니다.");
      setMemoProperty(null);
      // 화면 갱신을 위해 데이터 재호출
      fetchProperties();
    } catch (err: any) {
      console.error("[MyListings] 메모 저장 실패:", err.message || err);
      toast.error("메모 저장에 실패했습니다. DB 연결을 확인해 주세요.");
    } finally {
      setSavingMemo(false);
    }
  };

  // [한글 주석] 메모 모달 열기 핸들러 함수
  const handleOpenMemo = (property: Property) => {
    setMemoProperty(property);
    setMemoText(property.agent_memo || "");
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-border/50 shadow-sm">
        {/* [한글 주석] 스피너의 색상을 프로젝트 메인 색상(primary)으로 변경합니다. */}
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
        <p className="text-muted-foreground animate-pulse font-medium">매물 정보를 불러오고 있습니다...</p>
      </div>
    );
  }

  if (properties.length === 0) {
    return (
      <div className="text-center py-24 bg-white rounded-2xl border border-border/50 shadow-sm px-6">
        <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center mx-auto mb-6">
          <Building2 className="w-10 h-10 text-muted-foreground/50" />
        </div>
        <h3 className="text-xl font-bold text-foreground mb-2">아직 등록한 매물이 없습니다</h3>
        <p className="text-muted-foreground max-w-md mx-auto mb-8">
          내 매물을 등록하고 잠재 고객들과 소통해 보세요! 공장, 토지, 창고 등 어떤 매물이든 가능합니다.
        </p>
        <Link 
          href="/listings/new" 
          /* [한글 주석] '첫 매물 등록하기' 버튼의 색상을 primary 및 hover 스타일로 매핑합니다. */
          className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-6 py-3 rounded-xl transition-all shadow-md group cursor-pointer"
        >
          첫 매물 등록하기
          <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 relative">
      <div className="flex items-center justify-between mb-2">
        {/* [한글 주석] 헤더 텍스트 및 좌측 장식 라인 데코를 primary 색상으로 통일합니다. */}
        <h2 className="text-xl font-black text-foreground flex items-center gap-2">
          <div className="w-2 h-6 bg-primary rounded-full" />
          내가 등록한 매물
          <span className="text-primary ml-1">{properties.length}건</span>
        </h2>
        {/* [한글 주석] 신규 등록 버튼의 텍스트 및 배경 효과를 primary로 조정합니다. */}
        <Link 
          href="/listings/new" 
          className="text-sm font-bold text-primary hover:text-primary/80 px-4 py-2 bg-primary/5 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          신규 등록
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {properties.map((property: Property) => {
          const isCurrentlyPremium = !!property.is_featured;
          // [한글 주석] 매물 카드의 hover 테두리 효과를 primary/30으로 수정합니다.
          return (
          <div 
            key={property.id} 
            className="bg-white rounded-2xl border border-border/60 overflow-hidden hover:shadow-xl hover:border-primary/30 transition-all group flex flex-col h-full"
          >
            {/* Image section */}
            <div className="relative aspect-video w-full overflow-hidden">
              <Image 
                src={property.images && property.images.length > 0 ? property.images[0] : "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=600&fit=crop"} 
                alt={property.title}
                fill
                /* [한글 주석] fill 속성을 사용하므로 반응형 이미지 다운로드 최적화를 위한 sizes 속성 추가 */
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                className="object-cover group-hover:scale-110 transition-transform duration-700"
              />
              {/* [한글 주석] 추천매물 배지만 이미지 위에 절대 배치로 유지 */}
              {isCurrentlyPremium && (
                <div className="absolute top-3 left-3 flex gap-2">
                  <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-md flex items-center gap-1 shadow-lg shadow-amber-500/30">
                    <Sparkles className="w-3 h-3" />
                    추천매물
                  </span>
                </div>
              )}
              <div className="absolute bottom-3 right-3 flex gap-2">
                {/* [한글 주석] 이미지 카드 내 조회수 배지의 배경색을 흰색으로 변경하고, 아이콘은 파란색, 글자는 검은색으로 변경합니다. */}
                <div className="bg-white text-black border border-border/40 text-[10px] font-bold px-2.5 py-1 rounded-md flex items-center gap-1 shadow-lg">
                  <Eye className="w-3 h-3 text-blue-500" />
                  {property.views.toLocaleString()}
                </div>
                <div className="bg-white text-black border border-border/40 text-[10px] font-bold px-2.5 py-1 rounded-md flex items-center gap-1 shadow-lg">
                  <Heart className="w-3 h-3 text-red-500" />
                  {property.likes_count?.[0]?.count || 0}
                </div>
              </div>
            </div>

            {/* Content area */}
            <div className="p-5 flex flex-col flex-1">
              {/* [한글 주석] 제목 위에 매물유형 배지, 거래유형 배지, 매물번호를 가로 방향으로 정렬 */}
              <div className="flex items-center gap-2 mb-1.5">
                <Badge variant="outline" className="text-xs">
                  {property.property_type === 'factory_warehouse' ? '공장/창고' : 
                   property.property_type === 'knowledge_industry_center' ? '지식산업센터' : 
                   property.property_type === 'factory_site' ? '공장부지' : 
                   property.property_type === 'land' ? '토지' : 
                   property.property_type === 'building' ? '건물' : '매물'}
                </Badge>
                {/* [한글 주석] 거래유형 배지를 매물유형 배지 우측에 표시합니다. */}
                <Badge variant="secondary" className="text-xs">
                  {property.transaction_type === 'sale' ? '매매' : 
                   property.transaction_type === 'rent' ? '임대' : property.transaction_type}
                </Badge>
                {property.property_number && (
                  <span className="text-xs text-muted-foreground font-medium">
                    매물번호 {property.property_number}
                  </span>
                )}
              </div>
              <div className="flex items-start gap-1.5 text-xs text-muted-foreground mb-2">
                <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                <p className="font-medium leading-relaxed">{property.address} {property.detail_address || ""}</p>
              </div>
              
              {/* [한글 주석] 매물명 호버 색상을 프로젝트 테마 accent(Teal)로 매치시킵니다. */}
              <h3 className="font-extrabold text-lg text-foreground mb-3 line-clamp-1 group-hover:text-primary transition-colors">
                {property.title}
              </h3>

              <div className="flex items-center justify-between gap-2 mb-4">
                {/* [한글 주석] 가격 텍스트를 primary 색상으로 지정합니다. */}
                <p className="text-xl font-black text-primary">
                  {property.transaction_type === 'rent'
                    ? `${property.deposit ? `보증금 ${formatKoreanAmount(property.deposit)}` : ""}${property.deposit && property.price ? " / " : ""}${property.price ? `월 ${formatKoreanAmount(property.price)}` : ""}`
                    : (property.price ? formatKoreanAmount(property.price) : "문의")
                  }
                </p>
                <div className="flex flex-col text-right text-[11px] text-muted-foreground font-semibold leading-tight shrink-0">
                  <div>대지: {property.land_area ? Math.round(Number(property.land_area) * 0.3025) : 0}평</div>
                  <div>연면적: {property.total_floor_area ? Math.round(Number(property.total_floor_area) * 0.3025) : 0}평</div>
                </div>
              </div>

              {/* [한글 주석] 중개사 전용 매도자 요구사항 및 거래 상담 메모 요약 영역 */}
              {/* 메모 박스 전체 클릭 시 읽기 전용 뷰어창이 뜨도록 설계되었습니다. */}
              <div 
                onClick={() => setViewMemoProperty(property)}
                className="mb-4 p-3 bg-slate-50 hover:bg-slate-100/50 border border-slate-100 rounded-xl transition-all text-xs cursor-pointer hover:shadow-sm active:scale-[0.995]"
              >
                <div className="flex items-center text-[11px] font-bold text-slate-500 mb-1">
                  <span className="flex items-center gap-1 text-primary">
                    <FileText className="w-3 h-3 text-primary/70" />
                    중개사 메모 (비공개)
                  </span>
                </div>
                <p className="text-slate-600 line-clamp-2 leading-relaxed whitespace-pre-wrap">
                  {property.agent_memo || "등록된 요구사항 및 상담 메모가 없습니다. 클릭하여 자세히 보기"}
                </p>
              </div>

              {/* Action buttons */}
              <div className="mt-auto grid grid-cols-4 gap-2 pt-4 border-t border-border/60">
                <button 
                  onClick={() => setUpgradePropertyId(property.id)}
                  className="p-2.5 bg-amber-50 hover:bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center transition-colors"
                  title="추천매물 등록"
                >
                  <Sparkles className="w-4 h-4" />
                </button>
                <Link 
                  href={`/listings/${property.id}`}
                  className="p-2.5 bg-secondary hover:bg-secondary/80 text-muted-foreground rounded-xl flex items-center justify-center transition-colors"
                  title="자세히 보기"
                >
                  <Search className="w-4 h-4" />
                </Link>
                <Link 
                  href={`/listings/new?id=${property.id}`}
                  className="p-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center transition-colors"
                  title="수정하기"
                >
                  <Edit2 className="w-4 h-4" />
                </Link>
                <button 
                  onClick={() => handleDelete(property.id)}
                  className="p-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl flex items-center justify-center transition-colors"
                  title="삭제하기"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )})}
      </div>

      {upgradePropertyId && (
        <FeaturedUpgradeModal 
          propertyId={upgradePropertyId}
          onClose={() => setUpgradePropertyId(null)}
          onSuccess={fetchProperties}
        />
      )}

      {/* [한글 주석] 중개사 전용 매물 메모 작성/수정 모달 다이얼로그 */}
      <Dialog open={!!memoProperty} onOpenChange={(open) => !open && setMemoProperty(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              중개사 전용 매물 메모 (비공개)
            </DialogTitle>
            <DialogDescription>
              이 메모는 매물 등록자(중개사) 본인에게만 노출되는 비공개 영역입니다.<br />
              매도자의 주요 요구사항, 거래 상담 이력 등을 자유롭게 관리하세요.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-3">
            <div className="text-sm font-bold text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-100">
              매물명: <span className="text-primary font-black">{memoProperty?.title}</span>
            </div>
            <Textarea
              value={memoText}
              onChange={(e) => setMemoText(e.target.value)}
              placeholder="예: 매도인 희망 평당가 530만원선 고수 중, 6월 중 잔금 가능자 선호, 기계 설비 인수 협의 필요..."
              rows={8}
              className="resize-none"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMemoProperty(null)}>
              취소
            </Button>
            <Button onClick={handleSaveMemo} disabled={savingMemo}>
              {savingMemo ? "저장 중..." : "메모 저장"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* [한글 주석] 중개사 전용 매물 메모 뷰어 모달 다이얼로그 (수정 창과 동일한 primary 테마로 통일) */}
      <Dialog open={!!viewMemoProperty} onOpenChange={(open) => !open && setViewMemoProperty(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              중개사 전용 매물 메모 조회 (비공개)
            </DialogTitle>
            <DialogDescription>
              이 메모는 매물 등록자(중개사) 본인만 열람 가능한 비공개 상담 이력입니다.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="text-sm font-bold text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-100">
              매물명: <span className="text-primary font-black">{viewMemoProperty?.title}</span>
            </div>
            {/* 읽기 전용 메모 영역 */}
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 min-h-[180px] max-h-[320px] overflow-y-auto shadow-inner">
              {viewMemoProperty?.agent_memo ? (
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap font-medium">
                  {viewMemoProperty.agent_memo}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground italic text-center py-12">
                  등록된 요구사항 및 거래 상담 메모가 없습니다.
                </p>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button 
              variant="outline" 
              className="border-border text-foreground hover:bg-secondary font-bold"
              onClick={() => {
                if (viewMemoProperty) {
                  setMemoProperty(viewMemoProperty);
                  setMemoText(viewMemoProperty.agent_memo || "");
                  setViewMemoProperty(null);
                }
              }}
            >
              수정하기
            </Button>
            <Button 
              onClick={() => setViewMemoProperty(null)}
            >
              닫기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
