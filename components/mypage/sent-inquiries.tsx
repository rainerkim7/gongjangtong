"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  History, 
  Calendar, 
  ChevronRight, 
  ExternalLink,
  MessageCircle,
  Clock,
  CheckCircle2,
  Building2,
  MessageSquare,
  User
} from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { ko } from "date-fns/locale/ko";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

// [한글 주석] properties 테이블의 id 컬럼은 UUID(문자열) 타입이므로 number 대신 string으로 선언합니다.
// property_id 재생성 과정에서 기존 행의 property_id가 NULL일 수 있으므로 properties도 null 허용으로 처리합니다.
interface Inquiry {
  id: string;
  user_id: string;
  message: string;
  reply_message: string | null;
  replied_at: string | null;
  created_at: string;
  property_id: string | null;
  // [한글 주석] DB에 새로 추가된 읽음 여부 필드를 인터페이스에 반영합니다.
  is_reply_read: boolean;
  properties: {
    title: string;
    id: string;
    agent_id: string;
    users?: {
      name: string;
      user_role?: string;
      company_name?: string | null;
    } | null;
  } | null;
}

export function SentInquiries() {
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const handleConvertToChat = async (inquiry: Inquiry) => {
    if (!inquiry.property_id || !inquiry.properties?.agent_id) {
      toast.error("매물 혹은 대화 상대 정보가 누락되어 공장톡을 시작할 수 없습니다.");
      return;
    }

    // 1. 상대방(중개사)이 탈퇴회원인지 체크
    const { data: partnerData } = await supabase
      .from("users")
      .select("deleted_at")
      .eq("id", inquiry.properties.agent_id)
      .single();

    if (partnerData && partnerData.deleted_at) {
      toast.error("탈퇴한 회원과는 공장톡을 시작할 수 없습니다.");
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // 2. 기존 대화방 존재 여부 확인
      const { data: existingRoom } = await supabase
        .from("chat_rooms")
        .select("id")
        .eq("property_id", inquiry.property_id)
        .eq("buyer_id", user.id)
        .maybeSingle();

      if (existingRoom) {
        if (confirm("이미 개설된 공장톡 대화방이 존재합니다.\n추가 포인트 차감 없이 해당 대화방으로 즉시 이동하시겠습니까?")) {
          // 기존 방이 있으나 삭제된 상태면 복원
          await supabase
            .from("chat_rooms")
            .update({ buyer_deleted_at: null, seller_deleted_at: null })
            .eq("id", existingRoom.id);

          toast.success("기존 공장톡 대화방으로 이동합니다.");
          window.location.href = `/mypage?tab=chat&room=${existingRoom.id}`;
        }
        return;
      }

      // 3. 신규 개설을 위한 포인트 차감 확인
      const { data: settings } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "point_policy")
        .maybeSingle();

      const chatCost = (settings?.value as any)?.chat_open_cost ?? 100;

      if (!confirm(`실시간 공장톡 대화를 시작하시겠습니까?\n대화방을 개설하시는 회원님의 지갑에서 ${chatCost}포인트가 결제(차감)됩니다.`)) {
        return;
      }

      // 4. creator_id를 현재 로그인한 구매자(user.id)로 주어 RPC 실행
      const { data: result, error: rpcError } = await supabase.rpc("open_chat_by_creator", {
        p_property_id: inquiry.property_id,
        p_buyer_id: user.id,
        p_seller_id: inquiry.properties.agent_id,
        p_creator_id: user.id,
        p_first_message: `보내드린 매물 문의에 대한 실시간 대화를 위해 공장톡 대화방을 개설했습니다.`
      });

      if (rpcError) throw rpcError;

      if (result && result.success) {
        toast.success(`${chatCost}포인트가 결제되었습니다. 실시간 공장톡으로 이동합니다.`);
        window.location.href = `/mypage?tab=chat&room=${result.room_id}`;
      } else {
        toast.error(result.error || "공장톡 전환에 실패했습니다.");
      }
    } catch (err: any) {
      console.error("[Inquiry -> Chat] 전환 오류:", err);
      toast.error("공장톡 전환 중 오류가 발생했습니다.");
    }
  };

  useEffect(() => {
    const fetchMySentInquiries = async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        setLoading(false);
        return;
      }

      // 내가 보낸 문의만 가져오기
      const { data, error } = await (supabase
        .from("property_inquiries") as any)
        .select(`
          *,
          properties (
            id,
            title,
            agent_id,
            users (
              name,
              user_role,
              company_name
            )
          )
        `)
        .eq("user_id", user.id) // 내 user_id인 것만 필터링
        .order("created_at", { ascending: false });

      if (!error && data) {
        // [한글 주석] property_id가 NULL인 레거시 행(코럼 재생성 시 발생)은 필터링하여 렌더링 에러를 예방합니다.
        const validInquiries = (data as any[]).filter((item: any) => item.property_id && item.properties);

        // [한글 주석] 보낸 문의함 진입 시, 읽지 않은 답변을 모두 읽음 처리합니다.
        const hasUnread = validInquiries.some((item: any) => item.reply_message && !item.is_reply_read);
        if (hasUnread) {
          // 1. DB 업데이트 수행
          await (supabase.from("property_inquiries") as any)
            .update({ is_reply_read: true })
            .eq("user_id", user.id)
            .eq("is_reply_read", false)
            .not("reply_message", "is", null);

          // 2. [한글 주석] 로컬 상태에도 즉시 반영하여 UI 렌더링을 갱신합니다.
          const readInquiries = validInquiries.map((item: any) => ({
            ...item,
            is_reply_read: item.reply_message ? true : item.is_reply_read
          }));
          setInquiries(readInquiries as any);
        } else {
          setInquiries(validInquiries as any);
        }
      }
      setLoading(false);
    };

    fetchMySentInquiries();
  }, [supabase]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-border shadow-sm">
        {/* [한글 주석] 스피너의 색상을 primary로 수정합니다. */}
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
        <p className="text-muted-foreground animate-pulse font-medium">내가 보낸 문의 내역을 불러오고 있습니다...</p>
      </div>
    );
  }

  if (inquiries.length === 0) {
    return (
      <div className="text-center py-24 bg-white rounded-3xl border border-border/50 shadow-sm px-6">
        <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center mx-auto mb-6">
          <History className="w-10 h-10 text-muted-foreground/50" />
        </div>
        <h3 className="text-xl font-bold text-foreground mb-2">보낸 문의가 없습니다</h3>
        <p className="text-muted-foreground mb-8">관심 있는 매물에 문의를 남기면 이곳에서 관리할 수 있습니다.</p>
        {/* [한글 주석] 기존 레거시 경로인 /search를 /listings로 고치고, 버튼 색상도 primary 스타일로 변경합니다. */}
        <Link href="/listings" className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-6 py-3 rounded-xl transition-all shadow-md cursor-pointer">
          매물 탐색하러 가기 <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-black text-foreground flex items-center gap-2">
        {/* [한글 주석] 좌측 데코 바 색상을 primary로 교체합니다. */}
        <div className="w-2 h-6 bg-primary rounded-full" />
        {/* [한글 주석] 사용자 요청에 따라 상단 렌더링 제목을 '내가 보낸 문의 내역'에서 '보낸 문의함 목록'으로 변경합니다. */}
        보낸 문의함 목록 ({inquiries.length})
      </h2>

      <div className="grid grid-cols-1 gap-5">
        {inquiries.map((inquiry) => (
          /* [한글 주석] 카드 테두리 호버 효과를 primary/20으로 변경합니다. */
          <div key={inquiry.id} className="bg-white rounded-3xl border border-border/70 overflow-hidden shadow-sm transition-all hover:border-primary/20">
            <div className="p-6">
              {/* Info Header */}
              <div className="flex items-center justify-between mb-4 pb-4 border-b border-border/50">
                <div className="flex items-center gap-2">
                   <User className="w-4 h-4 text-primary" />
                    <span className="font-bold text-sm">
                      상대: {inquiry.properties?.users?.user_role === "REALTOR" && inquiry.properties?.users?.company_name
                        ? inquiry.properties.users.company_name
                        : (inquiry.properties?.users?.name || "매물 등록자")}
                    </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Calendar className="w-3.5 h-3.5" />
                  {format(new Date(inquiry.created_at), "yyyy-MM-dd HH:mm", { locale: ko })}
                </div>
              </div>

              {/* Header */}
              <div className="flex items-start justify-between mb-5">
                <Link href={`/listings/${inquiry.property_id ?? ''}`} className="group flex items-center gap-3 cursor-pointer">
                   {/* [한글 주석] 아이콘의 호버 배경 및 텍스트 색상을 primary로 수정합니다. */}
                   <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                     <Building2 className="w-5 h-5 text-muted-foreground group-hover:text-primary" />
                   </div>
                   <div>
                     <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">문의한 매물</p>
                     {/* [한글 주석] properties가 null인 경우 옵셔널 체이닝으로 안전하게 접근합니다. */}
                     <p className="text-sm font-black text-foreground underline-offset-4 group-hover:underline">{inquiry.properties?.title ?? '매물 정보 없음'}</p>
                   </div>
                </Link>
              <div className={cn(
                  "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5",
                  inquiry.reply_message 
                    ? "bg-emerald-50 text-emerald-600 border-emerald-100" 
                    : "bg-slate-50 text-slate-500 border-slate-100"
                )}>
                  {/* [한글 주석] 읽지 않은 새 답변에는 뱨간 폄인트 표시 */}
                  {inquiry.reply_message && !inquiry.is_reply_read && (
                    <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                  )}
                  {inquiry.reply_message 
                    ? (inquiry.is_reply_read ? "답변 도착" : "🔔 새 답변")
                    : "답변 미도착"}
                </div>
              </div>

              {/* Inquiry Message */}
              <div className="relative pl-6 py-3 border-l-2 border-border mb-6">
                 <div className="absolute top-0 -left-1.5 w-3 h-3 bg-white border-2 border-border rounded-full" />
                 <p className="text-sm text-foreground leading-relaxed font-semibold">
                    {inquiry.message || "매물에 대한 문의를 남겼습니다."}
                  </p>
              </div>

              {/* Reply Section */}
              {inquiry.reply_message ? (
                <div className="space-y-4">
                  {/* [한글 주석] 읽지 않은 새 답변은 테두리를 하이라이트하여 시각적으로 구분합니다. */}
                  <div className={cn(
                    "rounded-2xl p-5 border animate-in fade-in slide-in-from-bottom-2 duration-500",
                    !inquiry.is_reply_read
                      ? "bg-red-50/60 border-red-200 ring-1 ring-red-200"
                      : "bg-primary/5 border-primary/10"
                  )}>
                     <div className="flex items-center gap-2 mb-3 text-primary">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                          <MessageCircle className="w-4 h-4 fill-primary/10" />
                        </div>
                        {/* [한글 주석] 매물 소유자 대신 실시간 매물 등록자(agent)의 가입 이름을 표시합니다. */}
                        {/* [한글 주석] 공인중개사인 경우 중개사무소 상호명을 최우선으로 표시합니다. */}
                        <span className="text-xs font-black uppercase tracking-widest">
                          {inquiry.properties?.users?.user_role === "REALTOR" && inquiry.properties?.users?.company_name
                            ? `[${inquiry.properties.users.company_name}]의 답변`
                            : (inquiry.properties?.users?.name 
                              ? `매물 등록자 [${inquiry.properties.users.name}]의 답변` 
                              : "매물 등록자의 답변")}
                        </span>
                     </div>
                     <p className="text-sm text-foreground leading-relaxed font-bold pl-1">
                        {inquiry.reply_message}
                     </p>
                     <p className="text-[10px] text-muted-foreground/60 mt-3 pl-1">
                       {format(new Date(inquiry.replied_at!), "yyyy-MM-dd HH:mm", { locale: ko })}
                     </p>
                  </div>
                  <div className="flex justify-end">
                    <Button 
                      variant="outline"
                      className="h-11 rounded-2xl border-primary/40 text-primary font-bold px-4 gap-2 cursor-pointer shadow-sm hover:bg-primary/5"
                      onClick={() => handleConvertToChat(inquiry)}
                    >
                      <MessageSquare className="w-4 h-4 text-[#00C73C]" />
                      공장톡 실시간 대화
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50/30 rounded-2xl border border-dashed border-border/50 flex items-center justify-center text-[10px] font-bold text-muted-foreground/60 gap-1.5">
                     <Clock className="w-3.5 h-3.5 animate-pulse" />
                     판매자가 아직 소중한 문의를 확인 중입니다. 답변이 도착하면 여기에 표시됩니다.
                  </div>
                  <div className="flex justify-end">
                    <Button 
                      variant="outline"
                      className="h-11 rounded-2xl border-primary/40 text-primary font-bold px-4 gap-2 cursor-pointer shadow-sm hover:bg-primary/5"
                      onClick={() => handleConvertToChat(inquiry)}
                    >
                      <MessageSquare className="w-4 h-4 text-[#00C73C]" />
                      공장톡 실시간 대화
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
