-- =========================================================================
-- 공장톡 1:1 대화방 스펙 보완 마이그레이션 (가격 제안, 방문 예약, 파일 전송 지원)
-- chat_messages 테이블에 offer_id, visit_id, file_url, file_name 컬럼을 추가하고,
-- price_offers 및 property_visits 테이블을 정의하여 외래 키 제약 조건과 RLS 정책을 설정합니다.
-- =========================================================================

-- 1. 가격 제안(price_offers) 테이블 생성 (없는 경우에만)
CREATE TABLE IF NOT EXISTS public.price_offers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    offer_price BIGINT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'withdrawn')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 2. 방문 예약(property_visits) 테이블 생성 (없는 경우에만)
CREATE TABLE IF NOT EXISTS public.property_visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
    visitor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed')),
    slots JSONB NOT NULL,
    selected_slot JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 3. chat_messages 테이블에 누락된 가격 제안/방문 예약/파일 첨부 관련 컬럼 안전 추가
ALTER TABLE public.chat_messages 
ADD COLUMN IF NOT EXISTS offer_id UUID REFERENCES public.price_offers(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS visit_id UUID REFERENCES public.property_visits(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS file_url TEXT,
ADD COLUMN IF NOT EXISTS file_name TEXT;

-- 4. RLS (Row Level Security) 설정 활성화
ALTER TABLE public.price_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_visits ENABLE ROW LEVEL SECURITY;

-- 5. RLS 정책 설정
-- price_offers 정책 (조회/생성/수정 권한을 대화방 멤버로 제한)
DROP POLICY IF EXISTS "Members can view price offers" ON public.price_offers;
CREATE POLICY "Members can view price offers" ON public.price_offers
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.chat_rooms
        WHERE id = price_offers.room_id
        AND (buyer_id = auth.uid() OR seller_id = auth.uid())
    )
);

DROP POLICY IF EXISTS "Members can create price offers" ON public.price_offers;
CREATE POLICY "Members can create price offers" ON public.price_offers
FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.chat_rooms
        WHERE id = price_offers.room_id
        AND (buyer_id = auth.uid() OR seller_id = auth.uid())
    )
    AND auth.uid() = sender_id
);

DROP POLICY IF EXISTS "Members can update price offers" ON public.price_offers;
CREATE POLICY "Members can update price offers" ON public.price_offers
FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.chat_rooms
        WHERE id = price_offers.room_id
        AND (buyer_id = auth.uid() OR seller_id = auth.uid())
    )
);

-- property_visits 정책 (조회/생성/수정 권한을 대화방 멤버로 제한)
DROP POLICY IF EXISTS "Members can view property visits" ON public.property_visits;
CREATE POLICY "Members can view property visits" ON public.property_visits
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.chat_rooms
        WHERE id = property_visits.room_id
        AND (buyer_id = auth.uid() OR seller_id = auth.uid())
    )
);

DROP POLICY IF EXISTS "Members can create property visits" ON public.property_visits;
CREATE POLICY "Members can create property visits" ON public.property_visits
FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.chat_rooms
        WHERE id = property_visits.room_id
        AND (buyer_id = auth.uid() OR seller_id = auth.uid())
    )
    AND auth.uid() = visitor_id
);

DROP POLICY IF EXISTS "Members can update property visits" ON public.property_visits;
CREATE POLICY "Members can update property visits" ON public.property_visits
FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.chat_rooms
        WHERE id = property_visits.room_id
        AND (buyer_id = auth.uid() OR seller_id = auth.uid())
    )
);

-- 6. Supabase PostgREST API 스키마 캐시 즉각적인 새로고침 지시
NOTIFY pgrst, 'reload schema';

-- 7. Supabase Realtime 활성화 및 테이블 등록
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.price_offers;
ALTER PUBLICATION supabase_realtime ADD TABLE public.property_visits;

-- 8. Realtime 필터링 및 업데이트 이벤트를 위해 REPLICA IDENTITY FULL 설정
ALTER TABLE public.chat_rooms REPLICA IDENTITY FULL;
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
ALTER TABLE public.price_offers REPLICA IDENTITY FULL;
ALTER TABLE public.property_visits REPLICA IDENTITY FULL;

-- 9. 대화방 Soft Delete (논리적 삭제 및 숨김) 컬럼 및 UPDATE RLS 추가
ALTER TABLE public.chat_rooms 
ADD COLUMN IF NOT EXISTS buyer_deleted_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS seller_deleted_at TIMESTAMP WITH TIME ZONE;

DROP POLICY IF EXISTS "Users can update their own chat rooms" ON public.chat_rooms;
CREATE POLICY "Users can update their own chat rooms"
ON public.chat_rooms FOR UPDATE
USING (auth.uid() = buyer_id OR auth.uid() = seller_id)
WITH CHECK (auth.uid() = buyer_id OR auth.uid() = seller_id);

