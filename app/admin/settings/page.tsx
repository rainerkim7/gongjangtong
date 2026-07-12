"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Save, AlertCircle, Coins, ShieldCheck, FileText, MessageSquare } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function AdminSettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const supabase = createClient();

  // 요금 정책 변수들을 담은 포인트 정책 상태 객체
  const [pointPolicy, setPointPolicy] = useState({
    signup_bonus: 5000,
    listing_tier1_max: 200000,
    listing_tier1_cost: 100,
    listing_tier2_max: 500000,
    listing_tier2_cost: 200,
    listing_tier3_cost: 300,
    premium_report_cost: 30,
    featured_7days_cost: 50,
    featured_14days_cost: 90,
    featured_21days_cost: 130,
    featured_28days_cost: 160,
    chat_open_cost: 100,
    chat_file_cost: 500,
    chat_extend_cost: 300,
    default_property_limit: 10,
    default_listing_duration: 1,
  });

  // DB에서 포인트 정책 불러오기
  useEffect(() => {
    const fetchSettings = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("site_settings")
          .select("value")
          .eq("key", "point_policy")
          .maybeSingle();

        if (error) {
          console.warn("설정을 불러오지 못했습니다. DB 테이블 및 초기 데이터 설정을 확인하세요.", error);
        } else if (data && data.value) {
          // [한글 주석] DB에서 가져온 값과 기존 기본값을 병합(merge)합니다.
          // DB에 특정 키가 누락되거나 오타가 있어도 기본값이 유지되어
          // "uncontrolled → controlled" 전환 에러를 방지합니다.
          setPointPolicy(prev => ({ ...prev, ...(data.value as any) }));
        }
      } catch (err) {
        console.error("Fetch error:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSettings();
  }, [supabase]);

  // Input 입력값 핸들러
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setPointPolicy(prev => ({
      ...prev,
      [name]: parseInt(value) || 0
    }));
  };

  // 설정 저장 핸들러
  const handleSave = async () => {
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("site_settings")
        .update({
          value: pointPolicy,
          updated_at: new Date().toISOString()
        })
        .eq('key', 'point_policy');

      if (error) throw error;
      toast.success("포인트 정책이 성공적으로 저장되었습니다.");
    } catch (err: any) {
      console.error("Save error:", err);
      toast.error(`저장 실패: DB 테이블(site_settings)의 point_policy 권한을 확인해주세요.`);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-slate-900 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* 어드민 설정 헤더 및 저장 버튼 */}
      {/* 이전의 bg-(--navy)를 bg-slate-900으로 치환 */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">플랫폼 설정</h1>
          <p className="text-slate-500 mt-1 text-sm">
            포인트 지급, 매물 등록 차감, 프리미엄 열람 수수료 등 플랫폼의 핵심 비즈니스 요금을 관리합니다.
          </p>
        </div>
        <Button onClick={handleSave} disabled={isSaving} className="bg-slate-900 hover:bg-slate-800 text-white shadow-md">
          <Save className="w-4 h-4 mr-2" />
          {isSaving ? "저장 중..." : "변경사항 저장"}
        </Button>
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex gap-3 text-blue-800 text-sm">
        <AlertCircle className="w-5 h-5 shrink-0" />
        <p>
          이 페이지에서 설정된 값은 매수자(수요자)와 매도자(중개사) 화면 전체에 실시간으로 반영됩니다.<br/>
          숫자는 모두 <strong className="font-bold">포인트(P)</strong> 단위 및 <strong className="font-bold">만원</strong> 단위입니다.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 가입 및 기본 정책과 등록/게시기간 설정 */}
        <div className="space-y-6">
          {/* 가입 혜택 설정 */}
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            <div className="bg-slate-50 px-5 py-3 border-b border-border flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h2 className="font-bold text-slate-800 text-sm">가입 혜택 설정</h2>
            </div>
            <div className="p-4 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="signup_bonus" className="text-xs font-semibold text-slate-700">신규 회원가입 축하 포인트</Label>
                <div className="relative">
                  <Input 
                    id="signup_bonus"
                    name="signup_bonus"
                    type="number" 
                    value={pointPolicy.signup_bonus}
                    onChange={handleChange}
                    className="pr-8 text-right font-bold h-9 text-sm"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">P</span>
                </div>
                <p className="text-[10px] text-slate-500">신규 가입 시 즉시 지급되는 금액입니다. (DB 트리거 연동)</p>
              </div>
            </div>
          </div>

          {/* 등록 건수 및 게시기간 설정 */}
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            <div className="bg-slate-50 px-5 py-3 border-b border-border flex items-center gap-2">
              <Coins className="w-5 h-5 text-orange-600" />
              <h2 className="font-bold text-slate-800 text-sm">등록 건수 및 게시기간 설정</h2>
            </div>
            <div className="p-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="default_property_limit" className="text-xs font-semibold text-slate-700">기본 최대 등록 건수</Label>
                <div className="relative">
                  <Input 
                    id="default_property_limit"
                    name="default_property_limit"
                    type="number" 
                    value={pointPolicy.default_property_limit ?? 10}
                    onChange={handleChange}
                    className="pr-8 text-right font-bold h-9 text-sm"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">건</span>
                </div>
                <p className="text-[10px] text-slate-500">회원 관리 설정 팝업창에서 적용 가능한 등록 한도의 기본값입니다.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="default_listing_duration" className="text-xs font-semibold text-slate-700">기본 게시 기간</Label>
                <Select 
                  value={String(pointPolicy.default_listing_duration ?? 1)} 
                  onValueChange={(val) => setPointPolicy(prev => ({ ...prev, default_listing_duration: parseInt(val) }))}
                >
                  <SelectTrigger id="default_listing_duration" className="h-9 text-sm bg-white font-bold border-slate-200">
                    <SelectValue placeholder="기간 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 개월 (기본)</SelectItem>
                    <SelectItem value="3">3 개월 (추천)</SelectItem>
                    <SelectItem value="6">6 개월</SelectItem>
                    <SelectItem value="12">12 개월 (1년)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-slate-500">매물 등록 및 회원 설정 팝업창에서 사용할 기본 게시 기간입니다.</p>
              </div>
            </div>
          </div>
        </div>

        {/* 매수자 프리미엄 정보 수수료 */}
        <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="bg-slate-50 px-5 py-4 border-b border-border flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            <h2 className="font-bold text-slate-800">매수자(수요자) 열람 수수료</h2>
          </div>
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="premium_report_cost" className="font-semibold text-slate-700 whitespace-nowrap">등기/건축물대장 리포트</Label>
              <div className="relative w-32">
                <Input id="premium_report_cost" name="premium_report_cost" type="number" value={pointPolicy.premium_report_cost} onChange={handleChange} className="pr-8 text-right font-bold"/>
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">P</span>
              </div>
            </div>
            {/* 공장톡 대화방 관련 개설비용 설정 (오렌지색 테넌트 컬러는 text-orange-600으로 치환) */}
            <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-orange-600" />
                <Label htmlFor="chat_open_cost" className="font-semibold text-slate-700 whitespace-nowrap">공장통 톡 채팅 개설</Label>
              </div>
              <div className="relative w-32">
                <Input id="chat_open_cost" name="chat_open_cost" type="number" value={pointPolicy.chat_open_cost} onChange={handleChange} className="pr-8 text-right font-bold text-orange-600"/>
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-orange-600">P</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="chat_file_cost" className="font-semibold text-slate-700 whitespace-nowrap ml-6 text-xs">ㄴ PDF/파일 전송 수수료</Label>
              <div className="relative w-28">
                <Input id="chat_file_cost" name="chat_file_cost" type="number" value={pointPolicy.chat_file_cost} onChange={handleChange} className="pr-8 text-right text-xs"/>
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">P</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="chat_extend_cost" className="font-semibold text-slate-700 whitespace-nowrap ml-6 text-xs">ㄴ 대화 기간 연장 (7일)</Label>
              <div className="relative w-28">
                <Input id="chat_extend_cost" name="chat_extend_cost" type="number" value={pointPolicy.chat_extend_cost} onChange={handleChange} className="pr-8 text-right text-xs"/>
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">P</span>
              </div>
            </div>
          </div>
        </div>

        {/* 메인 페이지 추천매물 노출 수수료 */}
        <div className="md:col-span-2 bg-white rounded-2xl border border-border shadow-sm overflow-hidden mt-6">
          <div className="bg-slate-50 px-5 py-4 border-b border-border flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-purple-600" />
            <h2 className="font-bold text-slate-800">추천 매물 (메인 페이지 노출) 등록 수수료</h2>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-semibold text-slate-700">7일 노출</Label>
                <div className="relative">
                  <Input name="featured_7days_cost" type="number" value={pointPolicy.featured_7days_cost} onChange={handleChange} className="pr-8 text-right font-bold text-purple-700"/>
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-400">P</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-semibold text-slate-700">14일 노출</Label>
                <div className="relative">
                  <Input name="featured_14days_cost" type="number" value={pointPolicy.featured_14days_cost} onChange={handleChange} className="pr-8 text-right font-bold text-purple-700"/>
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-400">P</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-semibold text-slate-700">21일 노출</Label>
                <div className="relative">
                  <Input name="featured_21days_cost" type="number" value={pointPolicy.featured_21days_cost} onChange={handleChange} className="pr-8 text-right font-bold text-purple-700"/>
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-400">P</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-semibold text-slate-700">28일 노출</Label>
                <div className="relative">
                  <Input name="featured_28days_cost" type="number" value={pointPolicy.featured_28days_cost} onChange={handleChange} className="pr-8 text-right font-bold text-purple-700"/>
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-400">P</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 매도자 매물 등록 수수료 (월간) */}
        <div className="md:col-span-2 bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="bg-slate-50 px-5 py-4 border-b border-border flex items-center gap-2">
            <Coins className="w-5 h-5 text-orange-600" />
            <h2 className="font-bold text-slate-800">매물 등록 수수료 (1개월 게시 기준)</h2>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Tier 1 */}
              <div className="space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-slate-700">1구간 (소형 매물)</span>
                </div>
                <div>
                  <Label className="text-xs text-slate-500 mb-1 block">구간 기준 (X만원 미만)</Label>
                  <div className="relative">
                    <Input name="listing_tier1_max" type="number" value={pointPolicy.listing_tier1_max} onChange={handleChange} className="pr-12 text-right bg-white"/>
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">만원 미만</span>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-slate-500 mb-1 block">월 차감액</Label>
                  <div className="relative">
                    <Input name="listing_tier1_cost" type="number" value={pointPolicy.listing_tier1_cost} onChange={handleChange} className="pr-8 text-right bg-white font-bold text-orange-600"/>
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-orange-600 font-bold">P</span>
                  </div>
                </div>
              </div>

              {/* Tier 2 */}
              <div className="space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-slate-700">2구간 (중형 매물)</span>
                </div>
                <div>
                  <Label className="text-xs text-slate-500 mb-1 block">구간 기준 (X만원 미만)</Label>
                  <div className="relative">
                    <Input name="listing_tier2_max" type="number" value={pointPolicy.listing_tier2_max} onChange={handleChange} className="pr-12 text-right bg-white"/>
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">만원 미만</span>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-slate-500 mb-1 block">월 차감액</Label>
                  <div className="relative">
                    <Input name="listing_tier2_cost" type="number" value={pointPolicy.listing_tier2_cost} onChange={handleChange} className="pr-8 text-right bg-white font-bold text-orange-600"/>
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-orange-600 font-bold">P</span>
                  </div>
                </div>
              </div>

              {/* Tier 3 */}
              <div className="space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-slate-700">3구간 (대형 매물)</span>
                </div>
                <div>
                  <Label className="text-xs text-slate-500 mb-1 block">구간 기준</Label>
                  <div className="relative">
                    <Input disabled value={`상기 금액(${pointPolicy.listing_tier2_max}만원) 이상`} className="bg-slate-100 text-slate-500 text-sm"/>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-slate-500 mb-1 block">월 차감액</Label>
                  <div className="relative">
                    <Input name="listing_tier3_cost" type="number" value={pointPolicy.listing_tier3_cost} onChange={handleChange} className="pr-8 text-right bg-white font-bold text-orange-600"/>
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-orange-600 font-bold">P</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
