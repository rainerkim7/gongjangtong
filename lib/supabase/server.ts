import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/**
 * 서버(Server Component, Server Action, Route Handler)에서 사용하는 Supabase 클라이언트 생성 함수
 * - Next.js 16 App Router 공식 권장 패턴 (@supabase/ssr 사용)
 * - 쿠키를 통해 세션을 읽고 갱신함
 */
export async function createClient() {
  const cookieStore = await cookies()

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url || !anonKey) {
    throw new Error("Supabase 환경 변수가 존재하지 않습니다.")
  }

  return createServerClient(
    url,
    anonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server Component 에서 호출 시 쿠키 set이 무시될 수 있음 (무해함)
          }
        },
      },
    }
  )
}
