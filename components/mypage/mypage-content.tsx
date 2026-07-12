"use client";

import { useState, useEffect } from "react";
import {
  Building2,
  MessageSquare,
  Heart,
  Settings,
  LogOut,
  ChevronRight,
  UserCircle2,
  History as HistoryIcon,
  Wallet
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MyListings } from "./my-listings";
import { ReceivedInquiries } from "./received-inquiries";
import { SentInquiries } from "./sent-inquiries";
import { FavoriteListings } from "./favorite-listings";
import { PointWallet } from "./point-wallet";
import { ChatList } from "./chat-list";
import { AccountInfo } from "./account-info";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function MyPageContent({ user }: { user: any }) {
  // [한글 주석] useSearchParams 훅을 통해 쿼리 스트링 값을 안전하게 조회합니다.
  const searchParams = useSearchParams();
  // [한글 주석] 초기 진입 탭 기본값을 최상단 메뉴인 chat으로 변경합니다.
  const initialTab = searchParams.get("tab") || "chat";
  const [activeTab, setActiveTab] = useState(initialTab);
  // [한글 주석] 모바일 환경에서 주요 정보 패널을 접고 펼치기 위한 토글 상태를 선언합니다.
  const [isStatsExpanded, setIsStatsExpanded] = useState(false);

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  const [unrepliedInquiriesCount, setUnrepliedInquiriesCount] = useState(0);
  // [한글 주석] 내가 보낸 문의에 읽지 않은 새 답변 수를 추적합니다.
  const [newRepliesCount, setNewRepliesCount] = useState(0);
  // [한글 주석] 공장톡 대화에서 상대방이 보낸 미읽음 메시지 수를 추적합니다.
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  // [한글 주석] 공장톡 미읽음 수를 DB에서 직접 재조회하여 배지를 정확하게 갱신합니다.
  const refreshUnreadChatCount = async () => {
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;
      const { data: myRooms } = await (supabase.from("chat_rooms") as any)
        .select("id, buyer_id, seller_id, buyer_deleted_at, seller_deleted_at")
        .or(`buyer_id.eq.${currentUser.id},seller_id.eq.${currentUser.id}`);
      if (!myRooms || myRooms.length === 0) {
        setUnreadChatCount(0);
        return;
      }
      // [한글 주석] 本인이 삭제(숨김) 처리한 방은 미읽음 메시지 카운트 대상에서 제외합니다.
      const activeRooms = myRooms.filter((r: any) => {
        const isBuyer = r.buyer_id === currentUser.id;
        return isBuyer ? !r.buyer_deleted_at : !r.seller_deleted_at;
      });
      if (activeRooms.length === 0) {
        setUnreadChatCount(0);
        return;
      }
      const roomIds = activeRooms.map((r: any) => r.id);
      const { count } = await (supabase.from("chat_messages") as any)
        .select("id", { count: "exact", head: true })
        .in("room_id", roomIds)
        .eq("is_read", false)
        .neq("sender_id", currentUser.id);
      setUnreadChatCount(count ?? 0);
    } catch (e) {
      console.error("[공장톡 미읽음 재조회 오류]", e);
    }
  };
  const router = useRouter();
  const supabase = createClient();

  // 미답변 문의 수 조회 로직 (useEffect 추가)
  useEffect(() => {
    const fetchUnrepliedCount = async () => {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;

      // [한글 주석] properties 테이블의 소유주 식별 컬럼이 agent_id이므로, 기존 user_id 참조 필터를 agent_id로 변경하여 쿼리 에러를 예방합니다.
      // [한글 주석] '새 문의' 기준을 미답변 여부가 아닌 '안 읽은 상태(is_inquiry_read = false)'로 변경합니다.
      const { count, error } = await (supabase
        .from("property_inquiries") as any)
        .select(`
          id,
          properties!inner (
            agent_id
          )
        `, { count: "exact", head: true })
        .eq("properties.agent_id", currentUser.id)
        .eq("is_inquiry_read", false);

      if (!error) {
        setUnrepliedInquiriesCount(count || 0);
      }
    };

    fetchUnrepliedCount();
  }, [supabase, activeTab]);

  // [한글 주석] 탭 전환 핸들러 – 탭별 읽음 처리를 수행합니다.
  const handleTabChange = async (tabId: string) => {
    setActiveTab(tabId);

    // [한글 주석] '보낸 문의함' 탭 클릭 시 새 답변을 모두 읽음 처리합니다.
    if (tabId === "sent-inquiries" && newRepliesCount > 0) {
      setNewRepliesCount(0);
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        if (!currentUser) return;
        await (supabase.from("property_inquiries") as any)
          .update({ is_reply_read: true })
          .eq("user_id", currentUser.id)
          .eq("is_reply_read", false)
          .not("reply_message", "is", null);
      } catch (e) {
        console.error("[MyPage] 읽음 처리 오류:", e);
      }
    }

    // [한글 주석] '받은 문의함' 탭 클릭 시 안 읽은 새 문의를 모두 읽음 처리합니다.
    if (tabId === "received-inquiries" && unrepliedInquiriesCount > 0) {
      setUnrepliedInquiriesCount(0);
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        if (!currentUser) return;

        // 판매자 매물의 ID 리스트 조회
        const { data: myProperties } = await supabase
          .from("properties")
          .select("id")
          .eq("agent_id", currentUser.id);

        if (myProperties && myProperties.length > 0) {
          const propIds = myProperties.map((p: any) => p.id);
          await (supabase.from("property_inquiries") as any)
            .update({ is_inquiry_read: true })
            .in("property_id", propIds)
            .eq("is_inquiry_read", false);
        }
      } catch (e) {
        console.error("[MyPage] 받은 문의 읽음 처리 오류:", e);
      }
    }
    // [한글 주석] 공장톡 대화 탭에는 볔도 일괄 읽음 처리를 하지 않습니다.
    // 대신 대화방을 실제로 열었을 때 GongjangTalk 컴포넌트가 해당 방만 읽음 처리하도록 콜백(onRoomRead)으로 위임합니다.
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("성공적으로 로그아웃되었습니다.");
    router.push("/");
    router.refresh();
  };

  // [한글 주석] 사이드바 탭 인터페이스 선언 및 명시적 타입 지정으로 타입 컴파일 오류를 예방합니다.
  interface MyPageTab {
    id: string;
    label: string;
    icon: any;
    badge?: number | string | null;
  }

  const tabs: MyPageTab[] = [
    // [한글 주석] 미읽음 메시지 수를 숫자 배지로 표시합니다. 0이면 null로 모든 배지를 숨깁니다.
    { id: "chat", label: "공장톡 대화", icon: MessageSquare, badge: unreadChatCount > 0 ? unreadChatCount : null },
    {
      id: "received-inquiries",
      label: "받은 문의함",
      icon: HistoryIcon,
      badge: unrepliedInquiriesCount > 0 ? unrepliedInquiriesCount : null
    },
    // [한글 주석] 읽지 않은 새 답변이 있을 때 보낸 문의함 탭에 배지를 표시합니다.
    { id: "sent-inquiries", label: "보낸 문의함", icon: HistoryIcon, badge: newRepliesCount > 0 ? newRepliesCount : null },
    { id: "favorites", label: "관심 매물", icon: Heart },
    { id: "listings", label: "매물 관리", icon: Building2 },
    { id: "account", label: "나의 계정정보", icon: UserCircle2 },
    { id: "wallet", label: "포인트 지갑", icon: Wallet },
    { id: "settings", label: "설정", icon: Settings },
  ];

  // [한글 주석] 좌측 상단 통계 카드에 표시할 데이터 상태를 정의합니다.
  const [sidebarStats, setSidebarStats] = useState({
    favoritesCount: 0,   // 관심매물 수
    listingsCount: 0,    // 등록매물 수
    walletBalance: 0,    // 보유 포인트
    joinedAt: "",        // 가입일
  });
  const [statsLoading, setStatsLoading] = useState(true);

  // [한글 주석] 사이드바 통계 데이터를 Supabase에서 병렬로 조회합니다.
  useEffect(() => {
    const fetchSidebarStats = async () => {
      setStatsLoading(true);
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        if (!currentUser) return;

        // [한글 주석] 관심매물, 등록매물, 지갑 잔액, 새 답변 수, 공장톡 미읽음 수를 병렬로 조회합니다.
        const [favResult, listResult, walletResult, newRepliesResult, myRoomsResult] = await Promise.all([
          // 관심매물 수
          (supabase.from("property_likes") as any)
            .select("id", { count: "exact", head: true })
            .eq("user_id", currentUser.id),
          // 등록매물 수
          (supabase.from("properties") as any)
            .select("id", { count: "exact", head: true })
            .eq("agent_id", currentUser.id),
          // 지갑 잔액
          supabase.from("wallets").select("balance").eq("user_id", currentUser.id).single(),
          // [한글 주석] 내가 보낸 문의 중 답변이 도착했지만 아직 읽지 않은 건수를 조회합니다.
          (supabase.from("property_inquiries") as any)
            .select("id", { count: "exact", head: true })
            .eq("user_id", currentUser.id)
            .eq("is_reply_read", false)
            .not("reply_message", "is", null),
          // [한글 주석] 공장톡: 내가 참여한 대화방 ID 목록을 먼저 가져옵니다.
          (supabase.from("chat_rooms") as any)
            .select("id, buyer_id, seller_id, buyer_deleted_at, seller_deleted_at")
            .or(`buyer_id.eq.${currentUser.id},seller_id.eq.${currentUser.id}`),
        ]);

        // [한글 주석] 대화방 ID를 기반으로 미읽음 메시지 수를 따로 조회합니다.
        let unreadCount = 0;
        if (myRoomsResult.data && myRoomsResult.data.length > 0) {
          // [한글 주석] 본인이 삭제(숨김) 처리한 방은 미읽음 메시지 카운트 대상에서 제외합니다.
          const activeRooms = myRoomsResult.data.filter((r: any) => {
            const isBuyer = r.buyer_id === currentUser.id;
            return isBuyer ? !r.buyer_deleted_at : !r.seller_deleted_at;
          });
          if (activeRooms.length > 0) {
            const roomIds = activeRooms.map((r: any) => r.id);
            const { count: msgCount } = await (supabase.from("chat_messages") as any)
              .select("id", { count: "exact", head: true })
              .in("room_id", roomIds)
              .eq("is_read", false)
              .neq("sender_id", currentUser.id);
            unreadCount = msgCount ?? 0;
          }
        }

        setSidebarStats({
          favoritesCount: favResult.count ?? 0,
          listingsCount: listResult.count ?? 0,
          walletBalance: (walletResult.data as any)?.balance ?? 0,
          joinedAt: currentUser.created_at
            ? new Date(currentUser.created_at).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })
            : "",
        });
        // [한글 주석] 새 답변 수를 별도 상태로 관리하여 탭 배지와 연동합니다.
        // 보낸 문의함 탭이 활성화되어 있을 때는 DB 비동기 반영 지연과 무관하게 새 답변 카운트를 0으로 강제하여 레이스 컨디션을 예방합니다.
        if (activeTab === "sent-inquiries") {
          setNewRepliesCount(0);
        } else {
          setNewRepliesCount(newRepliesResult.count ?? 0);
        }
        // [한글 주석] 공장톡 미읽음 메시지 수를 상태에 반영합니다.
        setUnreadChatCount(unreadCount);
      } catch (e) {
        console.error("[MyPage] 사이드바 통계 로딩 오류:", e);
      } finally {
        setStatsLoading(false);
      }
    };

    fetchSidebarStats();

    // [한글 주석] 브라우저 창/탭 복귀(onFocus) 시 사이드바 포인트 잔액 및 통계를 자동으로 실시간 Refetch함
    const handleFocus = () => {
      fetchSidebarStats();
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("focus", handleFocus);
    };
    // [한글 주석] activeTab 변경 시 통계를 갱신하여 최신 데이터를 반영합니다.
  }, [supabase, activeTab]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <div className="flex flex-col lg:flex-row gap-10">
        {/* Left Sidebar */}
        <div className="w-full lg:w-72 shrink-0 space-y-8">
          {/* [한글 주석] 사용자 정보 통계 카드 – 사진 영역 제거 후 주요 지표를 표시하며 모바일에서는 접이식을 지원합니다. */}
          <div className="bg-white rounded-3xl border border-border shadow-2xl p-6 overflow-hidden relative group">
            {/* 데코 원형 배경 */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700" />

            <div className="relative z-10 space-y-4">
              {/* 로그인 아이디 및 모바일 더보기 버튼 */}
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">로그인 아이디</p>
                  <p className="text-base font-black text-primary truncate max-w-[180px] sm:max-w-none">{user.email}</p>
                </div>
                {/* [한글 주석] 모바일에서만 통계를 확장할 수 있는 아코디언 토글 버튼 */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsStatsExpanded(!isStatsExpanded)}
                  className="lg:hidden text-xs font-bold text-primary hover:bg-slate-100 h-8 px-2.5 rounded-lg border border-primary/10"
                >
                  {isStatsExpanded ? "간단히 ▲" : "주요 정보 ▼"}
                </Button>
              </div>

              <div className="border-t border-border/50" />

              {/* [한글 주석] 통계 항목을 2x2 그리드로 배치 – 모바일에서는 접힘 여부에 따라 렌더링 */}
              <div className={cn(
                "grid grid-cols-2 gap-3 transition-all duration-300 lg:grid",
                isStatsExpanded ? "grid" : "hidden"
              )}>
                {/* [한글 주석] 새 문의 알림 카드 – 답변하지 않은 새 문의가 있으면 연한 분홍 강조 스타일로 표시합니다. */}
                <button
                  onClick={() => handleTabChange("received-inquiries")}
                  className={cn(
                    "rounded-2xl p-3 flex flex-col gap-1 text-left w-full transition-all",
                    "bg-rose-50 hover:bg-rose-100/70",
                    unrepliedInquiriesCount > 0 && "ring-2 ring-rose-300 shadow-sm shadow-rose-200/50"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <MessageSquare className="w-4 h-4 text-rose-500" />
                    {unrepliedInquiriesCount > 0 && (
                      <span className="w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
                    )}
                  </div>
                  <p className="text-[10px] font-bold leading-tight text-rose-500/70">새 문의</p>
                  <p className="text-xl font-black text-rose-600">
                    {statsLoading ? <span className="inline-block w-6 h-4 bg-rose-200/50 animate-pulse rounded" /> : unrepliedInquiriesCount.toLocaleString()}
                  </p>
                </button>

                {/* [한글 주석] 새 답변 알림 카드 – 읽지 않은 답변이 있으면 연한 초록 강조 스타일로 표시합니다. */}
                <button
                  onClick={() => handleTabChange("sent-inquiries")}
                  className={cn(
                    "rounded-2xl p-3 flex flex-col gap-1 text-left w-full transition-all",
                    "bg-emerald-50 hover:bg-emerald-100/70",
                    newRepliesCount > 0 && "ring-2 ring-emerald-300 shadow-sm shadow-emerald-200/50"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <HistoryIcon className="w-4 h-4 text-emerald-500" />
                    {newRepliesCount > 0 && (
                      <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    )}
                  </div>
                  <p className="text-[10px] font-bold leading-tight text-emerald-500/70">새 답변</p>
                  <p className="text-xl font-black text-emerald-600">
                    {statsLoading ? <span className="inline-block w-6 h-4 bg-emerald-200/50 animate-pulse rounded" /> : newRepliesCount.toLocaleString()}
                  </p>
                </button>

                {/* [한글 주석] 보유 포인트 알림 카드 – 클릭 시 포인트 지갑 탭으로 이동합니다. */}
                <button
                  onClick={() => handleTabChange("wallet")}
                  className="bg-amber-50 hover:bg-amber-100/70 rounded-2xl p-3 flex flex-col gap-1 text-left w-full transition-all cursor-pointer"
                >
                  <Wallet className="w-4 h-4 text-amber-500" />
                  <p className="text-[10px] font-bold text-amber-400 leading-tight">보유 포인트</p>
                  <p className="text-xl font-black text-amber-600">
                    {statsLoading ? <span className="inline-block w-8 h-4 bg-amber-200 animate-pulse rounded" /> : `${sidebarStats.walletBalance.toLocaleString()}P`}
                  </p>
                </button>

                {/* [한글 주석] 새 공장톡 알림 카드 – 읽지 않은 톡 메시지가 있으면 파란색 강조 스타일로 표시합니다. */}
                <button
                  onClick={() => handleTabChange("chat")}
                  className={cn(
                    "rounded-2xl p-3 flex flex-col gap-1 text-left w-full transition-all",
                    "bg-blue-50 hover:bg-blue-100/70",
                    unreadChatCount > 0 && "ring-2 ring-blue-300 shadow-sm shadow-blue-200/50"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <MessageSquare className="w-4 h-4 text-blue-500" />
                    {unreadChatCount > 0 && (
                      <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                    )}
                  </div>
                  <p className="text-[10px] font-bold leading-tight text-blue-500/70">새 공장톡</p>
                  <p className="text-xl font-black text-blue-600">
                    {statsLoading ? <span className="inline-block w-6 h-4 bg-blue-200/50 animate-pulse rounded" /> : unreadChatCount.toLocaleString()}
                  </p>
                </button>
              </div>

              {/* [한글 주석] 가입일 – 하단에 소형 텍스트로 표시하며 모바일에서는 접힘 상태에 동기화 */}
              {sidebarStats.joinedAt && (
                <div className={cn(
                  "items-center gap-1.5 pt-1 lg:flex",
                  isStatsExpanded ? "flex" : "hidden"
                )}>
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse flex-shrink-0" />
                  <p className="text-[11px] text-muted-foreground font-medium">
                    {sidebarStats.joinedAt} 가입
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* [한글 주석] 모바일 환경 전용 수평 스크롤 탭 바 (sticky 헤더 하단 흡착형, 우측 페이드 힌트 레이어로 스크롤 유도) */}
          <div className="block lg:hidden relative w-full z-30 sticky top-[64px]">
            <div className="w-full overflow-x-auto whitespace-nowrap py-2.5 px-1 border-b border-border bg-slate-50/90 backdrop-blur-md [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              <div className="flex gap-2 w-max pr-12">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => handleTabChange(tab.id)}
                    className={cn(
                      "flex items-center gap-1.5 px-4 py-2.5 rounded-full transition-all font-bold text-xs shrink-0 cursor-pointer",
                      activeTab === tab.id
                        ? "bg-primary text-primary-foreground shadow-md"
                        : "bg-white text-muted-foreground border border-border/50 hover:bg-slate-50"
                    )}
                  >
                    <tab.icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                    {tab.badge != null && activeTab !== tab.id && (
                      <span className="min-w-[16px] h-[16px] bg-red-500 text-white text-[9px] font-black rounded-full flex items-center justify-center px-1">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            {/* [한글 주석] 우측 끝부분 그라데이션 페이드 레이어 (오른쪽에 추가 항목이 있음을 암시하는 마스크) */}
            <div className="absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-slate-50 via-slate-50/70 to-transparent pointer-events-none z-35" />
          </div>

          {/* [한글 주석] PC 전용 세로형 사이드바 메뉴 (모바일에서는 hidden) */}
          <nav className="hidden lg:block bg-white rounded-3xl border border-border shadow-xl p-3 space-y-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={cn(
                  "w-full flex items-center justify-between px-5 py-4 rounded-2xl transition-all font-bold group text-sm cursor-pointer",
                  /* [한글 주석] 활성화된 탭 배경을 primary로, 그림자를 shadow-primary/30으로 세련되게 변경합니다. */
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30 scale-[1.02]"
                    : "text-muted-foreground hover:bg-secondary hover:text-primary"
                )}
              >
                <div className="flex items-center gap-4">
                  <tab.icon className={cn("w-5 h-5", activeTab === tab.id ? "text-white" : "text-muted-foreground group-hover:text-primary")} />
                  {tab.label}
                  {/* [한글 주석] badge가 숫자면 빨간 숫자 배지, 문자열이면 청록 포인트, 각각 다른 스타일로 렌더링합니다. */}
                  {tab.badge != null && activeTab !== tab.id && (
                    typeof tab.badge === 'number' ? (
                      <span className="min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center px-1">
                        {(tab.badge as number) > 99 ? '99+' : tab.badge}
                      </span>
                    ) : (
                      <span className="w-2 h-2 bg-accent rounded-full animate-pulse" />
                    )
                  )}
                </div>
                <ChevronRight className={cn("w-4 h-4 opacity-50", activeTab === tab.id ? "text-white" : "")} />
              </button>
            ))}

            <div className="pt-2 mt-2 border-t border-secondary">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-4 px-5 py-4 rounded-2xl text-red-500 hover:bg-red-50 transition-all font-bold text-sm"
              >
                <LogOut className="w-5 h-5" />
                로그아웃
              </button>
            </div>
          </nav>
        </div>

        {/* Main Content Area */}
        <div className="flex-1">
          <div className="bg-white/50 backdrop-blur-sm rounded-3xl min-h-[600px] transition-all">
            {/* [한글 주석] 대화방을 실제로 열었을 때 읽음 처리 완료 후 DB에서 미읽음 수를 재조회하여 배지를 정확하게 갱신합니다. */}
            {activeTab === "chat" && <ChatList onRoomRead={refreshUnreadChatCount} />}
            {activeTab === "wallet" && <PointWallet />}
            {activeTab === "received-inquiries" && <ReceivedInquiries />}
            {activeTab === "sent-inquiries" && <SentInquiries />}
            {activeTab === "listings" && <MyListings />}
            {activeTab === "favorites" && <FavoriteListings />}
            {activeTab === "account" && <AccountInfo user={user} />}
            {activeTab === "settings" && (
              <div className="bg-white rounded-3xl border border-border shadow-sm p-6 md:p-8 space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-foreground">계정 설정</h3>
                  <p className="text-sm text-muted-foreground mt-1">계정 정보 및 보안을 관리합니다.</p>
                </div>

                <div className="border-t border-border pt-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 bg-red-50/50 rounded-2xl border border-red-100">
                    <div>
                      <h4 className="font-bold text-red-600">회원 탈퇴</h4>
                      <p className="text-sm text-red-500 mt-1">계정을 삭제합니다. 데이터는 즉시 삭제되지 않으며 일정 기간 보관될 수 있습니다.</p>
                    </div>
                    <Button
                      variant="destructive"
                      className="font-bold h-11 px-6 rounded-xl"
                      onClick={async () => {
                        if (confirm("정말로 탈퇴하시겠습니까?")) {
                          try {
                            // 1. 백엔드 탈퇴 API 호출 (백업, 마스킹, Auth 계정 삭제가 트랜잭션 방식으로 진행됨)
                            const response = await fetch("/api/auth/withdraw", {
                              method: "POST",
                              headers: {
                                "Content-Type": "application/json"
                              }
                            });

                            const data = await response.json();

                            if (!response.ok) {
                              throw new Error(data.error || "탈퇴 처리 중 오류가 발생했습니다.");
                            }

                            // 2. 클라이언트 세션 클리어 및 로그아웃 유도
                            await supabase.auth.signOut();
                            toast.success("탈퇴 처리가 완료되었습니다.");
                            
                            // 3. 메인 페이지로 이동 및 페이지 새로고침하여 인증 정보 갱신
                            router.push("/");
                            window.location.reload();
                          } catch (err: any) {
                            console.error("탈퇴 처리 에러:", err);
                            toast.error(err.message || "탈퇴 처리 중 오류가 발생했습니다.");
                          }
                        }
                      }}
                    >
                      회원 탈퇴
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
