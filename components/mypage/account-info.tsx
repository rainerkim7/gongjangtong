"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, UserCircle2, Building2, Phone, MapPin, MessageSquare, Image as ImageIcon, AlignLeft } from "lucide-react";
import { compressImage } from "@/lib/image-utils";
import Script from "next/script";

export function AccountInfo({ user }: { user: any }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [userRole, setUserRole] = useState<"BUYER" | "REALTOR" | "SELLER">("BUYER");

  // Form fields
  const [name, setName] = useState(user?.user_metadata?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [companyName, setCompanyName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [officeAddress, setOfficeAddress] = useState("");
  const [officePhone, setOfficePhone] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  // [한글 주석] 전화번호 비공개 여부 상태 추가 (기본값 공개=false)
  const [hidePhone, setHidePhone] = useState(false);
  // [한글 주석] 사무소 전화번호 비공개 여부 상태 추가 (기본값 공개=false)
  const [hideOfficePhone, setHideOfficePhone] = useState(false);
  // [한글 주석] 카카오톡 ID 상태(kakaoId) 제거
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [introduction, setIntroduction] = useState("");
  // [한글 주석] 매물 상세페이지 우측 카드에 노출될 '등록자 소개' 상태 추가
  const [ownerIntroduction, setOwnerIntroduction] = useState("");
  // [한글 주석] 주요경력 사항 관리를 위한 상태 추가
  const [careers, setCareers] = useState("");
  // [한글 주석] 주요 중개 지역 관리를 위한 상태 추가
  const [mainRegions, setMainRegions] = useState("");

  // [한글 주석] 카카오(Daum) 우편번호 서비스 팝업 실행 핸들러
  const handleAddressSearch = () => {
    if (typeof window !== "undefined" && (window as any).daum) {
      new (window as any).daum.Postcode({
        oncomplete: function (data: any) {
          // 도로명 주소 또는 지번 주소 중 선택된 최종 주소 적용
          const fullAddress = data.roadAddress || data.jibunAddress;
          setOfficeAddress(fullAddress);
        }
      }).open();
    } else {
      toast.error("주소 검색 서비스가 로드되는 중입니다. 잠시 후 다시 시도해 주세요.");
    }
  };

  const supabase = createClient();

  useEffect(() => {
    const fetchUserData = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("users")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();

        if (data) {
          setUserRole(data.user_role || "BUYER");
          setName(data.name || user.user_metadata?.name || "");
          setEmail(data.email || user.email || "");
          setCompanyName(data.company_name || "");
          setRegistrationNumber(data.registration_number || "");
          setOfficeAddress(data.office_address || "");
          setOfficePhone(data.office_phone || "");
          setPhoneNumber(data.phone_number || "");
          setHidePhone(!!data.hide_phone);
          setHideOfficePhone(!!data.hide_office_phone);
          // [한글 주석] 카카오톡 ID 데이터 바인딩 제거
          setProfileImageUrl(data.profile_image_url || "");
          setIntroduction(data.introduction || "");
          setOwnerIntroduction(data.owner_introduction || "");
          // [한글 주석] DB에서 경력 정보 로드
          setCareers(data.careers || "");
          // [한글 주석] DB에서 주요 중개 지역 로드
          setMainRegions(data.main_regions || "");
        }
      } catch (error) {
        console.error("사용자 정보 로딩 중 오류 발생:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserData();
  }, [supabase, user.id, user.email, user.user_metadata?.name]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        // 증명사진이므로 해상도를 조금 더 낮춰서 용량을 대폭 줄입니다.
        const compressedFile = await compressImage(file, {
          maxWidth: 500,
          maxHeight: 500,
          quality: 0.8,
        });

        const reader = new FileReader();
        reader.onloadend = () => {
          setProfileImageUrl(reader.result as string);
        };
        reader.readAsDataURL(compressedFile);
      } catch (error) {
        console.error("이미지 압축 중 오류 발생:", error);
        toast.error("이미지 처리 중 오류가 발생했습니다.");
      }
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // [한글 주석] 공통 필수 기재 검증: 전화번호
      if (!phoneNumber.trim()) {
        toast.error("전화번호를 입력해 주세요.");
        setIsSaving(false);
        return;
      }

      // [한글 주석] 공인중개사 필수 기재 검증: 상호명, 중개사 등록번호
      if (userRole === "REALTOR") {
        if (!companyName.trim()) {
          toast.error("상호명을 입력해 주세요.");
          setIsSaving(false);
          return;
        }
        if (!registrationNumber.trim()) {
          toast.error("중개사 등록번호를 입력해 주세요.");
          setIsSaving(false);
          return;
        }
      }

      const updateData: any = {
        name,
        user_role: userRole,
        company_name: userRole === "REALTOR" ? companyName : null,
        registration_number: userRole === "REALTOR" ? registrationNumber : null,
        office_address: userRole === "REALTOR" ? officeAddress : null,
        office_phone: userRole === "REALTOR" ? officePhone : null,
        phone_number: phoneNumber,
        hide_phone: hidePhone,
        hide_office_phone: userRole === "REALTOR" ? hideOfficePhone : false,
        // [한글 주석] 카카오톡 ID 업데이트 페이로드 제거
        profile_image_url: profileImageUrl,
        introduction: introduction,
        owner_introduction: ownerIntroduction,
        // [한글 주석] 주요경력 사항 페이로드 추가
        careers: careers,
        // [한글 주석] 주요 중개 지역 페이로드 추가
        main_regions: userRole === "REALTOR" ? mainRegions : null,
      };

      const { error } = await supabase
        .from("users")
        .upsert({
          id: user.id,
          ...updateData
        });

      if (error) throw error;

      toast.success("계정 정보가 성공적으로 저장되었습니다.");
    } catch (error) {
      console.error("계정 정보 저장 중 오류 발생:", error);
      toast.error("정보 저장에 실패했습니다.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        {/* [한글 주석] 로더 색상을 primary로 수정합니다. */}
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-border shadow-sm p-6 md:p-8 space-y-8 animate-in fade-in duration-500">
      {/* [한글 주석] 카카오 우편번호 서비스 스크립트를 비동기로 안전하게 로드합니다. */}
      <Script
        src="//t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js"
        strategy="lazyOnload"
      />
      <div>
        {/* [한글 주석] 헤더 및 아이콘 색상을 primary 및 테마 accent로 변경합니다. */}
        <h2 className="text-2xl font-bold text-primary flex items-center gap-2">
          <UserCircle2 className="w-6 h-6 text-accent" /> 나의 계정 정보
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          회원님의 기본 정보 및 중개사 정보를 관리합니다.
        </p>
      </div>

      {/* User Role Selection */}
      <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
        {/* [한글 주석] 회원 유형 라벨 색상을 primary로 교정합니다. */}
        <Label className="text-base font-bold text-primary mb-4 block">회원 유형 선택</Label>
        <RadioGroup
          value={userRole === "SELLER" ? "BUYER" : userRole}
          onValueChange={(value) => setUserRole(value as any)}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {/* [한글 주석] 카드 테두리 호버 효과를 primary/30으로 세련되게 변경합니다. */}
          <div className="flex items-center space-x-2 bg-white p-4 rounded-xl border border-border hover:border-primary/30 transition-colors">
            <RadioGroupItem value="BUYER" id="role-buyer" />
            <Label htmlFor="role-buyer" className="flex-1 cursor-pointer">
              <div className="font-bold text-primary">개인등록자</div>
              <div className="text-xs text-muted-foreground mt-0.5">매물을 찾거나 직접 매도/임대를 내놓는 회원</div>
            </Label>
          </div>
          <div className="flex items-center space-x-2 bg-white p-4 rounded-xl border border-border hover:border-primary/30 transition-colors">
            <RadioGroupItem value="REALTOR" id="role-realtor" />
            <Label htmlFor="role-realtor" className="flex-1 cursor-pointer">
              {/* [한글 주석] 공인중개사 -> 공인중개사 등록으로 문구 변경 */}
              <div className="font-bold text-primary">공인중개사</div>
              {/* [한글 주석] 전문적으로 매물을 중개하는 회원 및 중개사 페이지 생성 문구로 변경 ('중개사 페이지 생성' 볼드체 적용) */}
              <div className="text-xs text-muted-foreground mt-0.5">
                전문적으로 매물을 중개하는 회원, <span className="font-bold text-slate-800">중개사 페이지 생성</span>
              </div>
            </Label>
          </div>
        </RadioGroup>
      </div>

      {/* Basic Info - [한글 주석] 이름, 이메일, 전화번호 3개 항목을 한 줄(3열)에 배치합니다. */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-2">
          {/* [한글 주석] 라벨 색상을 primary로 교정합니다. */}
          <Label htmlFor="name" className="font-bold text-primary">이름</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-xl border-border text-slate-800"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email" className="font-bold text-primary">이메일</Label>
          <Input
            id="email"
            value={email}
            readOnly
            className="rounded-xl bg-slate-100 border-border text-slate-800 cursor-not-allowed"
          />
        </div>
        {/* [한글 주석] 개인등록자 이름, 이메일과 같은 한 줄(3열)에 전화번호를 배치합니다. (필수 항목 스타표시) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="phoneNumber" className="font-bold text-primary">전화번호(대표) <span className="text-red-500">*</span></Label>
            <div className="flex items-center gap-1.5 cursor-pointer select-none">
              <Checkbox
                id="hidePhone"
                checked={hidePhone}
                onCheckedChange={(checked) => setHidePhone(!!checked)}
              />
              <Label htmlFor="hidePhone" className="text-xs font-medium text-slate-500 cursor-pointer">비공개</Label>
            </div>
          </div>
          <Input
            id="phoneNumber"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="예: 01012345678"
            className="rounded-xl border-border focus:border-primary focus:ring-primary/10"
          />
        </div>
      </div>

      {/* Realtor Specific Info */}
      {userRole === "REALTOR" && (
        <div className="border-t border-border pt-6 space-y-6 animate-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-2 mb-2">
            {/* [한글 주석] 아이콘 및 헤더 텍스트 색상을 accent 및 primary로 교체합니다. */}
            <Building2 className="w-5 h-5 text-accent" />
            <h3 className="text-lg font-bold text-primary">중개사무소 정보</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              {/* [한글 주석] 입력 필드의 라벨 및 focus 포커싱 색상을 primary로 정렬합니다. (필수 항목 스타표시) */}
              <Label htmlFor="companyName" className="font-bold text-primary">상호명 <span className="text-red-500">*</span></Label>
              <Input
                id="companyName"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="상호명을 입력하세요"
                className="rounded-xl border-border focus:border-primary focus:ring-primary/10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="registrationNumber" className="font-bold text-primary">중개사 등록번호 <span className="text-red-500">*</span></Label>
              <Input
                id="registrationNumber"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                placeholder="등록번호를 입력하세요"
                className="rounded-xl border-border focus:border-primary focus:ring-primary/10"
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="officeAddress" className="font-bold text-primary">중개사무소 주소</Label>
              <div className="flex gap-2">
                <Input
                  id="officeAddress"
                  value={officeAddress}
                  onChange={(e) => setOfficeAddress(e.target.value)}
                  placeholder="사무소 주소를 입력하세요"
                  className="rounded-xl border-border focus:border-primary focus:ring-primary/10 flex-1"
                />
                {/* [한글 주석] 주소 검색 버튼에 클릭 이벤트 핸들러를 바인딩하고 form 자동 제출 방지를 위해 type="button"을 지정합니다. */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddressSearch}
                  className="rounded-xl border-primary text-primary hover:bg-primary/5 font-bold cursor-pointer"
                >
                  <MapPin className="w-4 h-4 mr-1" /> 주소 검색
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="officePhone" className="font-bold text-primary">사무소 전화번호</Label>
                <div className="flex items-center gap-1.5 cursor-pointer select-none">
                  <Checkbox
                    id="hideOfficePhone"
                    checked={hideOfficePhone}
                    onCheckedChange={(checked) => setHideOfficePhone(!!checked)}
                  />
                  <Label htmlFor="hideOfficePhone" className="text-xs font-medium text-slate-500 cursor-pointer">비공개</Label>
                </div>
              </div>
              <Input
                id="officePhone"
                value={officePhone}
                onChange={(e) => setOfficePhone(e.target.value)}
                placeholder="예: 02-123-4567"
                className="rounded-xl border-border focus:border-primary focus:ring-primary/10"
              />
            </div>
            {/* [한글 주석] 카카오톡 ID UI 입력 폼 삭제 -> 주요 중개 지역 입력창 배치 */}
            <div className="space-y-2">
              <Label htmlFor="mainRegions" className="font-bold text-primary">주요 중개 지역</Label>
              <Input
                id="mainRegions"
                value={mainRegions}
                onChange={(e) => setMainRegions(e.target.value)}
                placeholder="예: 경기 시흥, 경기 안산"
                className="rounded-xl border-border focus:border-primary focus:ring-primary/10"
              />
            </div>
          </div>
        </div>
      )}

      {/* Common Optional Info */}
      <div className="border-t border-border pt-6 space-y-6">
        <div className="flex items-center gap-2 mb-2">
          {/* [한글 주석] 아이콘 및 헤더 텍스트 색상을 accent 및 primary로 수정합니다. */}
          <AlignLeft className="w-5 h-5 text-accent" />
          <h3 className="text-lg font-bold text-primary">추가 정보</h3>
        </div>

        <div className="space-y-6">
          {/* [한글 주석] 프로필 사진 및 등록자 소개 2열 그리드 배치 (개인등록자/공인중개사 공통) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {/* 프로필 사진 영역 */}
            <div className="space-y-2">
              <Label className="font-bold text-primary">프로필 사진 (증명사진)</Label>
              <div className="flex items-center gap-6 bg-slate-50/50 p-4 rounded-2xl border border-slate-100 h-[120px]">
                <div className="w-20 h-20 rounded-full bg-slate-100 border-2 border-border flex items-center justify-center overflow-hidden shrink-0">
                  {profileImageUrl ? (
                    <img src={profileImageUrl} alt="프로필" className="w-full h-full object-cover" />
                  ) : (
                    <UserCircle2 className="w-10 h-10 text-slate-400" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl border-primary text-primary hover:bg-primary/5 font-bold cursor-pointer h-9 px-3 text-xs"
                    onClick={() => document.getElementById('profile-upload')?.click()}
                  >
                    <ImageIcon className="w-3.5 h-3.5 mr-1.5" /> 사진 변경
                  </Button>
                  <p className="text-[10px] text-muted-foreground leading-normal">
                    증명사진 또는 깔끔한 인물 사진을 등록해 주세요.
                  </p>
                  <input
                    id="profile-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                </div>
              </div>
            </div>

            {/* 등록자 소개 영역 (프로필 영역 높이에 맞춤) */}
            <div className="space-y-2">
              <Label htmlFor="ownerIntroduction" className="font-bold text-primary">등록자 소개</Label>
              <Textarea
                id="ownerIntroduction"
                value={ownerIntroduction}
                onChange={(e) => setOwnerIntroduction(e.target.value)}
                placeholder="매물 상세 페이지 우측 매물등록자 정보에 보여줄 소개글입니다."
                className="rounded-xl border-border focus:border-primary focus:ring-primary/10 h-[120px] resize-none text-sm"
                rows={4}
              />
            </div>
          </div>

          {/* [한글 주석] 공인중개사 전용: 소개글 및 주요경력 사항 (가로로 넓혀 2단 그리드로 배치) */}
          {userRole === "REALTOR" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full pt-2 animate-in slide-in-from-top-2 duration-300">
              {/* 소개글 */}
              <div className="space-y-2">
                <Label htmlFor="introduction" className="font-bold text-primary">소개글</Label>
                <Textarea
                  id="introduction"
                  value={introduction}
                  onChange={(e) => setIntroduction(e.target.value)}
                  placeholder="중개사 페이지에 보여질 소개글입니다."
                  className="rounded-xl border-border focus:border-primary focus:ring-primary/10 min-h-[220px] resize-none"
                  rows={7}
                />
              </div>

              {/* 주요경력 사항 */}
              <div className="space-y-2">
                <Label htmlFor="careers" className="font-bold text-primary">주요경력 사항</Label>
                <Textarea
                  id="careers"
                  value={careers}
                  onChange={(e) => setCareers(e.target.value)}
                  placeholder={`중개사 페이지에 보여질 주요 경력 사항입니다.\n\n엔터(줄바꿈)를 입력하여 한 줄에 하나씩 입력해 주세요. (최대 4줄)\n예:\n- 00년 경력의 토지 전문 중개\n- 00지역 최다 거래 공인중개사\n- 00대학교 부동산학과 졸업`}
                  className="rounded-xl border-border focus:border-primary focus:ring-primary/10 min-h-[220px] resize-none"
                  rows={7}
                />
              </div>
            </div>
          )}

          {/* [한글 주석] 정보 저장하기 버튼 (공통 하단 배치) */}
          <div className="flex justify-end pt-2">
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-12 px-8 rounded-xl shadow-lg shadow-primary/20 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> 저장 중...
                </>
              ) : (
                "정보 저장하기"
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
