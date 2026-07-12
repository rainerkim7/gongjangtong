// actions/admin.ts
"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncExpiredProperties } from "./property";

export interface DashboardStats {
  totalUsers: number;
  activeListings: number;
  pendingListings: number;
  expiredListings: number;
  chartData: { name: string; count: number }[];
  recentListings: {
    id: string;
    title: string;
    region: string;
    district: string;
    contactName: string;
    createdAt: string;
  }[];
}

/**
 * [Server Action] 어드민 대시보드 실제 통계 데이터를 Supabase DB에서 조회합니다.
 * - 호출한 사용자의 세션을 검증하여 ADMIN 역할인 경우에만 통계 출력을 허용합니다.
 */
export async function getAdminDashboardStats(): Promise<{ success: boolean; data?: DashboardStats; error?: string }> {
  try {
    const supabase = await createClient();

    // 1. 관리자 권한 확인
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "로그인이 필요합니다." };
    }

    // [한글 주석] users 테이블에서 현재 세션 유저의 역할(user_role)을 조회하여 ADMIN 여부 판별
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("user_role")
      .eq("id", user.id)
      .maybeSingle();

    if (userError || !userData || (userData as any).user_role !== "ADMIN") {
      console.warn(`[Admin Dashboard] unauthorized access attempt by user: ${user.id}`);
      return { success: false, error: "관리자 권한이 없습니다." };
    }

    // 2. 통계 지표 병렬 조회 (성능 최적화)
    const [
      usersCountResult,
      activeCountResult,
      pendingCountResult,
      expiredCountResult,
      recentPropertiesResult,
      chartDataResult
    ] = await Promise.all([
      // 총 회원 수
      supabase.from("users").select("id", { count: "exact", head: true }),
      // 활성 매물 수 (만료일이 현재 시각보다 미래인 매물)
      supabase.from("properties").select("id", { count: "exact", head: true }).gt("expires_at", new Date().toISOString()),
      // 검토 대기 매물 수 (최근 3일 이내 등록된 매물로 정의하여 검토 편의 제공)
      supabase.from("properties").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()),
      // 게시 만료 매물 수 (만료일이 현재 시각보다 과거인 매물)
      supabase.from("properties").select("id", { count: "exact", head: true }).lte("expires_at", new Date().toISOString()),
      // 최근 등록 매물 5건
      supabase.from("properties").select("id, title, region, district, contact_name, created_at").order("created_at", { ascending: false }).limit(5),
      // 주간 신규 매물 등록 추이를 위한 최근 7일 매물 데이터 조회
      supabase.from("properties").select("created_at").gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
    ]);

    // 3. 차트용 주간 일별 데이터 가공 (0건인 날도 온전히 차트에 0으로 표현되도록 채워 넣음)
    const daysOfWeek = ["일", "월", "화", "수", "목", "금", "토"];
    const dailyCounts: Record<string, number> = {};

    // 최근 7일 요일 초기화
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayName = daysOfWeek[d.getDay()];
      dailyCounts[dayName] = 0;
    }

    // 조회된 매물의 요일에 카운트 가산
    if (chartDataResult.data) {
      chartDataResult.data.forEach((item: any) => {
        if (item.created_at) {
          const date = new Date(item.created_at);
          const dayName = daysOfWeek[date.getDay()];
          if (dailyCounts[dayName] !== undefined) {
            dailyCounts[dayName]++;
          }
        }
      });
    }

    // 차트 라이브러리 차트 데이터 양식에 맞춰 변환
    const chartData = Object.keys(dailyCounts).map(name => ({
      name,
      count: dailyCounts[name]
    }));

    // 4. 최근 매물 리스트 포맷 변환
    const recentListings = (recentPropertiesResult.data || []).map((item: any) => ({
      id: item.id,
      title: item.title,
      region: item.region || "",
      district: item.district || "",
      contactName: item.contact_name || "미지정",
      createdAt: item.created_at
    }));

    return {
      success: true,
      data: {
        totalUsers: usersCountResult.count ?? 0,
        activeListings: activeCountResult.count ?? 0,
        pendingListings: pendingCountResult.count ?? 0,
        expiredListings: expiredCountResult.count ?? 0,
        chartData,
        recentListings
      }
    };
  } catch (error: any) {
    console.error("[getAdminDashboardStats] Error fetching admin stats:", error);
    return { success: false, error: "통계 데이터를 불러오는 도중 오류가 발생했습니다." };
  }
}

