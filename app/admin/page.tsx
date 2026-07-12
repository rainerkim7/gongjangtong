"use client";

import { useState, useEffect } from "react";
import { 
  Building2, 
  Users, 
  TrendingUp,
  AlertTriangle,
  ArrowRight,
  Loader2
} from "lucide-react";
import Link from "next/link";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from "recharts";
import { getAdminDashboardStats, DashboardStats } from "@/actions/admin";
import { createClient } from "@/lib/supabase/client";
import { AuthModal } from "@/components/auth/auth-modal";
import { Button } from "@/components/ui/button";
import { REGION_EN_TO_KO } from "@/lib/constants";

/**
 * [한글 주석] 타임스탬프 문자열을 받아 현재 시간 기준 경과 시간으로 포맷팅합니다.
 * 예: 방금 전, 15분 전, 3시간 전, 2일 전
 */
function formatTimeAgo(dateStr: string) {
  try {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    if (diffMs < 0) return "방금 전";

    const diffMins = Math.floor(diffMs / (1000 * 60));
    if (diffMins < 1) return "방금 전";
    if (diffMins < 60) return `${diffMins}분 전`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}시간 전`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}일 전`;
  } catch (e) {
    return "알 수 없음";
  }
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // [한글 주석] 로그인 및 계정 전환 모달 상태 추가
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">("login");
  const supabase = createClient();

  // [한글 주석] 마운트 시 어드민 통계 조회 서버 액션을 호출해 대시보드 상태를 초기화
  useEffect(() => {
    const fetchStats = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await getAdminDashboardStats();
        if (result.success && result.data) {
          setStats(result.data);
        } else {
          setError(result.error || "데이터를 불러오지 못했습니다.");
        }
      } catch (err) {
        console.error("대시보드 데이터 조회 실패:", err);
        setError("서버 통신 중 오류가 발생했습니다.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);

  // [한글 주석] 로딩 상태 렌더링 UI
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
        <p className="text-sm text-slate-500 font-semibold">대시보드 통계를 계산하는 중입니다...</p>
      </div>
    );
  }

  // [한글 주석] 에러 상태 렌더링 UI (예: 어드민 권한 미보유 또는 비로그인 상태 대응)
  if (error || !stats) {
    const isNotLoggedIn = error?.includes("로그인이 필요합니다");

    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center max-w-md mx-auto my-12 animate-in fade-in duration-300">
        <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h3 className="font-bold text-red-800 text-lg">
          {isNotLoggedIn ? "관리자 로그인이 필요합니다" : "관리자 권한이 없습니다"}
        </h3>
        <p className="text-sm text-red-600 mt-1.5 leading-relaxed">
          {isNotLoggedIn 
            ? "대시보드 통계를 조회하려면 먼저 관리자 계정으로 로그인해 주세요." 
            : "이 계정은 관리자 권한이 없습니다. 다른 어드민 계정으로 로그인하시겠습니까?"}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/">
            <Button variant="outline" className="border-red-200 text-red-700 hover:bg-red-100/30 rounded-xl">
              메인으로 이동
            </Button>
          </Link>
          <Button
            onClick={async () => {
              if (!isNotLoggedIn) {
                // 로그인되어 있지만 관리자가 아닌 경우 세션 로그아웃 후 로그인 팝업 활성화
                await supabase.auth.signOut();
              }
              setAuthModalTab("login");
              setAuthModalOpen(true);
            }}
            className="bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl shadow-md cursor-pointer"
          >
            {isNotLoggedIn ? "관리자 로그인" : "다른 계정으로 로그인"}
          </Button>
        </div>

        {/* 로그인 팝업 모달 연동 */}
        <AuthModal
          open={authModalOpen}
          defaultTab={authModalTab}
          onOpenChange={setAuthModalOpen}
          onAuthSuccess={() => {
            // 로그인 성공 시 페이지를 완전히 새로고침하여 관리자 대시보드 뷰로 즉각 복귀함
            window.location.reload();
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 타이틀 및 헤더 설명 */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">대시보드</h1>
        <p className="text-sm text-slate-500 mt-1">공장통 플랫폼의 실제 DB 현황을 실시간 요약합니다.</p>
      </div>

      {/* 요약 통계 지표 카드 그리드 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 회원 수 카드 */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between pb-2">
            <h3 className="text-sm font-medium text-slate-500">총 회원 수</h3>
            <Users className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{stats.totalUsers.toLocaleString()} 명</div>
          <p className="text-xs text-slate-500 mt-1">
            가입한 전체 누적 유저 수
          </p>
        </div>

        {/* 활성 매물 수 카드 */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between pb-2">
            <h3 className="text-sm font-medium text-slate-500">활성 매물</h3>
            <Building2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{stats.activeListings.toLocaleString()} 건</div>
          <p className="text-xs text-slate-500 mt-1">
            현재 노출 만료일 이전의 유효 매물
          </p>
        </div>

        {/* 신규 등록 매물 카드 */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between pb-2">
            <h3 className="text-sm font-medium text-slate-500">신규 검토 매물</h3>
            <TrendingUp className="w-4 h-4 text-orange-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{stats.pendingListings.toLocaleString()} 건</div>
          <p className="text-xs text-slate-500 mt-1">
            최근 3일 내 새로 등록된 매물
          </p>
        </div>

        {/* 게시 만료 매물 카드 */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center justify-between pb-2">
            <h3 className="text-sm font-medium text-slate-500">게시 만료 매물</h3>
            <AlertTriangle className="w-4 h-4 text-red-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{stats.expiredListings.toLocaleString()} 건</div>
          <p className="text-xs text-slate-500 mt-1">
            기간 연장 또는 상태 변경 필요 매물
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 매물 등록 추이 라인 차트 영역 */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm lg:col-span-2">
          <h3 className="text-base font-semibold text-slate-900 mb-6">주간 신규 매물 등록 추이</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="count" 
                  stroke="#ea580c" /* 오렌지 메인 테마 컬러 코드 */
                  strokeWidth={3} 
                  dot={{ r: 4, fill: '#ea580c', strokeWidth: 2, stroke: '#fff' }} 
                  activeDot={{ r: 6 }} 
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 최근 등록 매물 목록 */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-base font-semibold text-slate-900">최근 등록 매물</h3>
              <Link href="/admin/properties" className="text-xs text-orange-600 font-medium flex items-center hover:underline">
                전체 보기 <ArrowRight className="w-3 h-3 ml-1" />
              </Link>
            </div>
            
            <div className="space-y-4">
              {stats.recentListings.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-sm">
                  등록된 매물이 없습니다.
                </div>
              ) : (
                stats.recentListings.map((prop) => (
                  <div key={prop.id} className="flex items-start gap-3 pb-4 border-b border-slate-100 last:border-0 last:pb-0">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                      <Building2 className="w-5 h-5 text-slate-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate" title={prop.title}>{prop.title}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {REGION_EN_TO_KO[prop.region] || prop.region} {prop.district} • {prop.contactName}
                      </p>
                    </div>
                    <div className="text-xs text-slate-400 whitespace-nowrap shrink-0">
                      {formatTimeAgo(prop.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

