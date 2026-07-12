import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { MyPageContent } from "@/components/mypage/mypage-content";
// 이전 프로젝트의 Navbar 대신 현재 프로젝트의 Header 컴포넌트를 사용합니다.
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Suspense } from "react";

export default async function MyPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // 로그인하지 않은 경우 로그인 페이지로 리다이렉트
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col">
      {/* 현재 프로젝트의 레이아웃 헤더를 렌더링합니다. */}
      <Header />
      <main className="flex-grow pt-8 pb-16">
        {/* [한글 주석] 클라이언트 컴포넌트 내에서 useSearchParams를 사용하므로 static pre-rendering 에러 방지를 위해 Suspense로 감싸줍니다. */}
        <Suspense fallback={<div className="flex justify-center items-center min-h-[400px] text-muted-foreground font-medium">페이지 정보를 불러오고 있습니다...</div>}>
          <MyPageContent user={user} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