export interface AdminPropertyItem {
  id: string;
  title: string;
  propertyType: string;
  transactionType: string;
  region: string;
  district: string;
  contactName: string;
  createdAt: string;
  expiresAt: string;
  propertyStatus: string | null;
  status: "active" | "expired" | "sold" | "withdrawn";
  propertyNumber: string | null;
}

/**
 * [Server Action] 어드민용 매물 리스트를 검색어 및 상태 조건에 맞게 DB에서 조회합니다.
 * - 어드민 세션을 2차 검증하여 권한이 있는 경우에만 접근을 허용합니다.
 */
export async function getAdminProperties(params?: {
  searchQuery?: string;
  statusFilter?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  success: boolean;
  data?: {
    properties: AdminPropertyItem[];
    totalCount: number;
    totalPages: number;
    currentPage: number;
  };
  error?: string;
}> {
  try {
    // [한글 주석] 매물을 불러오기 전 만료일이 지난 active 매물들을 expired 상태로 물리 동기화합니다.
    await syncExpiredProperties();

    const supabase = await createClient();

    // 1. 관리자 권한 확인
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "로그인이 필요합니다." };
    }

    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("user_role")
      .eq("id", user.id)
      .maybeSingle();

    if (userError || !userData || (userData as any).user_role !== "ADMIN") {
      return { success: false, error: "관리자 권한이 없습니다." };
    }

    // 2. 기본 parameters 설정
    const page = params?.page || 1;
    const pageSize = params?.pageSize || 10;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    // 3. Supabase 쿼리 초기 설정
    // [한글 주석] exact count 지정을 통해 필터링 조건에 부합하는 총 매물 개수를 정확히 알아냅니다.
    let query = supabase
      .from("properties")
      .select(`
        id, title, property_type, transaction_type, region, district, contact_name, created_at, expires_at, property_status, property_number,
        users:agent_id (
          deleted_at
        )
      `, { count: "exact" });

    // 검색어 필터링 (제목 또는 등록자 이름)
    if (params?.searchQuery) {
      const search = params.searchQuery.trim();
      if (search) {
        query = query.or(`title.ilike.%${search}%,contact_name.ilike.%${search}%`);
      }
    }

    const now = new Date();

    // 4. 상태 필터 조건을 DB 쿼리 단으로 전환 적용
    // [한글 주석] 승인 대기 및 반려됨을 제거하고 탈퇴 비활성(withdrawn) 상태를 신설 및 필터링합니다.
    const statusFilter = params?.statusFilter || "all";
    if (statusFilter === "sold") {
      query = query.eq("property_status", "sold");
    } else if (statusFilter === "withdrawn") {
      query = query.eq("property_status", "withdrawn");
    } else if (statusFilter === "active") {
      // (property_status가 sold, withdrawn이 아니거나 null) AND expires_at > now
      query = query
        .or("property_status.is.null,and(property_status.neq.sold,property_status.neq.withdrawn)")
        .gt("expires_at", now.toISOString());
    } else if (statusFilter === "expired") {
      // (property_status가 sold, withdrawn이 아니거나 null) AND expires_at <= now
      query = query
        .or("property_status.is.null,and(property_status.neq.sold,property_status.neq.withdrawn)")
        .lte("expires_at", now.toISOString());
    }

    // 5. 정렬 및 페이징 범위 지정
    // [한글 주석] 등록일 최신순 정렬 후, range 범위(from, to)로 해당 페이징 데이터만 로드합니다.
    query = query
      .order("created_at", { ascending: false })
      .range(from, to);

    const { data, error, count } = await query;
    if (error) {
      console.error("[getAdminProperties] DB Fetch Error:", error);
      return { success: false, error: "매물 목록을 조회하는 중 오류가 발생했습니다." };
    }

    // 6. DB 매물 목록을 AdminPropertyItem 형태로 가공
    const properties: AdminPropertyItem[] = (data || []).map((item: any) => {
      let status: "active" | "expired" | "sold" | "withdrawn" = "active";
      const expiresAtDate = item.expires_at ? new Date(item.expires_at) : null;
      
      // [한글 주석] DB 상태 혹은 탈퇴 여부를 기준으로 간소화된 4가지 상태를 판별합니다.
      const isAgentWithdrawn = item.property_status === "withdrawn" || (item.users && (item.users as any).deleted_at !== null);

      if (isAgentWithdrawn) {
        status = "withdrawn";
      } else if (item.property_status === "sold") {
        status = "sold";
      } else if (expiresAtDate && expiresAtDate <= now) {
        status = "expired";
      } else {
        status = "active";
      }

      return {
        id: item.id,
        title: item.title,
        propertyType: item.property_type || "",
        transactionType: item.transaction_type || "",
        region: item.region || "",
        district: item.district || "",
        contactName: item.contact_name || "미지정",
        createdAt: item.created_at,
        expiresAt: item.expires_at || "",
        propertyStatus: item.property_status,
        status,
        propertyNumber: item.property_number || null
      };
    });

    const totalCount = count || 0;
    const totalPages = Math.ceil(totalCount / pageSize);

    return {
      success: true,
      data: {
        properties,
        totalCount,
        totalPages,
        currentPage: page
      }
    };
  } catch (error: any) {
    console.error("[getAdminProperties] Error:", error);
    return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
  }
}

