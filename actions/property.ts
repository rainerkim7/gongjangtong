// actions/property.ts
"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { PropertyDetail } from "@/types/property";
import { revalidatePath } from "next/cache";



/**
 * [Server Action] Supabase에 DB 매물 정보를 등록합니다.
 */
export async function createPropertyAction(formData: Partial<PropertyDetail>) {
    try {
        const supabase = await createClient();
        
        // 사용자 인증 확인
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return { success: false, error: "로그인이 필요합니다." };
        }

        // [한글 주석] 로그인된 세션 유저의 실제 마이페이지 프로필(users 테이블) 정보를 쿼리합니다.
        const { data: dbUser, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .maybeSingle();

        if (userError || !dbUser) {
            console.error("User profile fetch error:", userError);
            return { success: false, error: "사용자 프로필 정보를 불러올 수 없습니다. 마이페이지 설정을 확인하세요." };
        }

        // [한글 주석] 마이페이지 프로필 정보로부터 등록자 정보 변수 추출
        const contactName = dbUser.name || "등록자 정보 없음";
        const phoneNumber = dbUser.phone_number || dbUser.office_phone || "";
        const email = dbUser.email || user.email;
        const isRealtor = dbUser.user_role === 'REALTOR';

        // [한글 주석] 중복 매물 등록 제한 해제 (포인트 차감 및 만료 정책으로 어뷰징이 방지되므로 동일 주소 등록 허용)

        // 1. 매물 고유 번호 동적 생성 및 채번 로직 (등록 년도 2자리 + 등록 월 2자리 + 시.도 지역 영문자 + 지역별 등록순서 번호 4자리)
        const now = new Date();
        const yy = String(now.getFullYear()).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        
        const regionCodeMap: Record<string, string> = {
            seoul: "A", gyeonggi: "B", incheon: "C", busan: "D", daegu: "E",
            gwangju: "F", daejeon: "G", ulsan: "H", sejong: "I", gangwon: "J",
            chungbuk: "K", chungnam: "L", jeonbuk: "M", jeonnam: "N", gyeongbuk: "O",
            gyeongnam: "P", jeju: "Q"
        };
        const regionChar = regionCodeMap[formData.region || "seoul"] || "X";
        const numberPrefix = `${yy}${mm}${regionChar}`; // 예: "2605B"

        // 해당 접두사(예: "2605B%")로 시작하는 마지막 매물 고유 번호 1건을 조회
        const { data: lastProperties, error: fetchError } = await supabase
            .from("properties")
            .select("property_number")
            .like("property_number", `${numberPrefix}%`)
            .order("property_number", { ascending: false })
            .limit(1);

        let nextSeq = 1;
        if (!fetchError && lastProperties && lastProperties.length > 0 && lastProperties[0].property_number) {
            const lastNumStr = lastProperties[0].property_number;
            const seqPart = lastNumStr.slice(-4);
            const lastSeq = parseInt(seqPart, 10);
            if (!isNaN(lastSeq)) {
                nextSeq = lastSeq + 1;
            }
        }
        const propertyNumber = `${numberPrefix}${nextSeq.toString().padStart(4, "0")}`;

        // [포인트 결제 로직 추가]
        // 1. 설정값(요금표) 불러오기
        const { data: settings } = await supabase.from('site_settings').select('value').eq('key', 'point_policy').single();
        const policy = (settings as { value: any } | null)?.value || {
            listing_tier1_max: 200000, listing_tier1_cost: 100,
            listing_tier2_max: 500000, listing_tier2_cost: 200,
            listing_tier3_cost: 300,
            featured_7days_cost: 50, featured_14days_cost: 90,
            featured_21days_cost: 130, featured_28days_cost: 160
        };

        // 2. 가격 기반 기본 차감 포인트 계산 (이미 만원 단위이므로 그대로 사용)
        const propertyValueInManwon = formData.price || formData.deposit || 0;
        let pointsPerMonth = 0;
        
        if (propertyValueInManwon < policy.listing_tier1_max) pointsPerMonth = policy.listing_tier1_cost;
        else if (propertyValueInManwon < policy.listing_tier2_max) pointsPerMonth = policy.listing_tier2_cost;
        else pointsPerMonth = policy.listing_tier3_cost;

        const durationMonths = formData.durationMonths || 1;
        const listingCost = pointsPerMonth * durationMonths;

        // 3. 추천매물 차감 포인트 계산
        let featuredCost = 0;
        if (formData.isFeatured) {
            const days = formData.featuredDurationDays || 7;
            if (days === 7) featuredCost = policy.featured_7days_cost;
            else if (days === 14) featuredCost = policy.featured_14days_cost;
            else if (days === 21) featuredCost = policy.featured_21days_cost;
            else if (days === 28) featuredCost = policy.featured_28days_cost;
        }

        const totalCost = listingCost + featuredCost;

        // 4. 유저 지갑 잔액 확인
        const { data: wallet } = await supabase.from('wallets').select('balance').eq('user_id', user.id).single();
        if (!wallet || (wallet as { balance: number }).balance < totalCost) {
            return { success: false, error: "포인트가 부족합니다. 결제를 진행할 수 없습니다." };
        }

        // [유저 역할 변경 로직 추가]
        // 일반 유저(BUYER)가 매물을 등록할 때 역할을 SELLER로 변경
        const { data: userData } = await supabase
            .from('users')
            .select('user_role')
            .eq('id', user.id)
            .maybeSingle();

        const userObj = userData as { user_role: string | null } | null;
        if (userObj && (userObj.user_role === 'BUYER' || !userObj.user_role)) {
            await (supabase
                .from('users') as any)
                .update({ user_role: 'SELLER' })
                .eq('id', user.id);
            console.log(`[CreateProperty] User role updated to SELLER for user ${user.id}`);
        }

        // 5. 날짜 계산 (기본 노출일 및 추천 노출일)
        const expiresAt = new Date();
        expiresAt.setMonth(expiresAt.getMonth() + durationMonths);

        let featuredExpiresAt = null;
        if (formData.isFeatured) {
            featuredExpiresAt = new Date();
            featuredExpiresAt.setDate(featuredExpiresAt.getDate() + (formData.featuredDurationDays || 7));
        }

        // 2. DB에 매물 데이터 INSERT (등록번호 및 만료일 포함)
        // [보안/무결성] 유효한 URL만 포함하도록 필터링 (Thumb1 등 잘못된 값 방지)
        const validImages = (formData.images || []).filter(url => 
            url && typeof url === 'string' && (url.startsWith('http') || url.startsWith('https'))
        );

        console.log(`[CreateProperty] Property Number: ${propertyNumber}, Valid Images Count: ${validImages.length}`);
        if (validImages.length < (formData.images || []).length) {
            console.warn(`[CreateProperty] Invalid images detected and filtered out! Original:`, formData.images);
        }

        const { data, error } = await (supabase
            .from('properties') as any)
            .insert([
                {
                    agent_id: user.id,
                    property_number: propertyNumber,
                    property_type: formData.type,
                    transaction_type: formData.dealType,
                    title: formData.title,
                    region: formData.region,
                    district: formData.district,
                    address: formData.address,
                    detail_address: formData.detailAddress,
                    land_area: formData.area,
                    building_area: formData.buildArea,
                    total_floor_area: formData.totalFloorArea,
                    supply_area: formData.supplyArea,
                    private_area: formData.privateArea,
                    floor_position: formData.floorPosition,
                    price: formData.price,
                    deposit: formData.deposit ? Number(formData.deposit) : null,
                    jimok: formData.jimok,
                    use_zone: formData.useZone,
                    building_structure: formData.buildingStructure,
                    road_access: formData.roadAccess,
                    floors: formData.floors,
                    ceiling_height: formData.ceilingHeight,
                    direction: formData.direction,
                    electricity_capacity: formData.electricityCapacity,
                    office_count: formData.officeCount,
                    parking_count: formData.parkingCount,
                    elevator_count: formData.elevatorCount,
                    hoist: formData.hoist,
                    approval_date: formData.approvalDate,
                    move_in_date: formData.moveInDate,
                    maintenance_fee: formData.maintenanceFee,
                    property_status: formData.propertyStatus,
                    description: formData.description,
                    images: validImages,
                    contact_name: contactName,
                    phone_number: phoneNumber,
                    email: email,
                    is_realtor: isRealtor,
                    duration_months: durationMonths,
                    expires_at: expiresAt.toISOString(),
                    is_featured: formData.isFeatured || false,
                    featured_expires_at: featuredExpiresAt ? featuredExpiresAt.toISOString() : null,
                    youtube_url: formData.youtubeUrl
                }
            ])
            .select()
            .single();

        if (error) {
            console.error("Supabase Error:", error);
            return { success: false, error: error.message };
        }

        // [포인트 차감 처리]
        if (totalCost > 0) {
            // [보안 조치] wallets 테이블 직접 UPDATE RLS 제한에 대응하여, RLS를 우회하는 SECURITY DEFINER RPC 함수를 호출하여 안전하게 포인트를 차감하고 이용 내역을 적재함
            const { data: deductSuccess, error: deductError } = await supabase.rpc('deduct_user_points', {
                p_user_id: user.id,
                p_amount: totalCost,
                p_type: 'property_listing',
                p_description: `매물 등록 (기본 ${durationMonths}개월${formData.isFeatured ? `, 추천 ${formData.featuredDurationDays}일` : ''})`,
                p_related_entity_id: data.id
            });

            if (deductError || !deductSuccess) {
                console.error("[CreateProperty] 포인트 차감 실패:", deductError);
                return { success: false, error: "포인트 차감 처리 중 오류가 발생했습니다: " + (deductError?.message || "") };
            }
        }

        // [한글 주석] 메인페이지 추천매물 캐시 갱신
        revalidatePath("/");

        return { success: true, data: { ...data, propertyNumber } };
    } catch (error) {
        console.error("Action Error:", error);
        return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
    }
}
/**
 * [Server Action] Supabase의 매물 정보를 수정합니다.
 */
