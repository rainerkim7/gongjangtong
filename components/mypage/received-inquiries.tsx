"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  MessageSquare, 
  Calendar, 
  User, 
  ExternalLink,
  ArrowRight,
  Send,
  CheckCircle2,
  Clock
} from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { ko } from "date-fns/locale/ko";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface Inquiry {
  id: string;
  user_id: string;
  name: string;
  message: string;
  reply_message: string | null;
  replied_at: string | null;
  created_at: string;
  property_id: string;
  properties: {
    title: string;
    id: string;
    agent_id: string;
  };
  users?: {
    name: string;
    user_role?: string;
    company_name?: string | null;
  } | null;
}

export function ReceivedInquiries() {
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const supabase = createClient();

  const handleConvertToChat = async (inquiry: Inquiry) => {
    if (!inquiry.user_id) {
      toast.error("문의 유저 정보가 누락되어 공장톡을 시작할 수 없습니다.");
      return;
    }

    // 1. 상대방이 탈퇴회원인지 체크
    const { data: partnerData } = await supabase
      .from("users")
      .select("deleted_at")
      .eq("id", inquiry.user_id)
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
        .eq("buyer_id", inquiry.user_id)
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

      // 4. creator_id를 현재 로그인한 판매자(user.id)로 주어 RPC 실행
      const { data: result, error: rpcError } = await supabase.rpc("open_chat_by_creator", {
        p_property_id: inquiry.property_id,
        p_buyer_id: inquiry.user_id,
        p_seller_id: user.id,
        p_creator_id: user.id,
        p_first_message: `보내주신 매물 문의에 대한 실시간 대화를 위해 공장톡 대화방을 개설했습니다.`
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

  const fetchInquiries = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      setLoading(false);
      return;
    }

    // [한글 주석] 내 매물에 달린 문의를 불러올 때, properties 테이블의 소유주 식별 컬럼이 agent_id이므로 해당 필드로 관계 조인하여 필터링합니다.
    // [한글 주석] 보낸 사람의 실시간 이름을 표기하기 위해 users 테이블을 조인하여 가져옵니다.
    const { data, error } = await (supabase
      .from("property_inquiries") as any)
      .select(`
        *,
        properties!inner (
          id,
          title,
          agent_id
        ),
        users (
          name,
          user_role,
          company_name
        )
      `)
      .eq("properties.agent_id", user.id)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setInquiries(data as unknown as Inquiry[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchInquiries();
  }, [supabase]);

  const handleSendReply = async (inquiryId: string) => {
    if (!replyText.trim()) {
      toast.error("답장 내용을 입력해 주세요.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { error: updateError } = await (supabase
        .from("property_inquiries") as any)
        .update({
          reply_message: replyText,
          replied_at: new Date().toISOString(),
        })
        .eq("id", inquiryId);

      if (updateError) {
        console.error("[Inquiry Reply Error]:", updateError);
        throw updateError;
      }

      toast.success("답장이 성공적으로 전송되었습니다!");
      setReplyingTo(null);
      setReplyText("");
      fetchInquiries(); // 목록 갱신
    } catch (error: any) {
      toast.error("답장 전송 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-border shadow-sm">
        {/* [한글 주석] 스피너의 색상을 primary로 수정합니다. */}
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
        <p className="text-muted-foreground animate-pulse font-medium">문의 내역을 불러오고 있습니다...</p>
      </div>
    );
  }

  if (inquiries.length === 0) {
    return (
      <div className="text-center py-24 bg-white rounded-3xl border border-border/50 shadow-sm px-6">
        <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center mx-auto mb-6">
          <MessageSquare className="w-10 h-10 text-muted-foreground/50" />
        </div>
        <h3 className="text-xl font-bold text-foreground">접수된 문의가 없습니다</h3>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-black text-foreground flex items-center gap-2">
        {/* [한글 주석] 장식용 장식선 바를 오렌지에서 primary 색상으로 수정합니다. */}
        <div className="w-2 h-6 bg-primary rounded-full" />
        받은 문의함 목록 ({inquiries.length})
      </h2>

      <div className="grid grid-cols-1 gap-6">
        {inquiries.map((inquiry) => (
          /* [한글 주석] 카드 테두리 호버 효과를 accent/30으로 세련되게 변경합니다. */
          <div key={inquiry.id} className="bg-white rounded-3xl border border-border/80 shadow-sm overflow-hidden transition-all hover:border-accent/30">
            <div className="p-6">
              {/* Info Header */}
              <div className="flex items-center justify-between mb-4 pb-4 border-b border-border/50">
                <div className="flex items-center gap-2">
                   {/* [한글 주석] 유저 아이콘 색상을 primary로 교정합니다. */}
                   <User className="w-4 h-4 text-primary" />
                   {/* [한글 주석] users 조인을 통해 가져온 실시간 이름을 우선 표기하고, 없을 경우 기존 name을 폴백으로 사용합니다. */}
                   {/* [한글 주석] 공인중개사인 경우 중개사무소 상호명을 최우선으로 표시합니다. */}
                   <span className="font-bold text-sm">
                     {inquiry.users?.user_role === "REALTOR" && inquiry.users?.company_name
                       ? inquiry.users.company_name
                       : (inquiry.users?.name || inquiry.name || "이름 없음")}님
                   </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Calendar className="w-3.5 h-3.5" />
                  {format(new Date(inquiry.created_at), "yyyy-MM-dd HH:mm", { locale: ko })}
                </div>
              </div>

              {/* Inquiry Content */}
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest bg-secondary px-2 py-0.5 rounded">문의 내용</span>
                  {/* [한글 주석] 매물 링크를 기존 /property/에서 현재 매물 상세 페이지 경로인 /listings/로 교정하고 텍스트 색상도 변경합니다. */}
                  <Link href={`/listings/${inquiry.property_id}`} className="text-sm font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer">
                    [매물] {inquiry.properties.title} <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <p className="p-4 bg-slate-50/50 rounded-2xl text-sm font-medium leading-relaxed">
                  {inquiry.message || "별도의 문의 내용 없이 연락을 요청하셨습니다."}
                </p>
              </div>

              {/* Reply Section */}
              {inquiry.reply_message ? (
                <div className="space-y-4">
                  {/* [한글 주석] 답변 노출 카드 영역 배경과 텍스트를 primary 색상 계열로 교체합니다. */}
                  <div className="p-5 bg-primary/5 rounded-2xl border border-primary/10">
                     <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-primary">
                           <CheckCircle2 className="w-4 h-4" />
                           <span className="text-xs font-black uppercase tracking-widest">나의 답변</span>
                        </div>
                        <span className="text-[10px] text-muted-foreground">
                          {format(new Date(inquiry.replied_at!), "yyyy-MM-dd HH:mm", { locale: ko })}
                        </span>
                     </div>
                     <p className="text-sm font-semibold text-foreground leading-relaxed">
                        {inquiry.reply_message}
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
              ) : replyingTo === inquiry.id ? (
                <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                  {/* [한글 주석] 답변 작성 입력창 테두리를 accent/30으로 매치시킵니다. */}
                  <Textarea
                    placeholder="문의한 고객님께 답변 글을 입력하세요..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="min-h-[120px] rounded-2xl border-accent/30 bg-white"
                  />
                  <div className="flex justify-end gap-2">
                    {/* [한글 주석] 답장 전송 및 취소 버튼에 primary 및 hover 스타일을 맵핑합니다. */}
                    <Button 
                      className="w-36 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl h-11 transition-all cursor-pointer"
                      onClick={() => handleSendReply(inquiry.id)}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? "전송 중..." : "답장 전송하기"}
                    </Button>
                    <Button 
                      variant="outline" 
                      className="w-24 rounded-xl h-11 border-border/60 hover:bg-secondary transition-all cursor-pointer"
                      onClick={() => setReplyingTo(null)}
                      disabled={isSubmitting}
                    >
                      취소
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end gap-2.5">
                  <Button 
                    variant="outline"
                    className="h-11 rounded-2xl border-primary/40 text-primary font-bold px-4 gap-2 cursor-pointer hover:bg-primary/5"
                    onClick={() => handleConvertToChat(inquiry)}
                  >
                    <MessageSquare className="w-4 h-4 text-[#00C73C]" />
                    공장톡 실시간 대화
                  </Button>
                  {/* [한글 주석] 답장하기 버튼의 색상과 그림자 효과를 primary 및 hover 스타일로 매치합니다. */}
                  <Button 
                    className="w-36 bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-11 rounded-2xl gap-2 shadow-lg shadow-primary/10 cursor-pointer"
                    onClick={() => {
                      setReplyingTo(inquiry.id);
                      setReplyText("");
                    }}
                  >
                    <Send className="w-4 h-4" />
                    답장하기
                  </Button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
