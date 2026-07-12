"use client";

import { useState, useEffect } from "react";
import { Wallet, ArrowUpRight, ArrowDownRight, Plus, Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { format } from "date-fns";

export function PointWallet() {
  const [points, setPoints] = useState(0);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCharging, setIsCharging] = useState(false); // [한글 주석] 충전 처리 중 로딩 상태 관리 추가
  const supabase = createClient();

  // [한글 주석] 컴포넌트 내에서 수동 호출(충전 시) 및 이펙트 호출(포커스/마운트 시)이 가능하도록 fetch 함수를 useEffect 바깥으로 추출
  const fetchWalletData = async (showLoader = true) => {
    if (showLoader) setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // 지갑 잔액 조회
      const { data: walletData } = await supabase
        .from("wallets")
        .select("balance")
        .eq("user_id", user.id)
        .single();

      if (walletData) {
        setPoints((walletData as any).balance);
      }

      // 거래 내역 조회
      const { data: txData } = await supabase
        .from("point_transactions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (txData) {
        setTransactions(txData);
      }
    } catch (error) {
      console.error("포인트 정보 로딩 중 오류 발생:", error);
    } finally {
      if (showLoader) setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchWalletData(true);

    // [한글 주석] 창/탭 복귀(onFocus) 시, 지갑 잔액 및 최근 거래내역을 깜빡임 없이 백그라운드에서 실시간 자동 갱신
    const handleFocus = () => {
      fetchWalletData(false);
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("focus", handleFocus);
    };
  }, [supabase]);

  // [한글 주석] 테스트용 +2000포인트 충전 핸들러: RLS 정책 우회를 위해 charge_user_points RPC를 호출
  const handleCharge = async () => {
    if (isCharging) return;
    setIsCharging(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        alert("로그인이 필요합니다.");
        return;
      }

      const { data: success, error } = await supabase.rpc("charge_user_points", {
        p_user_id: user.id,
        p_amount: 2000,
        p_type: "charge",
        p_description: "포인트 테스트 충전"
      });

      if (error || !success) {
        console.error("포인트 테스트 충전 오류:", error);
        alert("포인트 충전에 실패했습니다: " + (error?.message || ""));
        return;
      }

      alert("2000포인트가 충전되었습니다.");
      // 지갑 데이터 새로고침 (로더 표시 없이 백그라운드 갱신)
      await fetchWalletData(false);
    } catch (err) {
      console.error("충전 중 예외 발생:", err);
      alert("충전 과정에 에러가 발생했습니다.");
    } finally {
      setIsCharging(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        {/* [한글 주석] 로딩 표시를 프로젝트 메인 테마 색상(text-primary)으로 변경합니다. */}
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          {/* [한글 주석] 헤더 텍스트 및 지갑 아이콘 색상을 테마에 맞추어 primary 및 accent(Vibrant Teal)로 수정합니다. */}
          <h2 className="text-2xl font-bold text-primary flex items-center gap-2">
            <Wallet className="w-6 h-6 text-accent" /> 포인트 지갑
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            보유하신 포인트로 매물 등록, 상세 정보 열람 등 다양한 프리미엄 서비스를 이용할 수 있습니다.
          </p>
        </div>
      </div>

      {/* Point Dashboard */}
      {/* [한글 주석] 기존의 무거운 그라디언트 배경 대신, 프로젝트 테마인 Slate & Teal과 어우러지는 화이트 카드 형태로 가볍고 부드럽게 리디자인합니다. */}
      <div className="bg-card border border-border/60 rounded-3xl p-8 shadow-sm relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8">
        <div className="flex items-center gap-5">
          {/* [한글 주석] 좌측에 세련된 primary 틴트 박스 구조의 지갑 아이콘을 추가하여 가시성을 향상시킵니다. */}
          <div className="w-16 h-16 rounded-2xl bg-primary/5 flex items-center justify-center text-primary border border-primary/10">
            <Wallet className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-muted-foreground font-bold text-sm mb-1">현재 보유 포인트</h3>
            <div className="flex items-baseline">
              <span className="text-4xl md:text-5xl font-black text-primary tracking-tight">{points.toLocaleString()}</span>
              {/* [한글 주석] 포인트 액수 단위인 P의 색상도 포인트와 어우러지도록 accent(Teal)로 지정합니다. */}
              <span className="text-xl font-extrabold text-accent ml-1.5">P</span>
            </div>
          </div>
        </div>

        <div className="flex gap-3 w-full md:w-auto shrink-0">
          {/* [한글 주석] 충전 버튼 클릭 시 handleCharge 함수를 호출하고 충전 중엔 Loader 표시 및 비활성화 */}
          <Button 
            onClick={handleCharge}
            disabled={isCharging}
            className="flex-1 md:w-auto bg-teal-600 hover:bg-teal-500 text-white font-bold h-12 px-8 rounded-xl shadow-md shadow-teal-600/10 cursor-pointer"
          >
            {isCharging ? (
              <Loader2 className="w-5 h-5 animate-spin mr-2" />
            ) : (
              <Plus className="w-5 h-5 mr-2" />
            )}
            충전하기
          </Button>
        </div>
      </div>

      {/* Information Alert */}
      <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
        <div className="text-sm text-orange-800">
          <strong>이용 안내</strong>
          <ul className="list-disc ml-4 mt-1 space-y-1 opacity-90">
            <li>매물 가격 및 게시 기간에 따라 차감 포인트가 다릅니다. (관리자 설정 기준)</li>
            <li>정확한 지번 확인, 다이렉트 연락처 열람 등에 사용됩니다.</li>
            <li>결제된 포인트의 유효기간은 5년이며, 가입 축하 포인트는 1년입니다.</li>
          </ul>
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-white rounded-3xl border border-border shadow-sm p-5 md:p-6">
        <h3 className="text-lg font-bold text-foreground mb-4">최근 이용 내역</h3>

        {transactions.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            포인트 이용 내역이 없습니다.
          </div>
        ) : (
          <div className="space-y-2">
            {transactions.map((tx) => {
              const isPositive = tx.amount > 0;
              return (
                <div key={tx.id} className="flex items-center justify-between py-2.5 px-4 rounded-2xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isPositive ? 'bg-emerald-100' : 'bg-slate-100'}`}>
                      {isPositive ? (
                        <ArrowDownRight className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <ArrowUpRight className="w-5 h-5 text-slate-500" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{tx.description}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {tx.created_at ? format(new Date(tx.created_at), "yyyy-MM-dd HH:mm") : ""}
                      </p>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <span className={`text-base font-bold ${isPositive ? 'text-emerald-600' : 'text-slate-700'}`}>
                      {isPositive ? '+' : ''}{tx.amount.toLocaleString()} P
                    </span>
                    <div className="mt-0.5 flex justify-end">
                      {tx.type === 'signup_bonus' && <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50 text-[10px]">지급</Badge>}
                      {tx.type === 'listing_fee' && <Badge variant="outline" className="text-slate-500 text-[10px]">등록비</Badge>}
                      {tx.type === 'unlock_contact' && <Badge variant="outline" className="text-blue-500 border-blue-200 bg-blue-50 text-[10px]">열람비</Badge>}
                      {tx.type === 'featured_fee' && <Badge variant="outline" className="text-purple-500 border-purple-200 bg-purple-50 text-[10px]">추천매물 등록</Badge>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        
        {transactions.length > 0 && (
          <Button variant="outline" className="w-full mt-6 text-slate-500">
            내역 더보기
          </Button>
        )}
      </div>
    </div>
  );
}
