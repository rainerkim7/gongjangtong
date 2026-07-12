"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Send, 
  User, 
  Building2,
  MoreVertical,
  Phone,
  Loader2,
  CircleDollarSign,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Calendar,
  Clock,
  CalendarCheck,
  Plus,
  Trash2,
  Paperclip,
  FileText,
  Download,
  File
} from "lucide-react";
import { format } from "date-fns";
import { ko } from "date-fns/locale/ko";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface VisitSlot {
  date: string;
  time: string;
}

interface Message {
  id: string;
  room_id: string;
  sender_id: string;
  message: string;
  created_at: string;
  is_read: boolean;
  message_type: 'text' | 'offer' | 'visit' | 'file';
  file_url?: string;
  file_name?: string;
  offer_id?: string;
  visit_id?: string;
  price_offers?: {
    id: string;
    offer_price: number;
    status: 'pending' | 'accepted' | 'rejected' | 'withdrawn';
    sender_id: string;
  };
  property_visits?: {
    id: string;
    slots: VisitSlot[];
    selected_slot: VisitSlot | null;
    status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
    visitor_id: string;
  };
}

// [한글 주석] 가격 제안 상태를 한글로 변환하는 매핑 함수입니다.
const getOfferStatusLabel = (status?: string) => {
  if (!status) return "";
  const s = status.toLowerCase();
  switch (s) {
    case 'pending': return '대기 중';
    case 'accepted': return '수락됨';
    case 'rejected': return '거절됨';
    case 'withdrawn': return '철회됨';
    default: return status;
  }
};

// [한글 주석] 가격 제안 상태 뱃지의 디자인 톤을 부드러운 파스텔 톤으로 정의합니다.
const getOfferStatusStyles = (status?: string) => {
  if (!status) return "";
  const s = status.toLowerCase();
  switch (s) {
    case 'pending':
      return 'bg-amber-50 text-amber-700 border-amber-200/60';
    case 'accepted':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/60';
    case 'rejected':
      return 'bg-red-50 text-red-700 border-red-200/60';
    case 'withdrawn':
      return 'bg-slate-50 text-slate-400 border-slate-100';
    default:
      return 'bg-slate-50 text-slate-600 border-slate-200/60';
  }
};

