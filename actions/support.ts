// actions/support.ts
"use server";

import { createClient } from "@/lib/supabase/server";

export interface SupportInquiryInput {
  name: string;
  phone: string;
  email?: string;
  title: string;  // 문의 제목 (DB의 title 컬럼에 저장)
  content: string;
}

/**
 * [Server Action] 1:1 고객 문의 또는 신고 내역을 DB에 등록합니다.
 * - 비회원(로그인 안 됨)도 접수가 가능하며, 로그인 회원인 경우 user_id를 바인딩하여 적재합니다.
 */
export async function createSupportInquiryAction(
  formData: SupportInquiryInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    // 1. 로그인 회원 세션 파악
    const { data: { user } } = await supabase.auth.getUser();
    const userId = user ? user.id : null;

    // 2. DB에 데이터 INSERT
    // [한글 주석] support_inquiries 테이블에 전달받은 이름, 연락처, 이메일, 문의 제목, 본문 및 매칭 유저 아이디를 삽입합니다.
    const { error } = await supabase
      .from("support_inquiries")
      .insert([
        {
          user_id: userId,
          name: formData.name,
          phone: formData.phone,
          email: formData.email || null,
          title: formData.title,       // [한글 주석] 문의 제목 (rename된 title 컬럼)
          content: formData.content,
          status: "pending" // 기본 상태: 접수대기(pending)
        }
      ]);

    if (error) {
      console.error("[createSupportInquiryAction] DB Insert Error:", error);
      return { success: false, error: "문의를 접수하는 도중 오류가 발생했습니다: " + error.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error("[createSupportInquiryAction] Server Error:", error);
    return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
  }
}