/**
 * [Server Action] 특정 매물의 상태(property_status)를 직접 변경합니다.
 * - 거래 완료 처리(sold), 반려(rejected) 등에 사용됩니다.
 */
export async function updateAdminPropertyStatus(
  propertyId: string,
  newStatus: "sold" | "active" | "rejected" | "pending"
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    // 관리자 권한 확인
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "로그인이 필요합니다." };

    const { data: userData } = await supabase
      .from("users")
      .select("user_role")
      .eq("id", user.id)
      .maybeSingle();

    if (!userData || (userData as any).user_role !== "ADMIN") {
      return { success: false, error: "관리자 권한이 없습니다." };
    }

    // [한글 주석] 매물을 게시 중(active) 상태로 되돌릴 때는 DB 상의 property_status(비노출 사유)를 null로 클리어합니다.
    const statusValue = newStatus === "active" ? null : newStatus;

    const { error } = await supabase
      .from("properties")
      .update({ property_status: statusValue, updated_at: new Date().toISOString() })
      .eq("id", propertyId);

    if (error) {
      console.error("[updateAdminPropertyStatus] Error:", error);
      return { success: false, error: "매물 상태 변경 중 오류가 발생했습니다: " + error.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error("[updateAdminPropertyStatus] Error:", error);
    return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
  }
}

/**
 * [Server Action] 특정 매물의 만료일(expires_at)을 지정한 개월 수만큼 연장합니다.
 * - 만약 이미 만료되었다면 현재 시간을 기준으로, 아직 만료되지 않았다면 기존 만료일을 기준으로 연산합니다.
 * - 만약 거래 완료(sold)나 반려(rejected) 등의 사유가 입력되어 있다면, 이를 초기화하여 '게시 중'으로 상태를 전환합니다.
 */
