"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Image from "next/image";
import { 
  MessageSquare, 
  User, 
  Calendar, 
  ChevronRight,
  Loader2,
  Building2,
  Trash2,
  AlertTriangle
} from "lucide-react";
import { format } from "date-fns";
import { ko } from "date-fns/locale/ko";
import { cn } from "@/lib/utils";
import { GongjangTalk } from "./gongjang-talk";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useSearchParams } from "next/navigation";

export function ChatList({ onRoomRead }: { onRoomRead?: () => void }) {
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [roomToDelete, setRoomToDelete] = useState<any | null>(null);
  const supabase = createClient();

  const searchParams = useSearchParams();
  const roomIdParam = searchParams.get("room");

  // [한글 주석] URL 쿼리 파라미터에 room ID가 담겨 넘어올 경우, 해당 대화방을 즉시 선택하여 활성화합니다.
  useEffect(() => {
    if (roomIdParam) {
      setSelectedRoomId(roomIdParam);
    }
  }, [roomIdParam]);

  const handleDeleteRoom = (e: React.MouseEvent, room: any) => {
    e.stopPropagation(); // 카드 클릭 이벤트로 전파되는 것 방지
    setRoomToDelete(room);
  };

  const executeDeleteRoom = async () => {
    if (!roomToDelete) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const isBuyer = roomToDelete.buyer_id === user.id;
      const updatePayload = isBuyer 
        ? { buyer_deleted_at: new Date().toISOString() } 
        : { seller_deleted_at: new Date().toISOString() };

      const { error } = await supabase
        .from("chat_rooms")
        .update(updatePayload)
        .eq("id", roomToDelete.id);

      if (error) throw error;

      toast.success("대화방에서 나갔습니다.");
      setRoomToDelete(null);
      fetchRooms();
    } catch (err: any) {
      console.error("[ChatList] 대화방 삭제 오류:", err);
      toast.error("대화방 삭제 처리에 실패했습니다.");
    }
  };

  const fetchRooms = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // [한글 주석] chat_rooms와 properties, 그리고 buyer 및 seller 정보를 단일 쿼리로 조인 조회합니다.
    const { data, error } = await supabase
      .from("chat_rooms")
      .select(`
        *,
        properties (
          title,
          images
        ),
        buyer:buyer_id (
          name,
          user_role,
          profile_image_url,
          deleted_at,
          company_name
        ),
        seller:seller_id (
          name,
          user_role,
          profile_image_url,
          deleted_at,
          company_name
        )
      `)
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
      .order("last_message_at", { ascending: false });

    if (!error && data) {
      // [한글 주석] 조인된 상대방(내가 구매자면 seller, 판매자면 buyer) 정보를 꺼내어 구조를 맵핑합니다.
      const roomsWithPartners = data.map((room: any) => {
        const isBuyer = room.buyer_id === user.id;
        const partner = isBuyer ? room.seller : room.buyer;
        const isPartnerDeleted = !partner || !!partner.deleted_at;

        // [한글 주석] 공인중개사인 경우 '중개사무소 상호명'을 우선 표기하고, 없는 경우 이름을 표시합니다.
        let partnerDisplayName = "대화 상대";
        if (isPartnerDeleted) {
          partnerDisplayName = "탈퇴회원";
        } else if (partner) {
          if (partner.user_role === "REALTOR" && partner.company_name) {
            partnerDisplayName = partner.company_name;
          } else {
            partnerDisplayName = partner.name || "이름 없음";
          }
        }

        return {
          ...room,
          partner_name: partnerDisplayName,
          partner_role: partner?.user_role || "BUYER",
          partner_avatar: partner?.profile_image_url || null,
          is_partner_deleted: isPartnerDeleted
        };
      });

      // [한글 주석] Soft Delete(숨김) 처리된 방은 대화 목록에서 제외합니다.
      const activeRooms = roomsWithPartners.filter((room: any) => {
        const isBuyer = room.buyer_id === user.id;
        return isBuyer ? !room.buyer_deleted_at : !room.seller_deleted_at;
      });

      setRooms(activeRooms);
    } else {
      if (error) {
        console.error("대화방 목록 로드 실패:", error);
      }
      setRooms([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRooms();
    
    // 채팅방 목록 실시간 업데이트 구독
    const channel = supabase
      .channel('chat_rooms_updates')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'chat_rooms' 
      }, () => {
        fetchRooms();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-border">
        {/* [한글 주석] 스피너 색상을 primary로 수정합니다. */}
        <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground font-medium">대화 목록을 불러오고 있습니다...</p>
      </div>
    );
  }

  if (selectedRoomId) {
    return (
      <div className="animate-in fade-in slide-in-from-right-4 duration-300">
        {/* [한글 주석] '목록으로 돌아가기' 버튼의 텍스트 색상을 primary로 교정합니다. */}
        <button 
          onClick={() => {
            setSelectedRoomId(null);
            fetchRooms();
          }}
          className="mb-4 flex items-center gap-2 text-sm font-bold text-primary hover:underline cursor-pointer"
        >
          <ChevronRight className="w-4 h-4 rotate-180" />
          목록으로 돌아가기
        </button>
        <GongjangTalk roomId={selectedRoomId} onRoomRead={onRoomRead} />
      </div>
    );
  }

  if (rooms.length === 0) {
    return (
      <div className="text-center py-24 bg-white rounded-3xl border border-border shadow-sm px-6">
        <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center mx-auto mb-6">
          <MessageSquare className="w-10 h-10 text-muted-foreground/50" />
        </div>
        <h3 className="text-xl font-bold text-foreground">진행 중인 대화가 없습니다</h3>
        <p className="text-muted-foreground mt-2">매물 상세 페이지에서 '문의하기'를 통해 대화를 시작해보세요.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-black text-foreground flex items-center gap-2">
        {/* [한글 주석] 헤더 라인 배지를 오렌지에서 primary 색상으로 수정합니다. */}
        <div className="w-2 h-6 bg-primary rounded-full" />
        공장톡 대화 목록 ({rooms.length})
      </h2>

      <div className="grid grid-cols-1 gap-3">
        {rooms.map((room) => {
          const isExpired = room.expires_at ? new Date(room.expires_at) < new Date() : false;
          const isDisabled = isExpired || room.is_partner_deleted;
          
          // [한글 주석] 목록 아이템 호버 테두리 색상을 accent/30으로 세련되게 변경합니다.
          return (
            <div
              key={room.id}
              onClick={() => setSelectedRoomId(room.id)}
              className={cn(
                "bg-white p-5 rounded-3xl border border-border hover:border-accent/30 hover:shadow-lg transition-all text-left flex gap-4 group relative overflow-hidden cursor-pointer",
                isDisabled && "bg-slate-50/50 border-slate-200 grayscale-[0.3]"
              )}
            >
              {room.is_partner_deleted ? (
                <div className="absolute top-0 right-0 px-4 py-1 bg-red-100 text-red-600 text-[10px] font-black rounded-bl-2xl">
                  탈퇴회원
                </div>
              ) : isExpired ? (
                <div className="absolute top-0 right-0 px-4 py-1 bg-slate-200 text-slate-500 text-[10px] font-black rounded-bl-2xl">
                  기간 만료
                </div>
              ) : null}
              
              <div className={cn(
                "w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center shrink-0 overflow-hidden border border-border",
                isDisabled && "opacity-50"
              )}>
                {room.properties?.images?.[0] ? (
                  <Image 
                    /* [한글 주석] next/image의 Image 컴포넌트를 사용하여 최적화된 WebP 포맷과 레이지 로딩 적용 */
                    src={room.properties.images[0]} 
                    alt="" 
                    width={64} 
                    height={64} 
                    className="w-full h-full object-cover" 
                  />
                ) : (
                  <Building2 className="w-8 h-8 text-slate-300" />
                )}
              </div>
              
              <div className="flex-1 min-w-0">
                {/* [한글 주석] 상단: 대화 상대방 이름 및 회원 유형 배지 */}
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className={cn("font-extrabold text-sm sm:text-base", isExpired ? "text-slate-400" : "text-slate-800")}>
                      {room.partner_name}
                    </span>
                    {!isExpired && (
                      <>
                        {room.partner_role === "REALTOR" && (
                          <span className="text-[10px] font-bold text-primary bg-primary/5 px-2 py-0.5 rounded-md border border-primary/10 shrink-0">중개사</span>
                        )}
                        {(room.partner_role === "BUYER" || room.partner_role === "SELLER") && (
                          <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md shrink-0">개인</span>
                        )}
                      </>
                    )}
                  </div>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {room.last_message_at && format(new Date(room.last_message_at), "MM-dd HH:mm", { locale: ko })}
                  </span>
                </div>

                {/* [한글 주석] 중간: 대상 매물 정보 */}
                <div className="flex items-center gap-1.5 mb-1.5 text-xs text-slate-400 font-semibold truncate">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{room.properties?.title || "삭제된 매물"}</span>
                </div>
                
                {/* [한글 주석] 하단: 마지막 메시지 */}
                <p className={cn("text-xs sm:text-sm line-clamp-1 mb-2 font-medium", isExpired ? "text-slate-400" : "text-slate-600")}>
                  {room.last_message || "대화 내용이 없습니다."}
                </p>
                
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold",
                    isExpired ? "text-slate-400 bg-slate-100" : "text-muted-foreground bg-slate-50"
                  )}>
                    {isExpired ? (
                      <>
                        <MessageSquare className="w-3 h-3" />
                        <span>대화 종료됨</span>
                      </>
                    ) : (
                      <>
                        <User className="w-3 h-3" />
                        <span>대화 진행 중</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              
              {/* [한글 주석] 우측 컨트롤 영역: 휴지통(나가기) 버튼 및 이동 화살표 */}
              <div className="flex flex-col justify-between items-end gap-2 shrink-0 self-stretch">
                <button
                  onClick={(e) => handleDeleteRoom(e, room)}
                  className="p-1.5 rounded-xl hover:bg-red-50 text-slate-300 hover:text-red-500 transition-colors cursor-pointer"
                  title="대화방 나가기"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                {/* [한글 주석] 이동 화살표 아이콘 호버 시 색상을 accent 테마로 교정합니다. */}
                <div className="flex items-center justify-center w-8 h-8 rounded-full group-hover:bg-accent/10 transition-colors">
                  <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-accent" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!roomToDelete} onOpenChange={(open) => !open && setRoomToDelete(null)}>
        <DialogContent className="sm:max-w-[400px] rounded-3xl p-6 text-center">
          <DialogHeader className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center text-red-500">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900">대화방에서 나가시겠습니까?</DialogTitle>
            <DialogDescription className="text-sm text-slate-500 leading-relaxed">
              대화방을 나가면 해당 대화 내역은 회원님의 목록에서 더 이상 보이지 않게 됩니다.
              <br />
              <span className="font-semibold text-slate-700 block mt-1">(상대방의 대화방과 대화 내역은 그대로 유지됩니다.)</span>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-3 mt-6 sm:justify-center">
            <Button
              variant="outline"
              className="flex-1 h-12 rounded-2xl font-bold cursor-pointer"
              onClick={() => setRoomToDelete(null)}
            >
              취소
            </Button>
            <Button
              variant="destructive"
              className="flex-1 h-12 rounded-2xl font-bold bg-red-500 hover:bg-red-600 text-white cursor-pointer"
              onClick={executeDeleteRoom}
            >
              나가기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
