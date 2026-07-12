import { createBrowserClient } from '@supabase/ssr'

/**
 * 브라우저(Client Component)에서 사용하는 Supabase 클라이언트 생성 함수
 * - "use client" 컴포넌트에서만 사용할 것
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url || !anonKey) {
    throw new Error(
      "Supabase 환경 변수가 존재하지 않습니다. `.env.local` 파일 설정을 확인하시고 Next.js 개발 서버(pnpm dev)를 재시작해 주세요."
    )
  }

  return createBrowserClient(url, anonKey)
}
