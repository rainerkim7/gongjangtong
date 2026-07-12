"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { X, Sparkles, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { upgradeToFeaturedAction } from "@/actions/property";

interface FeaturedUpgradeModalProps {
  propertyId: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function FeaturedUpgradeModal({ propertyId, onClose, onSuccess }: FeaturedUpgradeModalProps) {
  const [loading, setLoading] = useState(false);
  const [balance, setBalance] = useState(0);
  const [policy, setPolicy] = useState<any>(null);
  const [selectedDays, setSelectedDays] = useState<number>(7);
  const supabase = createClient();

  useEffect(() => {
    const fetchData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: wallet } = await supabase.from('wallets').select('balance').eq('user_id', user.id).single();
      if (wallet) setBalance(wallet.balance);

      const { data: settings } = await supabase.from('site_settings').select('value').eq('key', 'point_policy').single();
      if (settings?.value) {
        setPolicy(settings.value);
      } else {
        setPolicy({
          featured_7days_cost: 50,
          featured_14days_cost: 90,
          featured_21days_cost: 130,
          featured_28days_cost: 160
        });
      }
    };
    fetchData();
  }, [supabase]);

  const getCost = (days: number) => {
    if (!policy) return 0;
    if (days === 7) return policy.featured_7days_cost;
    if (days === 14) return policy.featured_14days_cost;
    if (days === 21) return policy.featured_21days_cost;
    if (days === 28) return policy.featured_28days_cost;
    return 0;
  };

  const cost = getCost(selectedDays);
  const isInsufficient = balance < cost;

  const handleUpgrade = async () => {
    if (!propertyId) return;
    if (isInsufficient) {
      toast.error("포인트가 부족합니다. 먼저 포인트를 충전해주세요.");
      return;
    }

    setLoading(true);
    const result = await upgradeToFeaturedAction(String(propertyId), selectedDays);
    if (result.success) {
      toast.success("성공적으로 추천 매물로 등록되었습니다!");
      onSuccess();
      onClose();
    } else {
      toast.error(`오류 발생: ${result.error}`);
    }
    setLoading(false);
  };

  if (!propertyId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
        <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-6 text-white relative">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-black/10 hover:bg-black/20 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-4">
            <Sparkles className="w-6 h-6 text-amber-100" />
          </div>
          <h2 className="text-2xl font-black mb-1">추천 매물 등록</h2>
          <p className="text-amber-50 font-medium">메인 페이지 최상단에 노출하여 조회수를 극대화하세요.</p>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <h3 className="text-sm font-bold text-foreground mb-3">노출 기간 선택</h3>
            <div className="grid grid-cols-2 gap-3">
              {[7, 14, 21, 28].map(days => (
                <button
                  key={days}
                  onClick={() => setSelectedDays(days)}
                  className={`flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all ${
                    selectedDays === days 
                    ? "border-amber-500 bg-amber-50 text-amber-700 shadow-md" 
                    : "border-border hover:border-amber-500/50 hover:bg-amber-50/50"
                  }`}
                >
                  <span className="font-black text-lg mb-1">{days}일</span>
                  <span className={`text-sm font-bold ${selectedDays === days ? "text-amber-600" : "text-muted-foreground"}`}>
                    -{getCost(days).toLocaleString()} P
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-50 p-4 rounded-2xl space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">현재 보유 포인트</span>
              <span className="font-bold text-foreground">{balance.toLocaleString()} P</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">차감 예정 포인트</span>
              <span className="font-bold text-red-500">-{cost.toLocaleString()} P</span>
            </div>
            <div className="h-px bg-border my-2" />
            <div className="flex justify-between">
              <span className="font-bold text-foreground">결제 후 잔액</span>
              <span className={`font-black text-lg ${isInsufficient ? "text-red-500" : "text-blue-600"}`}>
                {(balance - cost).toLocaleString()} P
              </span>
            </div>
          </div>

          {isInsufficient && (
            <div className="flex items-start gap-2 p-3 bg-red-50 text-red-600 rounded-xl text-sm font-medium">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p>포인트가 부족합니다. 추천 매물 등록을 위해 포인트를 먼저 충전해주세요.</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button 
              variant="outline" 
              onClick={onClose}
              className="flex-1 rounded-xl h-12 font-bold text-muted-foreground hover:bg-secondary border-border"
            >
              취소
            </Button>
            <Button 
              onClick={handleUpgrade}
              disabled={loading || isInsufficient}
              className="flex-1 rounded-xl h-12 font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-lg shadow-amber-500/30"
            >
              {loading ? "처리 중..." : `${cost.toLocaleString()}P 결제하기`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