-- 10. 대화방을 여는 사람(구매자/판매자 공통)이 포인트를 결제하도록 하는 RPC 함수 추가
CREATE OR REPLACE FUNCTION public.open_chat_by_creator(
    p_property_id UUID,
    p_buyer_id UUID,
    p_seller_id UUID,
    p_creator_id UUID,     -- 대화방을 열어 포인트를 차감할 주체의 ID
    p_first_message TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER            -- 관리자 권한으로 실행하여 지갑/거래 내역 테이블 접근 보장
AS $$
DECLARE
    v_room_id UUID;
    v_chat_cost INTEGER;
    v_creator_balance BIGINT;
    v_existing_room_id UUID;
BEGIN
    -- 1. 기존 채팅방 존재 여부 확인
    SELECT id INTO v_existing_room_id
    FROM public.chat_rooms
    WHERE property_id = p_property_id AND buyer_id = p_buyer_id;

    -- 이미 존재한다면 해당 대화방 ID를 반환 (포인트 차감 없이 복원만 처리)
    IF v_existing_room_id IS NOT NULL THEN
        UPDATE public.chat_rooms
        SET buyer_deleted_at = NULL,
            seller_deleted_at = NULL
        WHERE id = v_existing_room_id;

        RETURN jsonb_build_object(
            'success', true,
            'room_id', v_existing_room_id,
            'is_new', false,
            'message', '기존 채팅방이 존재하여 포인트 차감 없이 이동합니다.'
        );
    END IF;

    -- 2. 관리자 설정(site_settings) 테이블에서 대화방 개설 수수료 요금 조회
    SELECT (value->>'chat_open_cost')::INTEGER INTO v_chat_cost
    FROM public.site_settings
    WHERE key = 'point_policy';

    IF v_chat_cost IS NULL THEN
        v_chat_cost := 100;
    END IF;

    -- 3. 개설자(p_creator_id)의 지갑 잔액 조회
    SELECT balance INTO v_creator_balance
    FROM public.wallets
    WHERE user_id = p_creator_id;

    -- 보유 포인트가 개설 비용보다 적은 경우 에러 리턴
    IF v_creator_balance IS NULL OR v_creator_balance < v_chat_cost THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', '포인트가 부족합니다. (필요 포인트: ' || v_chat_cost || 'P / 보유 포인트: ' || COALESCE(v_creator_balance, 0) || 'P)'
        );
    END IF;

    -- 4. 개설자 지갑에서 비용 차감 실행
    UPDATE public.wallets
    SET balance = balance - v_chat_cost,
        updated_at = NOW()
    WHERE user_id = p_creator_id;

    -- 5. 포인트 거래 내역(point_transactions)에 차감 로그 기록
    INSERT INTO public.point_transactions (user_id, amount, type, description, related_entity_id)
    VALUES (p_creator_id, -v_chat_cost, 'USE', '공장통 톡 대화방 개설 포인트 차감', p_property_id);

    -- 6. 새 대화방(chat_rooms) 개설 (기본 7일 만료 기한 부여)
    INSERT INTO public.chat_rooms (property_id, buyer_id, seller_id, created_at, expires_at)
    VALUES (p_property_id, p_buyer_id, p_seller_id, NOW(), NOW() + INTERVAL '7 days')
    RETURNING id INTO v_room_id;

    -- 7. 대화방 생성과 동시에 첫 메시지 자동 삽입
    IF p_first_message IS NOT NULL AND p_first_message <> '' THEN
        INSERT INTO public.chat_messages (room_id, sender_id, message, created_at, message_type)
        VALUES (v_room_id, p_creator_id, p_first_message, NOW(), 'TEXT');
    END IF;

    -- 8. 최종 성공 및 생성된 방 ID 반환
    RETURN jsonb_build_object(
        'success', true,
        'room_id', v_room_id,
        'is_new', true
    );
END;
$$;

-- 11. 매물 상세 페이지 조회수(views) RLS 우회 안전 증가 RPC 함수 추가
CREATE OR REPLACE FUNCTION public.increment_property_views(p_property_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER            -- RLS 정책을 우회하여 views 필드를 직접 업데이트
AS $$
BEGIN
    UPDATE public.properties
    SET views = COALESCE(views, 0) + 1
    WHERE id = p_property_id;
END;
$$;

-- 12. properties 테이블의 property_status NULL 값 방어 제약조건 추가
UPDATE public.properties 
SET property_status = 'active' 
WHERE property_status IS NULL;

ALTER TABLE public.properties 
ALTER COLUMN property_status SET DEFAULT 'active',
ALTER COLUMN property_status SET NOT NULL;

-- 13. 받은 문의함 '새 문의' 읽음 여부 처리를 위한 컬럼 추가
ALTER TABLE public.property_inquiries 
ADD COLUMN IF NOT EXISTS is_inquiry_read BOOLEAN DEFAULT FALSE;
