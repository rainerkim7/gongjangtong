/** @type {import('next').NextConfig} */
const nextConfig = {
  // [한글 주석] 개발 환경 좌측 하단 Next.js 개발 모드 인디케이터 배지 완전히 끄기
  devIndicators: false,
  images: {
    // [한글 주석] Vercel/Next.js 자체 이미지 최적화를 활성화하기 위해 unoptimized 속성을 제거하고 remotePatterns를 정의합니다.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'aritafpspygbtjbhvcqc.supabase.co',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.pexels.com',
        pathname: '/**',
      }
    ],
  },
  // Next.js 15+ 스펙에 맞추어 experimental 밖의 최상위 옵션으로 정의합니다.
  // 외부 IP/도메인에서 개발 서버 접속 시 Fast Refresh HMR 등 리소스 차단을 방지하는 호스트 목록입니다.
  allowedDevOrigins: ['218.39.202.99'],
}

export default nextConfig
