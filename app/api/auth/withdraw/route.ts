import { createClient as createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

/**
 * 회원 탈퇴 처리 API Route (POST /api/auth/withdraw)
 * - 사용자의 현재 세션을 가져와 검증합니다.
 * - DB 백업 테이블(withdrawn_users)에 개인 정보를 안전하게 이전 및 보관합니다.
 * - 서비스 DB(users)의 개인 식별 가능 정보를 마스킹(삭제)합니다.
 * - Supabase Auth(auth.users)에서 유저 계정을 영구 삭제하여, 추후 동일 이메일로의 재가입을 지원합니다.
 */
export async function POST(request: Request) {
  try {
    // 1. 일반 사용자용 서버 Supabase 클라이언트를 생성하여 현재 세션 확인
    const supabase = await createServerClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: "인증되지 않은 사용자입니다. 로그인 후 시도해 주세요." },
        { status: 401 }
      )
    }

    const userId = user.id

    // 2. 어드민 권한(Service Role)의 Supabase 클라이언트 생성
    const adminSupabase = createAdminClient()

    // 3. users 테이블에서 탈퇴할 사용자의 원본 정보 조회
    const { data: userData, error: fetchError } = await adminSupabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single()

    if (fetchError || !userData) {
      console.error("[회원 탈퇴] 사용자 정보 조회 실패:", fetchError)
      return NextResponse.json(
        { error: "회원 정보를 찾을 수 없습니다." },
        { status: 404 }
      )
    }

    // 이미 탈퇴 처리된 경우 체크
    if (userData.deleted_at) {
      return NextResponse.json(
        { error: "이미 탈퇴 처리된 계정입니다." },
        { status: 400 }
      )
    }

    // 4. withdrawn_users 테이블에 원본 정보 백업 삽입 (분리 보관)
    const { error: backupError } = await adminSupabase
      .from('withdrawn_users')
      .insert({
        user_id: userId,
        email: userData.email,
        name: userData.name,
        phone_number: userData.phone_number,
        user_role: userData.user_role,
        created_at: userData.created_at,
        withdrawn_at: new Date().toISOString()
      })

    if (backupError) {
      console.error("[회원 탈퇴] 백업 테이블 저장 실패:", backupError)
      return NextResponse.json(
        { error: "회원 탈퇴 처리 중 오류가 발생했습니다. (백업 실패)" },
        { status: 500 }
      )
    }

    // 5. users 테이블의 개인 정보 마스킹 업데이트 (Soft Delete 정보 갱신)
    // - 이메일을 고유 난수 형태로 가공하여, 차후 신규 가입 시 이메일 중복 충돌을 방지합니다.
    const maskedEmail = `deleted_${Date.now()}_${userId.substring(0, 8)}@gongjangtong.deleted`
    const { error: updateError } = await adminSupabase
      .from('users')
      .update({
        email: maskedEmail,
        name: '탈퇴회원',
        phone_number: '',
        company_name: null,
        registration_number: null,
        office_address: null,
        office_phone: null,
        profile_image_url: null,
        introduction: null,
        owner_introduction: null,
        careers: null,
        main_regions: null,
        deleted_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)

    if (updateError) {
      console.error("[회원 탈퇴] users 테이블 정보 마스킹 실패:", updateError)
      // 백업은 되었으나 마스킹에 실패한 비정상 상황이므로 예외 처리
      return NextResponse.json(
        { error: "회원 탈퇴 처리 중 오류가 발생했습니다. (마스킹 실패)" },
        { status: 500 }
      )
    }

    // 5-2. 사용자가 등록한 모든 매물(properties) 일괄 비활성화 및 숨김 처리
    // - property_status를 'rejected'(반려)로 변경하여 서비스 상에 노출되지 않도록 조치합니다.
    // - 만료일(expires_at)을 과거(1970년)로 지정하여 만료 여부 검증 쿼리에서도 걸러지도록 이중 장치를 마련합니다.
    const { error: propertiesUpdateError } = await adminSupabase
      .from('properties')
      .update({
        property_status: 'withdrawn',
        expires_at: new Date('1970-01-01T00:00:00Z').toISOString(),
        agent_memo: '회원 탈퇴로 인한 매물 자동 비활성화 처리',
        updated_at: new Date().toISOString()
      })
      .eq('agent_id', userId)

    if (propertiesUpdateError) {
      console.error("[회원 탈퇴] 등록 매물 비활성화 실패:", propertiesUpdateError)
      return NextResponse.json(
        { error: "등록 매물 정보 비활성화 처리 중 오류가 발생했습니다." },
        { status: 500 }
      )
    }

    // 6. Supabase Auth(auth.users)에서 해당 사용자 삭제
    // - 이를 통해 동일 이메일로 신규 회원가입 시 중복 에러(User already registered)가 발생하지 않게 됩니다.
    const { error: deleteAuthError } = await adminSupabase.auth.admin.deleteUser(userId)

    if (deleteAuthError) {
      console.error("[회원 탈퇴] Auth 계정 삭제 실패:", deleteAuthError)
      return NextResponse.json(
        { error: "인증 정보 삭제 중 오류가 발생했습니다." },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: "회원 탈퇴 처리가 안전하게 완료되었습니다."
    })

  } catch (error: any) {
    console.error("[회원 탈퇴] 처리 중 예기치 못한 예외 발생:", error)
    return NextResponse.json(
      { error: error.message || "회원 탈퇴 처리 도중 예기치 못한 오류가 발생했습니다." },
      { status: 500 }
    )
  }
}