export function GongjangTalk({ roomId, onRoomRead }: { roomId: string; onRoomRead?: () => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [room, setRoom] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  
  // Modals
  const [isOfferDialogOpen, setIsOfferDialogOpen] = useState(false);
  const [offerPrice, setOfferPrice] = useState("");
  
  const [isVisitDialogOpen, setIsVisitDialogOpen] = useState(false);
  const [proposedSlots, setProposedSlots] = useState<VisitSlot[]>([
    { date: format(new Date(), "yyyy-MM-dd"), time: "14:00" }
  ]);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  const fetchMessages = async () => {
    try {
      const { data: msgData, error } = await supabase
        .from("chat_messages")
        .select(`
          *,
          price_offers (
            id,
            offer_price,
            status,
            sender_id
          ),
          property_visits (
            id,
            slots,
            selected_slot,
            status,
            visitor_id
          )
        `)
        .eq("room_id", roomId)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("[GongjangTalk] 메시지 로드 오류:", error.message, error.details);
        toast.error("대화 내용을 불러오지 못했습니다. DB 테이블 및 관계 설정을 확인해주세요.");
        return;
      }

      if (msgData) {
        setMessages(msgData as any);
      }
    } catch (err: any) {
      console.error("[GongjangTalk] 메시지 페치 중 예외 발생:", err);
    }
  };

  useEffect(() => {
    const initChat = async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setCurrentUser(user);

      // [한글 주석] 헤더 표시에 필요한 컬럼만 조회합니다 (존재하지 않는 컬럼 제거: user_id, monthly_rent)
      const { data: roomData, error: roomError } = await supabase
        .from("chat_rooms")
        .select(`
          *,
          properties (
            title,
            images,
            property_number
          )
        `)
        .eq("id", roomId)
        .single();

      if (roomError) {
        console.error("[GongjangTalk] 대화방 조회 오류:", roomError?.message, roomError?.code, roomError?.details);
      }

      if (roomData) {
        // [한글 주석] Step 1: properties 데이터를 즉시 반영하여 매물명, 매물번호가 지연 없이 표시됩니다.
        setRoom({ ...roomData, partner_name: "확인 중..." });

        // [한글 주석] Step 2: 상대방 UUID를 파악하고 users 테이블에서 이름 및 탈퇴 여부를 조회합니다.
        const isBuyer = roomData.buyer_id === user.id;
        const partnerId = isBuyer ? roomData.seller_id : roomData.buyer_id;

        if (partnerId) {
          const { data: partnerData, error: partnerError } = await (supabase as any)
            .from("users")
            .select("name, user_role, deleted_at, company_name")
            .eq("id", partnerId)
            .single();

          if (partnerError) {
            console.error("[GongjangTalk] 상대방 정보 조회 오류:", partnerError);
          }

          // [한글 주석] Step 3: 상대방 정보가 확인되면 room 상태(이름, 탈퇴 여부)를 업데이트합니다.
          // 공인중개사인 경우 '중개사무소 상호명'을 대화상대명으로 우선 표기합니다.
          const isPartnerDeleted = !partnerData || !!partnerData.deleted_at;
          let partnerName = "대화 상대";
          if (isPartnerDeleted) {
            partnerName = "탈퇴회원";
          } else if (partnerData) {
            if (partnerData.user_role === "REALTOR" && partnerData.company_name) {
              partnerName = partnerData.company_name;
            } else {
              partnerName = partnerData.name || "이름 없음";
            }
          }

          setRoom((prev: any) => ({ 
            ...prev, 
            partner_name: partnerName,
            is_partner_deleted: isPartnerDeleted
          }));
        }
      }
      await fetchMessages();

      // [한글 주석] 대화방 진입 시 해당 방의 미읽음 메시지만 선택적으로 읽음 처리하고, 사이드바 배지 수를 업데이트합니다.
      try {
        // 이 방의 미읽음 메시지 수 조회 (sender = 상대방)
        const { count: unreadCount } = await (supabase.from("chat_messages") as any)
          .select("id", { count: "exact", head: true })
          .eq("room_id", roomId)
          .eq("is_read", false)
          .neq("sender_id", user.id);

        if (unreadCount && unreadCount > 0) {
          // 이 방의 미읽음만 읽음 업데이트
          await (supabase.from("chat_messages") as any)
            .update({ is_read: true })
            .eq("room_id", roomId)
            .eq("is_read", false)
            .neq("sender_id", user.id);
        }

        // [한글 주석] 읽음 처리 완료 후 항상 콜백을 호출하여 사이드바 배지를 DB 기준으로 정확하게 재조회합니다.
        onRoomRead?.();
      } catch (e) {
        console.error("[GongjangTalk] 대화방 읽음 처리 오류:", e);
        // [한글 주석] 에러가 발생해도 콜백을 호출하여 배지를 최신 상태로 갱신 시도합니다.
        onRoomRead?.();
      }

      setLoading(false);
      setTimeout(scrollToBottom, 100);
    };

    initChat();

    const channel = supabase
      .channel(`room_${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages', filter: `room_id=eq.${roomId}` }, () => {
        fetchMessages();
        setTimeout(scrollToBottom, 50);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'price_offers' }, () => fetchMessages())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'property_visits' }, () => fetchMessages())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [roomId, supabase]);

  const isExpired = room?.expires_at ? new Date(room.expires_at) < new Date() : false;

  const handleExtendChat = async () => {
    if (!currentUser) return;
    
    // [한글 주석] 대화 상대가 탈퇴한 회원인 경우 기한 연장을 원천 차단합니다.
    if (room?.is_partner_deleted) {
      toast.error("탈퇴한 회원과의 대화는 기간을 연장할 수 없습니다.");
      return;
    }
    
    // 비용 가져오기
    const { data: settings } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "point_policy")
      .single();
    
    const extendCost = (settings?.value as any)?.chat_extend_cost || 300;

    if (!confirm(`대화 기간을 7일 연장하시겠습니까?\n(${extendCost}포인트가 차감됩니다.)`)) return;

    try {
      const { data, error } = await supabase.rpc('extend_chat_session', {
        p_room_id: roomId,
        p_user_id: currentUser.id
      });

      if (error) throw error;
      if (data.success) {
        toast.success("대화 기간이 7일 연장되었습니다.");
        // 방 정보 새로고침
        const { data: updatedRoom } = await supabase.from("chat_rooms").select("*").eq("id", roomId).single();
        // prev 사용 시 발생하는 타입 에러를 피하기 위해 현재 스코프의 room 상태를 직접 사용
        if (updatedRoom && room) {
          setRoom({ ...room, expires_at: updatedRoom.expires_at });
        }
      } else {
        toast.error(data.error || "연장 실패");
      }
    } catch (err) {
      toast.error("연장 처리 중 오류 발생");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("파일 크기는 10MB 이하만 가능합니다.");
      return;
    }

    setSending(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random().toString(36).substring(2)}_${Date.now()}.${fileExt}`;
      const filePath = `${roomId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('chat-attachments')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('chat-attachments')
        .getPublicUrl(filePath);

      // 포인트 차감 안내 및 전송 (RPC 사용)
      const { data: settings } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "point_policy")
        .single();
      
      const fileCost = (settings?.value as any)?.chat_file_cost || 500;

      if (!confirm(`파일을 전송하시겠습니까?\n(${fileCost}포인트가 차감됩니다.)`)) {
        // 취소 시 업로드된 파일 삭제 고려 가능하지만 여기서는 단순 처리
        setSending(false);
        return;
      }

      const { data: result, error: rpcError } = await supabase.rpc('send_chat_file_with_points', {
        p_room_id: roomId,
        p_sender_id: currentUser.id,
        p_file_name: file.name,
        p_file_url: publicUrl
      });

      if (rpcError) throw rpcError;

      if (result && !result.success) {
        toast.error(result.error || "포인트가 부족합니다.");
        return;
      }

      // 메시지 목록 업데이트 (실시간 채널이 처리하겠지만 즉각 반응을 위해)
      fetchMessages();
      toast.success("파일 전송 완료 및 포인트 차감");
    } catch (error: any) {
      console.error("Upload Error:", error);
      toast.error("파일 업로드 실패: " + (error.message || "알 수 없는 오류"));
    } finally {
      setSending(false);
      if (e.target) e.target.value = "";
    }
  };

  const handleSendMessage = async (type: 'text' | 'offer' | 'visit' | 'file' = 'text', linkedId?: string) => {
    if (type === 'text' && !newMessage.trim()) return;
    if (sending) return;

    let messageText = newMessage.trim();
    if (type === 'offer') messageText = "가격 제안을 보냈습니다.";
    if (type === 'visit') messageText = "방문 예약을 제안했습니다.";
    if (type === 'text') setNewMessage("");

    setSending(true);
    try {
      const payload: any = { room_id: roomId, sender_id: currentUser.id, message: messageText, message_type: type };
      if (type === 'offer') payload.offer_id = linkedId;
      if (type === 'visit') payload.visit_id = linkedId;

      const { data, error } = await (supabase.from("chat_messages") as any).insert(payload).select(`*, price_offers (*), property_visits (*)`).single();
      if (error) throw error;
      if (data) {
        setMessages((prev) => { if (prev.find(m => m.id === data.id)) return prev; return [...prev, data as Message]; });
        setTimeout(scrollToBottom, 50);
      }
    } catch (error) { toast.error("전송 실패"); } finally { setSending(false); }
  };

  const handleMakeOffer = async () => {
    const price = parseInt(offerPrice.replace(/[^0-9]/g, ""));
    if (isNaN(price) || price <= 0) { toast.error("금액 입력 오류"); return; }
    setSending(true);
    try {
      const { data: offer, error } = await (supabase.from("price_offers") as any).insert({ room_id: roomId, sender_id: currentUser.id, offer_price: price }).select().single();
      if (error) throw error;
      await handleSendMessage('offer', offer.id);
      setIsOfferDialogOpen(false); setOfferPrice("");
      toast.success("가격 제안 완료");
    } catch (error) { toast.error("오류 발생"); } finally { setSending(false); }
  };

  const handleUpdateOfferStatus = async (offerId: string, status: 'accepted' | 'rejected') => {
    try {
      const { error } = await (supabase.from("price_offers") as any).update({ status }).eq("id", offerId);
      if (error) throw error;
      const statusText = status === 'accepted' ? "수락" : "거절";
      await supabase.from("chat_messages").insert({ room_id: roomId, sender_id: currentUser.id, message: `제안을 ${statusText}했습니다.` });
      
      // [한글 주석] 가격 제안 상태 변경 성공 후, 즉각적으로 대화 내용을 다시 불러와 화면 UI(수락/거절 뱃지)를 갱신합니다.
      await fetchMessages();
      setTimeout(scrollToBottom, 50);

      toast.success(`제안 ${statusText} 완료`);
    } catch (error) { toast.error("실패"); }
  };

  const handleRequestVisit = async () => {
    setSending(true);
    try {
      const { data: visit, error } = await (supabase.from("property_visits") as any).insert({ room_id: roomId, visitor_id: currentUser.id, slots: proposedSlots }).select().single();
      if (error) throw error;
      await handleSendMessage('visit', visit.id);
      setIsVisitDialogOpen(false);
      setProposedSlots([{ date: format(new Date(), "yyyy-MM-dd"), time: "14:00" }]);
      toast.success("방문 예약 제안 완료");
    } catch (error) { toast.error("오류"); } finally { setSending(false); }
  };

  const handleSelectSlot = async (visitId: string, slot: VisitSlot) => {
    try {
      const { data, error } = await (supabase.from("property_visits") as any)
        .update({ selected_slot: slot, status: 'confirmed' })
        .eq("id", visitId)
        .select();

      if (error) {
        console.error("[GongjangTalk] property_visits 업데이트 실패:", error.message, error.details);
        throw error;
      }

      // 일정 확정 메시지 전송
      const { error: msgError } = await supabase
        .from("chat_messages")
        .insert({ 
          room_id: roomId, 
          sender_id: currentUser.id, 
          message: `일정 확정: ${slot.date} ${slot.time}` 
        });

      if (msgError) {
        console.error("[GongjangTalk] 일정 확정 메시지 전송 실패:", msgError.message, msgError.details);
        throw msgError;
      }

      // [한글 주석] 일정 확정 및 메시지 전송이 완료된 후, 즉각적으로 대화 내역 전체를 새로고침하여 확정된 예약 카드와 시스템 메시지를 지연 없이 노출합니다.
      await fetchMessages();
      setTimeout(scrollToBottom, 50);

      toast.success("예약 일정이 확정되었습니다.");
    } catch (error: any) { 
      console.error("[GongjangTalk] handleSelectSlot catch 에러:", error);
      toast.error("일정 확정에 실패했습니다: " + (error.message || "알 수 없는 오류")); 
    }
  };

  if (loading) return <div className="flex flex-col items-center justify-center h-[600px] bg-white rounded-3xl border"><Loader2 className="animate-spin mb-4" /><p>로딩 중...</p></div>;

  return (
    <div className="flex flex-col h-[750px] bg-slate-50 rounded-3xl border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
      {/* 대화창 헤더 */}
      <div className="bg-white px-4 py-3 border-b z-10 shadow-sm">
        {/* [한글 주석] 헤더 한 줄: 왼쪽(이미지+제목+상태) / 오른쪽(대화상대+매물번호) */}
        <div className="flex items-center gap-3">
          {/* 매물 썸네일 */}
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center border overflow-hidden shrink-0">
            {room?.properties?.images?.[0] ? <img src={room.properties.images[0]} alt="" className="w-full h-full object-cover" /> : <Building2 className="w-5 h-5 text-slate-300" />}
          </div>

          {/* 중앙: 매물 제목 + 실시간 상태 */}
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-sm text-foreground truncate">{room?.properties?.title || "로딩 중..."}</h3>
            <div className="flex items-center gap-2 mt-0.5">
              {room?.is_partner_deleted ? (
                <span className="text-[10px] text-red-500 font-bold">● 연결 끊김 (탈퇴회원)</span>
              ) : (
                <span className="text-[10px] text-emerald-600 font-bold">● 실시간 연결 중</span>
              )}
              {room?.is_partner_deleted ? (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-600">
                  대화 종료
                </span>
              ) : room?.expires_at ? (
                <span className={cn(
                  "text-[10px] font-bold px-1.5 py-0.5 rounded-full",
                  isExpired ? "bg-red-100 text-red-600" : "bg-blue-100 text-blue-600"
                )}>
                  {isExpired ? "대화 만료" : `${Math.max(0, Math.ceil((new Date(room.expires_at).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))}일 남음`}
                </span>
              ) : null}
            </div>
          </div>

          {/* [한글 주석] 우측: 대화상대 이름 + 매물번호를 한 줄 가로 정렬로 배치합니다. */}
          <div className="shrink-0 flex items-center gap-2.5">
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-400 font-semibold">대화 상대</span>
              <span className="text-sm font-extrabold text-foreground">
                {room?.partner_name || "확인 중..."}
              </span>
            </div>
            {room?.properties?.property_number && (
              <>
                <span className="text-slate-300 text-xs">|</span>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-slate-400 font-semibold">매물번호</span>
                  <span className="text-sm font-extrabold text-foreground">{room.properties.property_number}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">
        {messages.map((msg, index) => {
          const isMe = msg.sender_id === currentUser?.id;
          const isOffer = msg.message_type === 'offer' && msg.price_offers;
          const isVisit = msg.message_type === 'visit' && msg.property_visits;
          // [한글 주석] 일정 확정 자동 메시지 여부를 판별합니다.
          const isSystemConfirmed = msg.message?.startsWith("일정 확정:");

          return (
            <div key={msg.id} className={cn("flex items-start gap-2 max-w-[85%]", isMe ? "ml-auto flex-row-reverse" : "mr-auto")}>
              {!isMe && <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center mt-1"><User className="text-slate-400" /></div>}
              <div className={cn("space-y-1", isMe ? "text-right" : "text-left")}>
                {isOffer ? (
                  <div className={cn(
                    "p-5 rounded-2xl border-2 shadow-lg min-w-[240px] bg-white",
                    msg.price_offers?.status?.toLowerCase() === 'accepted'
                      ? "border-emerald-100"
                      : msg.price_offers?.status?.toLowerCase() === 'rejected'
                        ? "border-red-100"
                        : "border-accent/20"
                  )}>
                    {/* [한글 주석] 가격 제안 카드의 기본 테두리 색상을 부드러운 톤으로 변경합니다. */}
                    <div className="flex items-center gap-2 mb-2"><CircleDollarSign className="w-5 h-5 text-accent" /><span className="text-xs font-black text-slate-500">{isMe ? "내가 제안함" : "상대방의 제안"}</span></div>
                    <p className="text-2xl font-black text-primary mb-3">{msg.price_offers?.offer_price.toLocaleString()} <span className="text-sm font-bold">만원</span></p>
                    
                    {/* [한글 주석] 가격 제안 상태를 부드러운 톤의 한글 뱃지로 변경하여 표시합니다. */}
                    <div className={cn("py-1.5 px-3 rounded-xl text-center text-xs font-bold border", getOfferStatusStyles(msg.price_offers?.status))}>
                      {getOfferStatusLabel(msg.price_offers?.status)}
                    </div>

                    {msg.price_offers?.status?.toLowerCase() === 'pending' && (
                      !isMe ? (
                        <div className="flex gap-2 mt-3">
                          <Button className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white h-9 font-bold rounded-xl cursor-pointer" onClick={() => handleUpdateOfferStatus(msg.offer_id!, 'accepted')}>수락</Button>
                          <Button variant="outline" className="flex-1 border-red-200 text-red-500 hover:bg-red-50 h-9 font-bold rounded-xl cursor-pointer" onClick={() => handleUpdateOfferStatus(msg.offer_id!, 'rejected')}>거절</Button>
                        </div>
                      ) : <p className="mt-2.5 text-[10px] text-slate-400 font-bold text-center">상대방의 답변을 기다리는 중...</p>
                    )}
                  </div>
                ) : isVisit ? (
                  <div className={cn("p-5 rounded-2xl border-2 shadow-lg min-w-[260px] bg-white border-accent/20")}>
                    {/* [한글 주석] 방문 예약 카드의 테두리 및 아이콘 색상을 파란색에서 프로젝트 메인 accent(Teal)로 교정합니다. */}
                    <div className="flex items-center gap-2 mb-3"><CalendarCheck className="w-5 h-5 text-accent" /><span className="text-xs font-black text-slate-500">{isMe ? "방문 제안함" : "방문 요청받음"}</span></div>
                    <div className="space-y-2">
                      {msg.property_visits?.status === 'confirmed' ? (
                        /* [한글 주석] 확정 일정 안내 영역을 사용자 피드백에 따라 기존의 어두운 청록색 대신 부드럽고 밝은 청록색 틴트(--accent/10) 배경으로 완화하고 border를 추가합니다. */
                        <div className="p-3 bg-accent/10 text-accent rounded-xl border border-accent/20"><p className="text-[10px] font-bold opacity-80">확정 일정</p><p className="font-black text-sm">{msg.property_visits.selected_slot?.date} {msg.property_visits.selected_slot?.time}</p></div>
                      ) : msg.property_visits?.status === 'cancelled' ? <div className="p-2 bg-slate-100 text-slate-400 rounded-lg text-center text-xs">취소됨</div> : 
                        msg.property_visits?.slots.map((slot, i) => (
                          <div key={i} className="flex items-center justify-between p-2 bg-slate-50 rounded-lg border">
                            <span className="text-xs font-bold text-slate-700">{slot.date} {slot.time}</span>
                            {/* [한글 주석] 선택 버튼의 색상을 파란색에서 accent(Teal)로 변경합니다. */}
                            {!isMe && <Button size="sm" className="h-7 px-2 bg-accent hover:bg-accent/90 text-white font-bold text-[10px] cursor-pointer rounded-lg" onClick={() => handleSelectSlot(msg.visit_id!, slot)}>선택</Button>}
                          </div>
                        ))
                      }
                    </div>
                  </div>
                ) : msg.message_type === 'file' ? (
                  <div className={cn(
                    "p-4 rounded-2xl flex items-center gap-3 border shadow-sm min-w-[200px]",
                    isMe ? "bg-white border-slate-200 text-slate-800" : "bg-white border-slate-100 text-slate-800"
                  )}>
                    <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center text-red-500">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <p className="text-xs font-bold truncate">{msg.message}</p>
                      <p className="text-[10px] text-slate-400">PDF 문서</p>
                    </div>
                    <a 
                      href={msg.file_url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="p-2 rounded-full hover:bg-slate-100 text-slate-400 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                ) : isSystemConfirmed ? (
                  // [한글 주석] 일정 확정 자동 메시지는 확정일정 카드와 동일하게 밝은 청록색 틴트 배경을 사용하고, 글자는 가독성을 위해 선명한 검은색(text-slate-900)으로 표현합니다.
                  <div className={cn(
                    "p-4 rounded-2xl text-sm font-bold shadow-sm border text-center bg-accent/10 text-slate-900 border-accent/20",
                    isMe ? "rounded-tr-none" : "rounded-tl-none"
                  )}>
                    {msg.message}
                  </div>
                ) : (
                  <div className={cn("p-4 rounded-2xl text-sm font-medium shadow-sm", isMe ? "bg-primary/10 text-foreground rounded-tr-none border border-primary/15" : "bg-white text-slate-800 rounded-tl-none border border-slate-100")}>
                    {/* [한글 주석] 내가 보낸 텍스트 메시지의 말풍선 배경을 네이비에서 primary로, 텍스트 색상도 primary-foreground로 통일합니다. */}
                    {msg.message}
                  </div>
                )}
                <span className="text-[10px] text-muted-foreground block mt-1">{format(new Date(msg.created_at), "HH:mm")}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white border-t relative">
        {room?.is_partner_deleted ? (
          <div className="absolute inset-0 bg-white/80 z-20 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="text-center">
              <p className="text-sm font-bold text-red-600 mb-1">탈퇴한 회원과는 대화할 수 없습니다.</p>
              <p className="text-xs text-slate-400">기간 연장 및 메시지 전송 기능이 차단됩니다.</p>
            </div>
          </div>
        ) : isExpired ? (
          <div className="absolute inset-0 bg-white/80 z-20 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="text-center">
              <p className="text-sm font-bold text-slate-800 mb-2">대화 가능 기간이 만료되었습니다.</p>
              {/* [한글 주석] 기간 연장 버튼의 색상을 primary로 수정합니다. */}
              <Button onClick={handleExtendChat} className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl px-6 cursor-pointer">
                기간 연장하기 (포인트 차감)
              </Button>
            </div>
          </div>
        ) : null}
        {/* [한글 주석] 모바일 좁은 화면에서는 2줄(위: 입력창 w-full, 아래: 아이콘), 데스크톱(sm 이상)에서는 1줄(좌: 아이콘, 우: 입력창) 반응형 정렬 */}
        <div className="flex flex-col sm:flex-row-reverse sm:items-end gap-2.5">
          {/* 1. 메시지 입력창 + 전송 버튼 (모바일: 위 / 데스크톱: 우측) */}
          <div className="flex-1 w-full flex items-end gap-2 bg-slate-50 rounded-2xl p-2 border">
            <Textarea 
              placeholder={room?.is_partner_deleted ? "탈퇴한 회원과는 대화할 수 없습니다." : isExpired ? "기간을 연장해 주세요" : "메시지를 입력하세요..."} 
              className="flex-1 min-h-[44px] max-h-32 bg-transparent border-none focus-visible:ring-0 resize-none py-2 text-sm font-medium" 
              rows={1} 
              value={newMessage} 
              onChange={(e) => setNewMessage(e.target.value)} 
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !isExpired && !room?.is_partner_deleted) { e.preventDefault(); handleSendMessage(); } }}
              disabled={isExpired || room?.is_partner_deleted}
            />
            {/* [한글 주석] 메시지 전송 버튼의 색상을 primary로 수정합니다. */}
            <Button size="icon" className="h-10 w-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer" onClick={() => handleSendMessage()} disabled={!newMessage.trim() || sending || isExpired || room?.is_partner_deleted}><Send className="w-4 h-4" /></Button>
          </div>

          {/* 2. 아이콘 세 개 버튼들 (모바일: 아래 / 데스크톱: 좌측) */}
          <div className="flex gap-2 shrink-0">
            {/* [한글 주석] 가격 제안 퀵 버튼의 테두리 및 텍스트를 오렌지에서 accent(Teal)로 교정하며, title 툴팁 설명을 보완합니다. */}
            <Button variant="outline" size="icon" className="h-11 w-11 rounded-2xl border-2 border-accent/20 text-accent cursor-pointer" onClick={() => setIsOfferDialogOpen(true)} disabled={isExpired || room?.is_partner_deleted} title="가격 제안"><CircleDollarSign /></Button>
            {/* [한글 주석] 방문 일정 퀵 버튼의 테두리 및 아이콘 색상도 파란색에서 프로젝트 accent(Teal)로 통일하고 title 속성을 추가합니다. */}
            <Button variant="outline" size="icon" className="h-11 w-11 rounded-2xl border-2 border-accent/10 text-accent hover:bg-accent/5 cursor-pointer" onClick={() => setIsVisitDialogOpen(true)} disabled={isExpired || room?.is_partner_deleted} title="방문 일정 제안"><Calendar /></Button>
            <div className="relative">
              <input 
                type="file" 
                id="file-upload" 
                className="hidden" 
                accept=".pdf,image/*" 
                onChange={handleFileUpload}
                disabled={sending || isExpired || room?.is_partner_deleted}
              />
              {/* [한글 주석] 파일 첨부 퀵 버튼의 호버 텍스트 및 테두리를 primary로 변경합니다. */}
              <Button 
                variant="outline" 
                size="icon" 
                className="h-11 w-11 rounded-2xl border-2 border-slate-100 text-slate-400 hover:text-primary hover:border-primary/20 cursor-pointer"
                asChild
                disabled={isExpired || room?.is_partner_deleted}
              >
                <label htmlFor="file-upload" className={cn("cursor-pointer", (isExpired || room?.is_partner_deleted) && "pointer-events-none opacity-50")}>
                  <Paperclip className="w-5 h-5" />
                </label>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={isOfferDialogOpen} onOpenChange={setIsOfferDialogOpen}>
        <DialogContent className="sm:max-w-[400px] rounded-3xl p-0 overflow-hidden">
          {/* [한글 주석] 제안 다이얼로그의 헤더 배경색을 primary로 변경합니다. */}
          <div className="bg-primary p-8 text-center text-white">
            <DialogTitle className="text-2xl font-black">가격 제안</DialogTitle>
            <DialogDescription className="sr-only">
              상대방에게 희망 거래 가격을 제안하는 화면입니다.
            </DialogDescription>
          </div>
          {/* [한글 주석] 제안 금액 입력창 포커스 텍스트 색상을 primary로 바꿉니다. */}
          <div className="p-8"><Input type="text" placeholder="예: 5000" className="h-16 text-3xl font-black text-primary border-2 rounded-2xl bg-slate-50" value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} /></div>
          <DialogFooter className="p-8 pt-0 gap-3">
            <Button variant="outline" className="flex-1 h-12 rounded-2xl cursor-pointer" onClick={() => setIsOfferDialogOpen(false)}>취소</Button>
            {/* [한글 주석] 제안 전송 버튼 색상을 primary로 수정합니다. */}
            <Button className="flex-1 h-12 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer" onClick={handleMakeOffer} disabled={sending}>제안 보내기</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isVisitDialogOpen} onOpenChange={setIsVisitDialogOpen}>
        <DialogContent className="sm:max-w-[400px] rounded-3xl p-0 overflow-hidden">
          {/* [한글 주석] 방문 제안 다이얼로그 헤더 배경색을 파란색에서 프로젝트 메인 accent(Teal)로 변경합니다. */}
          <div className="bg-accent p-8 text-center text-white">
            <DialogTitle className="text-2xl font-black">방문 일정 제안</DialogTitle>
            <DialogDescription className="sr-only">
              상대방에게 매물 방문 일정을 제안하는 화면입니다.
            </DialogDescription>
          </div>
          <div className="p-6 space-y-4 max-h-[400px] overflow-y-auto">
            {proposedSlots.map((slot, index) => (
              <div key={index} className="p-4 bg-slate-50 rounded-2xl border relative">
                <div className="grid grid-cols-2 gap-3">
                  <Input type="date" value={slot.date} onChange={(e) => { const n = [...proposedSlots]; n[index].date = e.target.value; setProposedSlots(n); }} className="h-10 font-bold" />
                  <Input type="time" value={slot.time} onChange={(e) => { const n = [...proposedSlots]; n[index].time = e.target.value; setProposedSlots(n); }} className="h-10 font-bold" />
                </div>
              </div>
            ))}
            {proposedSlots.length < 3 && <Button variant="outline" className="w-full h-10 border-dashed cursor-pointer" onClick={() => setProposedSlots([...proposedSlots, { date: format(new Date(), "yyyy-MM-dd"), time: "14:00" }])}><Plus className="mr-2" /> 일정 추가</Button>}
          </div>
          <DialogFooter className="p-6 pt-0 gap-3">
            <Button variant="outline" className="flex-1 h-12 rounded-2xl cursor-pointer" onClick={() => setIsVisitDialogOpen(false)}>취소</Button>
            {/* [한글 주석] 제안 버튼 색상을 accent로 변경하고 오타('제안 보내er' -> '제안 보내기')를 정정합니다. */}
            <Button className="flex-1 h-12 rounded-2xl bg-accent hover:bg-accent/90 text-white font-bold cursor-pointer" onClick={handleRequestVisit} disabled={sending}>제안 보내기</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