export async function extendAdminPropertyExpiration(
  propertyId: string,
  months: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    // 관리자 권한 확인
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "로그인이 필요합니다." };

    const { data: userData } = await supabase
      .from("users")
      .select("user_role")
      .eq("id", user.id)
      .maybeSingle();

    if (!userData || (userData as any).user_role !== "ADMIN") {
      return { success: false, error: "관리자 권한이 없습니다." };
    }

    // 1. 기존 매물 데이터 확인
    const { data: property, error: fetchError } = await supabase
      .from("properties")
      .select("expires_at, property_status")
      .eq("id", propertyId)
      .single();

    if (fetchError || !property) {
      return { success: false, error: "대상 매물을 찾을 수 없습니다." };
    }

    // 2. 새 만료일 계산
    const now = new Date();
    let baseDate = now;

    if (property.expires_at) {
      const currentExpires = new Date(property.expires_at);
      // 아직 만료 전이라면 기존 만료일에 추가하고, 이미 만료된 매물은 현재 시간을 기준으로 새로 시작합니다.
      if (currentExpires > now) {
        baseDate = currentExpires;
      }
    }

    const newExpiresAt = new Date(baseDate);
    newExpiresAt.setMonth(newExpiresAt.getMonth() + months);

    // 3. 변경할 컬럼 페이로드 작성
    // [한글 주석] 거래완료(sold)나 반려(rejected)된 매물을 연장할 때는
    // 제한 상태를 풀어주기 위해 property_status를 활성화 상태(null)로 복구합니다.
    const updatePayload: any = {
      expires_at: newExpiresAt.toISOString(),
      updated_at: now.toISOString()
    };

    if (property.property_status === "sold" || property.property_status === "rejected" || property.property_status === "pending") {
      updatePayload.property_status = null;
    }

    // 4. DB 업데이트 실행
    const { error: updateError } = await supabase
      .from("properties")
      .update(updatePayload)
      .eq("id", propertyId);

    if (updateError) {
      console.error("[extendAdminPropertyExpiration] Update Error:", updateError);
      return { success: false, error: "만료일 연장 처리 중 오류가 발생했습니다: " + updateError.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error("[extendAdminPropertyExpiration] Error:", error);
    return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
  }
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  userRole: string;
  propertyLimit: number;
  defaultListingDuration: number | null;
  registeredCount: number;
  createdAt: string;
}

/**
 * [Server Action] 어드민용 회원 목록을 검색어 및 권한 조건에 맞게 DB에서 페이징하여 조회합니다.
 * - 어드민 세션을 2차 검증하여 권한이 있는 경우에만 접근을 허용합니다.
 */