export async function updatePropertyAction(id: string, formData: Partial<PropertyDetail>) {
    try {
        const supabase = await createClient();
        
        // 사용자 인증 확인
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return { success: false, error: "로그인이 필요합니다." };
        }

        // 해당 매물의 작성자 본인인지 확인
        const { data: property, error: fetchError } = await (supabase
            .from('properties') as any)
            .select('agent_id')
            .eq('id', id)
            .single();

        if (fetchError || !property || property.agent_id !== user.id) {
            return { success: false, error: "수정 권한이 없습니다." };
        }

        // [한글 주석] 로그인된 세션 유저의 실제 마이페이지 프로필(users 테이블) 정보를 쿼리하여 자동 매핑을 보장합니다.
        const { data: dbUser, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .maybeSingle();

        if (userError || !dbUser) {
            console.error("User profile fetch error during update:", userError);
            return { success: false, error: "사용자 프로필 정보를 불러올 수 없습니다." };
        }

        const contactName = dbUser.name || "등록자 정보 없음";
        const phoneNumber = dbUser.phone_number || dbUser.office_phone || "";
        const email = dbUser.email || user.email;
        const isRealtor = dbUser.user_role === 'REALTOR';

        // [보안/무결성] 유효한 URL만 포함하도록 필터링 (Thumb1 등 잘못된 값 방지)
        const validImages = (formData.images || []).filter(url => 
            url && typeof url === 'string' && (url.startsWith('http') || url.startsWith('https'))
        );

        // DB 데이터 업데이트 (등록번호는 이미 있으므로 제외)
        const { data, error } = await (supabase
            .from('properties') as any)
            .update({
                property_type: formData.type,
                transaction_type: formData.dealType,
                title: formData.title,
                region: formData.region,
                district: formData.district,
                address: formData.address,
                detail_address: formData.detailAddress,
                land_area: formData.area,
                building_area: formData.buildArea,
                total_floor_area: formData.totalFloorArea,
                supply_area: formData.supplyArea,
                private_area: formData.privateArea,
                floor_position: formData.floorPosition,
                price: formData.price,
                deposit: formData.deposit ? Number(formData.deposit) : null,
                jimok: formData.jimok,
                use_zone: formData.useZone,
                building_structure: formData.buildingStructure,
                road_access: formData.roadAccess,
                floors: formData.floors,
                ceiling_height: formData.ceilingHeight,
                direction: formData.direction,
                electricity_capacity: formData.electricityCapacity,
                office_count: formData.officeCount,
                parking_count: formData.parkingCount,
                elevator_count: formData.elevatorCount,
                hoist: formData.hoist,
                approval_date: formData.approvalDate,
                move_in_date: formData.moveInDate,
                maintenance_fee: formData.maintenanceFee,
                property_status: formData.propertyStatus,
                description: formData.description,
                images: validImages,
                contact_name: contactName,
                phone_number: phoneNumber,
                email: email,
                is_realtor: isRealtor,
                youtube_url: formData.youtubeUrl,
                updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .select();

        const updatedData = data?.[0];

        if (error) {
            console.error("Supabase Error:", error);
            return { success: false, error: error.message };
        }

        if (!updatedData) {
            return { success: false, error: "매물 정보를 업데이트할 수 없습니다. (ID 확인 필요)" };
        }

        // [한글 주석] 메인페이지 추천매물 캐시 갱신
        revalidatePath("/");

        return { success: true, data: updatedData };
    } catch (error) {
        console.error("Action Error:", error);
        return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
    }
}

/**
 * [Server Action] Supabase의 매물 정보를 삭제합니다.
 */
export async function deletePropertyAction(id: string) {
    try {
        const supabase = await createClient();
        
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return { success: false, error: "로그인이 필요합니다." };

        const { data: property, error: fetchError } = await (supabase
            .from('properties') as any)
            .select('agent_id')
            .eq('id', id)
            .single();

        if (fetchError || !property || property.agent_id !== user.id) {
            return { success: false, error: "삭제 권한이 없습니다." };
        }

        const { error } = await (supabase
            .from('properties') as any)
            .delete()
            .eq('id', id);

        if (error) {
            return { success: false, error: error.message };
        }

        // [한글 주석] 메인페이지 추천매물 캐시 갱신
        revalidatePath("/");

        return { success: true };
    } catch (error) {
        return { success: false, error: "서버 처리 중 오류가 발생했습니다." };
    }
}

/**
 * [Server Action] 기존 매물을 '추천 매물(Featured)'로 유료 업그레이드합니다.
 */
export async function upgradeToFeaturedAction(propertyId: string, durationDays: number) {
    try {
        const supabase = await createClient();
        
        if (!propertyId) {
            return { success: false, error: "유효하지 않은 매물 ID입니다." };
        }
        
        // 1. 사용자 인증 확인
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return { success: false, error: "로그인이 필요합니다." };

        // 2. 해당 매물의 소유자인지 확인 (데이터베이스 실제 컬럼명인 is_featured를 사용합니다)
        const { data: property, error: fetchError } = await (supabase
            .from('properties') as any)
            .select('agent_id, is_featured')
            .eq('id', propertyId)
            .single();

        if (fetchError || !property || property.agent_id !== user.id) {
            return { success: false, error: "권한이 없거나 매물을 찾을 수 없습니다." };
        }

        // 3. 설정값(요금표) 불러오기
        const { data: settings } = await supabase.from('site_settings').select('value').eq('key', 'point_policy').single();
        const policy = (settings as { value: any } | null)?.value || {
            featured_7days_cost: 50, featured_14days_cost: 90,
            featured_21days_cost: 130, featured_28days_cost: 160
        };

        // 4. 차감 포인트 계산
        let featuredCost = 0;
        if (durationDays === 7) featuredCost = policy.featured_7days_cost;
        else if (durationDays === 14) featuredCost = policy.featured_14days_cost;
        else if (durationDays === 21) featuredCost = policy.featured_21days_cost;
        else if (durationDays === 28) featuredCost = policy.featured_28days_cost;
        else return { success: false, error: "유효하지 않은 노출 기간입니다." };

        // 5. 지갑 잔액 확인
        const { data: wallet } = await supabase.from('wallets').select('balance').eq('user_id', user.id).single();
        if (!wallet || (wallet as { balance: number }).balance < featuredCost) {
            return { success: false, error: "포인트가 부족합니다." };
        }

        // 6. DB 업데이트 (매물 추천 여부 반영 - is_featured)
        const { data: updateData, error: updateError } = await (supabase
            .from('properties') as any)
            .update({
                is_featured: true
            })
            .eq('id', propertyId)
            .select();

        if (updateError) throw updateError;

        if (!updateData || updateData.length === 0) {
            console.error(`[upgradeToFeaturedAction] Update failed for id: ${propertyId}. No rows affected.`);
            return { success: false, error: "매물 정보를 업데이트하지 못했습니다. 권한이 없거나 대상 매물이 없습니다." };
        }

        // 7. [보안 조치] wallets 테이블 직접 UPDATE RLS 제한에 대응하여, RPC 함수를 호출하여 안전하게 포인트를 차감하고 이용 내역을 적재함
        const { data: deductSuccess, error: deductError } = await supabase.rpc('deduct_user_points', {
            p_user_id: user.id,
            p_amount: featuredCost,
            p_type: 'featured_upgrade',
            p_description: `추천 매물 ${durationDays}일 연장/등록`,
            p_related_entity_id: propertyId
        });

        if (deductError || !deductSuccess) {
            console.error("[UpgradeToFeatured] 포인트 차감 실패:", deductError);
            return { success: false, error: "포인트 차감 처리 중 오류가 발생했습니다: " + (deductError?.message || "") };
        }

        // [한글 주석] 메인페이지 추천매물 캐시 갱신
        revalidatePath("/");

        return { success: true };
    } catch (error: any) {
        console.error("Featured Upgrade Error:", error);
        return { success: false, error: `서버 처리 중 오류가 발생했습니다: ${error.message || error}` };
    }
}

/**
 * [Server Action] 만료일(expires_at)이 지났으나 상태가 여전히 'active'인 매물들을 DB에서 'expired' 상태로 물리적 업데이트합니다.
 * - 일반 사용자 화면이나 어드민 화면에서 매물을 불러오기 전 호출하여 데이터를 동기화합니다.
 */
export async function syncExpiredProperties() {
  try {
    const adminSupabase = createAdminClient();
    const now = new Date().toISOString();
    
    // [한글 주석] property_status가 'active' 이면서 expires_at <= now 인 매물들을 'expired'로 물리 업데이트합니다.
    const { error } = await adminSupabase
      .from("properties")
      .update({ property_status: "expired" })
      .eq("property_status", "active")
      .lte("expires_at", now);
      
    if (error) {
      console.error("[syncExpiredProperties] Error updating expired listings:", error);
    }
  } catch (err) {
    console.error("[syncExpiredProperties] Exception:", err);
  }
}
