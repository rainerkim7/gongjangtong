"use client";

import { useState } from "react";
// 현재 프로젝트의 Header 및 Footer 컴포넌트 사용
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import {
  Phone, Mail, MessageSquare, ChevronDown, ChevronRight,
  Clock, BookOpen, AlertCircle, HelpCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

// 실제 DB에 문의를 저장하기 위한 서버 액션 임포트
import { createSupportInquiryAction } from "@/actions/support";

/**
 * 고객센터 페이지 (FAQ 및 1:1 문의 접수)
 * - 매물등록 페이지의 디자인 컨셉(차분한 bg-muted/30 배경, 파스텔 블루 입력 폼, primary 브랜드 컬러, 포인트 바)을 이식하여 리디자인함
 */

const FAQS = [
  {
    category: "매물 등록",
    items: [
      { q: "매물 등록은 어떻게 하나요?", a: "상단 '매물 등록' 버튼을 클릭 후 유형 선택 → 정보 입력 → 사진 등록 순서로 진행하시면 됩니다. 등록 후 검토를 거쳐 24시간 이내 노출됩니다." },
      { q: "매물 등록 비용이 있나요?", a: "기본 등록은 무료입니다. 상단 노출, 추천 매물 등 프리미엄 서비스는 별도 요금이 적용됩니다." },
      { q: "등록한 매물을 수정하거나 삭제할 수 있나요?", a: "마이페이지 > 내 매물 관리에서 언제든지 수정 및 삭제 가능합니다." },
    ],
  },
  {
    category: "거래 및 계약",
    items: [
      { q: "매매 거래는 어떻게 진행되나요?", a: "공장통은 매매 대행 서비스를 제공하며 매도 매수자간에 직접 거래도 가능합니다." },
      { q: "공인중개사 없이 직거래가 가능한가요?", a: "가능합니다. 다만 산업부동산 거래는 권리관계가 복잡하므로 전문 중개사를 통한 거래를 권장합니다." },
    ],
  },
  {
    category: "회원 및 계정",
    items: [
      { q: "비밀번호를 잊어버렸어요.", a: "로그인 화면의 '비밀번호 찾기'를 통해 가입 이메일로 재설정 링크를 받으실 수 있습니다." },
      { q: "회원 탈퇴는 어떻게 하나요?", a: "마이페이지 > 계정 설정 > 회원 탈퇴에서 진행 가능합니다. 탈퇴 후 데이터는 복구되지 않습니다." },
    ],
  },
];

const CONTACTS = [
  { icon: Phone, label: "전화 상담", value: "1588-0000", note: "평일 09:00 ~ 18:00" },
  { icon: Mail, label: "이메일", value: "help@gongjangtong.co.kr", note: "24시간 접수, 1영업일 내 답변" },
  { icon: MessageSquare, label: "카카오 채널", value: "@공장통", note: "평일 09:00 ~ 18:00" },
];

export default function SupportPage() {
  const [activeTab, setActiveTab] = useState("faq");

  // 1:1 문의 폼 제어를 위한 상태
  const [inquiryForm, setInquiryForm] = useState({
    name: "",
    phone: "",
    email: "",
    title: "",
    content: "",
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { id, value } = e.target;
    setInquiryForm((prev) => ({ ...prev, [id]: value }));
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryForm.name || !inquiryForm.phone || !inquiryForm.title || !inquiryForm.content) {
      alert("이름, 연락처, 제목, 문의 내용은 필수 입력 항목입니다.");
      return;
    }
    
    try {
      // [한글 주석] createSupportInquiryAction 서버 액션을 호출하여 문의 사항을 실제 DB 테이블에 등록합니다.
      // [한글 주석] createSupportInquiryAction 서버 액션을 호출하여 문의 사항을 실제 DB 테이블에 등록합니다.
      const res = await createSupportInquiryAction(inquiryForm);
      
      if (res.success) {
        alert(`안녕하세요 ${inquiryForm.name}님, 문의가 정상적으로 접수되었습니다.\n영업일 기준 24시간 이내에 입력하신 연락처나 이메일로 답변드리겠습니다.`);
        // 성공 시 폼 초기화
        setInquiryForm({
          name: "",
          phone: "",
          email: "",
          title: "",
          content: "",
        });
      } else {
        alert("문의 접수 실패: " + res.error);
      }
    } catch (err) {
      alert("문의를 접수하는 도중 서버 오류가 발생했습니다.");
    }
  };

  return (
    <div className="min-h-screen bg-muted/30 font-sans flex flex-col">
      <Header />

      {/* [한글 주석] 레이아웃 가로 정렬을 타 페이지 및 헤더/푸터와 정렬하기 위해 lg:px-8 추가 */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 lg:px-8 py-8 md:py-12">
        {/* 상단 타이틀 영역 (매물등록의 헤더와 매칭되는 심플 컨셉) */}
        <div className="mb-8">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-6 bg-primary rounded-full" />
            <h1 className="text-2xl md:text-3xl font-extrabold text-foreground tracking-tight">
              고객센터
            </h1>
          </div>
          <p className="text-muted-foreground text-xs md:text-sm mt-2 ml-3.5">
            공장통 이용과 관련하여 궁금한 점이 있으시거나 지원이 필요하시면 언제든지 문의해 주세요.
          </p>
        </div>

        {/* 연락처 카드 그리드 (Navy/Card 테마 적용 및 가독성 개선) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
          {CONTACTS.map((c) => (
            <div key={c.label} className="bg-card rounded-xl border border-border/80 p-5 flex items-start gap-4 transition-all hover:border-primary/40 hover:shadow-md">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 text-primary">
                <c.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground font-bold tracking-wider uppercase mb-0.5">{c.label}</p>
                {/* 이메일과 같이 긴 문자열(@ 포함)은 폰트 크기를 한 단계 줄여 영역 오버플로우 방지 */}
                <p className={`font-extrabold text-foreground tracking-tight break-all ${
                  c.value.includes('@') ? 'text-xs sm:text-sm md:text-base' : 'text-base md:text-lg'
                }`}>
                  {c.value}
                </p>
                <p className="text-[10px] text-muted-foreground/80 mt-1 flex items-center gap-1 font-semibold">
                  <Clock className="w-3 h-3 text-primary/70" />{c.note}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* 탭 네비게이션 */}
        <div className="border-b border-border/60 flex gap-1 mb-8">
          {[
            { id: "faq", label: "자주 묻는 질문" },
            { id: "inquiry", label: "1:1 문의 접수" }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-6 py-3.5 text-sm font-bold border-b-2 transition-all relative ${
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 콘텐츠 본문 */}
        <div className="max-w-4xl">
          {activeTab === "faq" ? (
            /* FAQ 섹션 */
            <section className="animate-in fade-in slide-in-from-bottom-4 duration-300 space-y-8">
              {FAQS.map((group) => (
                <div key={group.category} className="space-y-3">
                  <div className="flex items-center gap-2 mb-2 ml-1">
                    <div className="w-1 h-3.5 bg-primary/80 rounded-full" />
                    <h3 className="font-extrabold text-xs text-muted-foreground tracking-wider uppercase">{group.category}</h3>
                  </div>
                  <div className="grid gap-2.5">
                    {group.items.map((item) => (
                      <details key={item.q} className="group bg-card border border-border/80 rounded-xl hover:border-primary/30 transition-all overflow-hidden [&_summary::-webkit-details-marker]:hidden">
                        <summary className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer list-none font-bold text-foreground group-open:bg-muted/30 text-xs md:text-sm select-none">
                          <span className="flex items-center gap-2.5">
                            <span className="font-black text-primary text-sm">Q.</span>
                            <span className="group-open:text-primary transition-colors">{item.q}</span>
                          </span>
                          <ChevronDown className="w-4 h-4 text-muted-foreground/60 shrink-0 group-open:rotate-180 transition-transform" />
                        </summary>
                        <div className="px-5 pb-5 pt-3 border-t border-border/40 mx-4 text-xs md:text-sm text-muted-foreground">
                          <div className="flex gap-2.5 pt-2">
                            <span className="font-black text-foreground shrink-0 text-sm">A.</span>
                            <p className="font-medium leading-relaxed">{item.a}</p>
                          </div>
                        </div>
                      </details>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ) : (
            /* 1:1 문의 접수 폼 */
            <section className="animate-in fade-in slide-in-from-bottom-4 duration-300">
              <form onSubmit={handleInquirySubmit} className="bg-card border border-border/80 rounded-xl p-6 md:p-8 shadow-xs space-y-6">
                
                {/* 폼 소제목 */}
                <div className="flex items-center gap-2 mb-2 ml-1 border-b border-border/40 pb-4">
                  <HelpCircle className="w-4.5 h-4.5 text-primary" />
                  <h3 className="font-extrabold text-sm text-foreground">문의 내용 작성</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-xs font-bold text-muted-foreground ml-1">이름 <span className="text-destructive">*</span></Label>
                    <Input 
                      id="name" 
                      value={inquiryForm.name} 
                      onChange={handleInputChange} 
                      placeholder="성함을 입력해주세요" 
                      className="h-10.5 rounded-lg bg-blue-50/20 border-slate-200/80 focus-visible:ring-1 focus-visible:ring-primary text-xs font-semibold" 
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone" className="text-xs font-bold text-muted-foreground ml-1">연락처 <span className="text-destructive">*</span></Label>
                    <Input 
                      id="phone" 
                      value={inquiryForm.phone} 
                      onChange={handleInputChange} 
                      placeholder="010-0000-0000" 
                      className="h-10.5 rounded-lg bg-blue-50/20 border-slate-200/80 focus-visible:ring-1 focus-visible:ring-primary text-xs font-semibold" 
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-xs font-bold text-muted-foreground ml-1">이메일</Label>
                  <Input 
                    id="email" 
                    type="email" 
                    value={inquiryForm.email} 
                    onChange={handleInputChange} 
                    placeholder="example@email.com" 
                    className="h-10.5 rounded-lg bg-blue-50/20 border-slate-200/80 focus-visible:ring-1 focus-visible:ring-primary text-xs font-semibold" 
                  />
                </div>
                
                <div className="space-y-2">
                   <Label htmlFor="title" className="text-xs font-bold text-muted-foreground ml-1">제목 <span className="text-destructive">*</span></Label>
                   <Input
                    id="title"
                    value={inquiryForm.title}
                    onChange={handleInputChange}
                    placeholder="문의 제목을 입력해주세요"
                    className="h-10.5 rounded-lg bg-blue-50/20 border-slate-200/80 focus-visible:ring-1 focus-visible:ring-primary text-xs font-semibold"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="content" className="text-xs font-bold text-muted-foreground ml-1">문의 내용 <span className="text-destructive">*</span></Label>
                  <Textarea
                    id="content"
                    value={inquiryForm.content}
                    onChange={handleInputChange}
                    placeholder="문의하실 내용을 자세히 입력해주세요. 운영진이 확인 후 신속하게 답변해 드립니다."
                    rows={6}
                    className="resize-none rounded-lg bg-blue-50/20 border-slate-200/80 text-xs font-semibold focus-visible:ring-1 focus-visible:ring-primary"
                  />
                </div>

                <div className="flex items-start gap-3 p-4 bg-primary/5 border border-primary/10 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <p className="text-[11px] text-muted-foreground/80 leading-relaxed font-semibold">
                    문의 내용은 영업일 기준 평일 24시간 이내 답변 드립니다. <br className="hidden sm:block" />
                    상세한 가이드나 긴글 답변이 필요한 경우 등록하신 이메일로 안내 메일이 발송됩니다.
                  </p>
                </div>

                <Button 
                  type="submit"
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold h-11 text-xs rounded-lg shadow-sm transition-all active:scale-98"
                >
                  문의 접수하기
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </form>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