export async function getAdminUsers(params?: {
  searchQuery?: string;
  roleFilter?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  success: boolean;
  data?: {
    users: AdminUserItem[];
    totalCount: number;
    totalPages: number;
    currentPage: number;
  };
  error?: string;
}> {
  try {
    const supabase = await createClient();

    // 1. 관리자 권한 확인
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "로그인이 필요합니다." };
    }

    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("user_role")
      .eq("id", user.id)
      .maybeSingle();

    if (userError || !userData || (userData as any).user_role !== "ADMIN") {
      return { success: false, error: "관리자 권한이 없습니다." };
    }

    // 2. 기본 parameters 설정
    const page = params?.page || 1;
    const pageSize = params?.pageSize || 10;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    // 3. Supabase 유저 쿼리 생성
    // [한글 주석] users 테이블에서 유저 목록을 가입일 순으로 조회합니다. (exact count 포함)
    let query = supabase
      .from("users")
      .select("id, name, email, user_role, property_limit, default_listing_duration, created_at", { count: "exact" });

    // 검색어 필터링 (이름 또는 이메일)
    if (params?.searchQuery) {
      const search = params.searchQuery.trim();
      if (search) {
        query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`);
      }
    }

    // 역할 필터링
    // [한글 주석] 기존 UI의 'realtor', 'user' 필터를 DB의 user_role 값인 'REALTOR', 'SELLER'/'BUYER'/'user' 등과 대응하여 처리합니다.
    const roleFilter = params?.roleFilter || "all";
    if (roleFilter === "realtor") {
      query = query.eq("user_role", "REALTOR");
    } else if (roleFilter === "user") {
      // 일반 회원 (REALTOR, ADMIN이 아닌 BUYER, SELLER, user 등)
      query = query.in("user_role", ["BUYER", "SELLER", "user"]);
    }

    // 정렬 및 페이징 적용
    query = query
      .order("created_at", { ascending: false })
      .range(from, to);

    const { data: usersData, error: fetchUsersError, count } = await query;
    if (fetchUsersError) {
      console.error("[getAdminUsers] DB Fetch Error:", fetchUsersError);
      return { success: false, error: "회원 목록을 조회하는 중 오류가 발생했습니다." };
    }

    const totalCount = count || 0;
    const totalPages = Math.ceil(totalCount / pageSize);

    if (!usersData || usersData.length === 0) {
      return {
        success: true,
        data: {
          users: [],
          totalCount: 0,
          totalPages: 0,
          currentPage: page
        }
      };
    }

    // 4. 유저별 실제 활성 매물 등록 개수(registeredCount) 한 번에 집계 (N+1 방지)
    const userIds = usersData.map(u => u.id);
    const now = new Date().toISOString();

    // [한글 주석] properties 테이블에서 현재 활성 상태(만료 전이고 거래완료/보류가 아닌)인 매물 개수를 에이전트(유저)별로 그룹화 집계합니다.
    const { data: countsData, error: countError } = await supabase
      .from("properties")
      .select("agent_id")
      .in("agent_id", userIds)
      .or("property_status.is.null,and(property_status.neq.sold,property_status.neq.pending,property_status.neq.rejected)")
      .gt("expires_at", now);

    if (countError) {
      console.warn("[getAdminUsers] Failed to fetch properties counts:", countError);
    }

    // 에이전트 아이디별 개수 카운트 맵 구성
    const countsMap: Record<string, number> = {};
    userIds.forEach(id => { countsMap[id] = 0; });

    if (countsData) {
      countsData.forEach((item: any) => {
        if (item.agent_id) {
          countsMap[item.agent_id] = (countsMap[item.agent_id] || 0) + 1;
        }
      });
    }

    // 5. 최종 회원 데이터 포맷 구성
    const users: AdminUserItem[] = usersData.map((u: any) => ({
      id: u.id,
      name: u.name || "이름없음",
      email: u.email || "",
      userRole: u.user_role || "user",
      propertyLimit: u.property_limit ?? 10,
      defaultListingDuration: u.default_listing_duration,
      registeredCount: countsMap[u.id] || 0,
      createdAt: u.created_at
    }));

    return {
      success: true,
      data: {
        users,
        totalCount,
        totalPages,
        currentPage: page
      }
    };
  } catch (error: any) {
    console.error("[getAdminUsers] Error:", error);
    return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
  }
}

/**
 * [Server Action] 어드민용 특정 회원의 한도 설정 및 기한, 역할을 업데이트합니다.
 * - 어드민 세션을 2차 검증하여 권한이 있는 경우에만 수정을 허용합니다.
 */
export async function updateAdminUserSettings(
  userId: string,
  settings: {
    userRole?: string;
    propertyLimit?: number;
    defaultListingDuration?: number | null;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    // 관리자 권한 확인
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "로그인이 필요합니다." };

    const { data: userData } = await supabase
      .from("users")
      .select("user_role")
      .eq("id", user.id)
      .maybeSingle();

    if (!userData || (userData as any).user_role !== "ADMIN") {
      return { success: false, error: "관리자 권한이 없습니다." };
    }

    // 업데이트할 페이로드 구성
    const updatePayload: any = {
      updated_at: new Date().toISOString()
    };

    if (settings.userRole !== undefined) {
      updatePayload.user_role = settings.userRole;
    }
    if (settings.propertyLimit !== undefined) {
      updatePayload.property_limit = settings.propertyLimit;
    }
    if (settings.defaultListingDuration !== undefined) {
      updatePayload.default_listing_duration = settings.defaultListingDuration;
    }

    // [한글 주석] users 테이블에 타겟 회원의 한도 및 기간 정보, 역할을 업데이트합니다.
    const { error } = await supabase
      .from("users")
      .update(updatePayload)
      .eq("id", userId);

    if (error) {
      console.error("[updateAdminUserSettings] DB Update Error:", error);
      return { success: false, error: "회원 권한 정보 업데이트 중 오류가 발생했습니다: " + error.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error("[updateAdminUserSettings] Error:", error);
    return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
  }
}

export interface AdminSupportItem {
  id: string;
  inquiryNumber: number; // [한글 주석] 자동 증가 고유 접수번호
  type: "inquiry" | "report";
  typeName: string;
  title: string;
  content: string;
  reporter: string;
  phone: string;
  email: string | null;
  status: "pending" | "resolved";
  statusName: string;
  createdAt: string;
}

/**
 * [Server Action] 어드민용 고객 문의 및 신고 내역을 조건에 맞게 DB에서 페이징하여 조회합니다.
 * - 또한 통계용 카운트(대기 신고, 대기 문의, 해결 완료) 정보를 병렬로 연산하여 반환합니다.
 * - 어드민 세션을 2차 검증하여 권한이 있는 경우에만 접근을 허용합니다.
 */
export async function getAdminSupportItems(params?: {
  page?: number;
  pageSize?: number;
  statusFilter?: string;
}): Promise<{
  success: boolean;
  data?: {
    items: AdminSupportItem[];
    totalCount: number;
    totalPages: number;
    currentPage: number;
    stats: {
      pendingReports: number;
      pendingInquiries: number;
      resolvedCount: number;
    };
  };
  error?: string;
}> {
  try {
    const supabase = await createClient();

    // 1. 관리자 권한 확인
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "로그인이 필요합니다." };
    }

    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("user_role")
      .eq("id", user.id)
      .maybeSingle();

    if (userError || !userData || (userData as any).user_role !== "ADMIN") {
      return { success: false, error: "관리자 권한이 없습니다." };
    }

    // 2. 기본 parameters 설정
    const page = params?.page || 1;
    const pageSize = params?.pageSize || 10;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    // 3. 통계 카운트 병렬 조회 (성능 최적화)
    // [한글 주석] DB에서 대기 신고 건수, 대기 일반 문의 건수, 해결 완료 총 건수를 병렬로 집계합니다.
    const [
      pendingReportsCount,
      pendingInquiriesCount,
      resolvedCountResult
    ] = await Promise.all([
      // [한글 주석] 대기 신고: title에 '신고' 키워드가 포함되면서 status가 pending인 건수
      supabase.from("support_inquiries").select("id", { count: "exact", head: true }).eq("status", "pending").like("title", "%신고%"),
      // [한글 주석] 대기 일반 문의: title에 '신고'가 들어가지 않고 status가 pending인 건수
      supabase.from("support_inquiries").select("id", { count: "exact", head: true }).eq("status", "pending").not("title", "like", "%신고%"),
      // 해결된 내역: status가 resolved인 전체 건수
      supabase.from("support_inquiries").select("id", { count: "exact", head: true }).eq("status", "resolved")
    ]);

    // 4. 본 쿼리 생성
    let query = supabase
      .from("support_inquiries")
      // [한글 주석] inquiry_number(접수번호) 및 명칭을 맞게 rename된 title 콸럼을 포함하여 조회
      .select("id, inquiry_number, user_id, name, phone, email, title, content, status, created_at", { count: "exact" });

    // 상태 필터 적용
    const statusFilter = params?.statusFilter || "all";
    if (statusFilter === "pending") {
      query = query.eq("status", "pending");
    } else if (statusFilter === "resolved") {
      query = query.eq("status", "resolved");
    }

    // 정렬 및 페이징 적용
    query = query
      .order("created_at", { ascending: false })
      .range(from, to);

    const { data: supportData, error: fetchError, count } = await query;
    if (fetchError) {
      console.error("[getAdminSupportItems] DB Fetch Error:", fetchError);
      return { success: false, error: "고객 문의 내역을 조회하는 중 오류가 발생했습니다." };
    }

    const totalCount = count || 0;
    const totalPages = Math.ceil(totalCount / pageSize);

    // 5. 데이터를 프론트엔드 호환 인터페이스 형식으로 가공
    const items: AdminSupportItem[] = (supportData || []).map((item: any) => {
      // [한글 주석] title에 '신고' 키워드가 들어있는 경우 type을 'report'로 판별
      const isReport = (item.title || "").includes("신고");

      return {
        id: item.id,
        inquiryNumber: item.inquiry_number, // [한글 주석] 자동 증가 접수번호
        type: isReport ? "report" : "inquiry",
        typeName: item.title || "",  // [한글 주석] 문의 제목을 typeName으로 전달
        title: item.title || "",
        content: item.content,
        reporter: item.name,
        phone: item.phone,
        email: item.email,
        status: item.status,
        statusName: item.status === "pending" ? "접수대기" : "처리완료",
        createdAt: item.created_at
      };
    });

    return {
      success: true,
      data: {
        items,
        totalCount,
        totalPages,
        currentPage: page,
        stats: {
          pendingReports: pendingReportsCount.count || 0,
          pendingInquiries: pendingInquiriesCount.count || 0,
          resolvedCount: resolvedCountResult.count || 0
        }
      }
    };
  } catch (error: any) {
    console.error("[getAdminSupportItems] Error:", error);
    return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
  }
}

/**
 * [Server Action] 특정 고객 문의/신고 사항을 '해결 완료(resolved)' 상태로 갱신합니다.
 * - 어드민 세션을 2차 검증하여 권한이 있는 경우에만 접근을 허용합니다.
 */
export async function resolveAdminSupportItem(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    // 관리자 권한 확인
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "로그인이 필요합니다." };

    const { data: userData } = await supabase
      .from("users")
      .select("user_role")
      .eq("id", user.id)
      .maybeSingle();

    if (!userData || (userData as any).user_role !== "ADMIN") {
      return { success: false, error: "관리자 권한이 없습니다." };
    }

    // [한글 주석] support_inquiries 테이블에서 특정 문의의 status를 resolved(처리완료) 상태로 변경합니다.
    const { error } = await supabase
      .from("support_inquiries")
      .update({
        status: "resolved",
        updated_at: new Date().toISOString()
      })
      .eq("id", id);

    if (error) {
      console.error("[resolveAdminSupportItem] DB Update Error:", error);
      return { success: false, error: "문의 상태 업데이트 중 오류가 발생했습니다: " + error.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error("[resolveAdminSupportItem] Error:", error);
    return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
  }
}

export interface AdminWithdrawnUserItem {
  id: string;
  userId: string;
  email: string;
  name: string;
  phoneNumber: string;
  userRole: string;
  withdrawnAt: string;
  createdAt: string;
}

/**
 * [Server Action] 어드민용 탈퇴 회원 목록을 검색어 조건에 맞게 withdrawn_users 테이블에서 페이징하여 조회합니다.
 * - 어드민 세션을 검증하여 관리자 권한이 있는 경우에만 열람할 수 있도록 제한합니다.
 */
export async function getAdminWithdrawnUsers(params?: {
  searchQuery?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  success: boolean;
  data?: {
    users: AdminWithdrawnUserItem[];
    totalCount: number;
    totalPages: number;
    currentPage: number;
  };
  error?: string;
}> {
  try {
    const supabase = await createClient();

    // 1. 관리자 권한 확인
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "로그인이 필요합니다." };
    }

    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("user_role")
      .eq("id", user.id)
      .maybeSingle();

    if (userError || !userData || (userData as any).user_role !== "ADMIN") {
      return { success: false, error: "관리자 권한이 없습니다." };
    }

    // 2. 기본 parameters 설정
    const page = params?.page || 1;
    const pageSize = params?.pageSize || 10;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    // 3. withdrawn_users 쿼리 작성 (exact count 포함)
    const adminSupabase = createAdminClient();
    let query = adminSupabase
      .from("withdrawn_users")
      .select("id, user_id, email, name, phone_number, user_role, withdrawn_at, created_at", { count: "exact" });

    // 검색어 필터링 (이름 또는 이메일)
    if (params?.searchQuery) {
      const search = params.searchQuery.trim();
      if (search) {
        query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`);
      }
    }

    // 정렬 및 페이징 적용 (탈퇴일 최신순)
    query = query
      .order("withdrawn_at", { ascending: false })
      .range(from, to);

    const { data, error, count } = await query;
    if (error) {
      console.error("[getAdminWithdrawnUsers] DB Fetch Error:", error);
      return { success: false, error: "탈퇴 회원 목록을 조회하는 중 오류가 발생했습니다." };
    }

    const totalCount = count || 0;
    const totalPages = Math.ceil(totalCount / pageSize);

    // 4. 리스트 변환 및 반환
    const users: AdminWithdrawnUserItem[] = (data || []).map((item: any) => ({
      id: item.id,
      userId: item.user_id,
      email: item.email || "",
      name: item.name || "이름없음",
      phoneNumber: item.phone_number || "",
      userRole: item.user_role || "user",
      withdrawnAt: item.withdrawn_at,
      createdAt: item.created_at
    }));

    return {
      success: true,
      data: {
        users,
        totalCount,
        totalPages,
        currentPage: page
      }
    };
  } catch (error: any) {
    console.error("[getAdminWithdrawnUsers] Error:", error);
    return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
  }
}
