-- =========================================================================
-- open_chat_v2 RPC 함수 정의
-- 공장통 1:1 대화 개설 시 포인트를 차감하고 대화방 및 첫 메시지를 자동 생성하는 함수입니다.
-- =========================================================================

-- 기존 open_chat_v2 함수 제거 (오버로딩 충돌 방지)
DROP FUNCTION IF EXISTS public.open_chat_v2(BIGINT, UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.open_chat_v2(UUID, UUID, UUID, TEXT);

CREATE OR REPLACE FUNCTION public.open_chat_v2(
    p_property_id UUID,     -- 매물 ID (properties 테이블의 PK - UUID)
    p_buyer_id UUID,        -- 구매자(로그인된 유저) ID
    p_seller_id UUID,       -- 매도인(매물 등록자) ID
    p_first_message TEXT    -- 대화 시작 시 자동 전송될 첫 문의글 내용
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER            -- 관리자 권한(SECURITY DEFINER)으로 실행하여 지갑/거래 내역 테이블 접근 보장
AS $$
DECLARE
    v_room_id UUID;
    v_chat_cost INTEGER;
    v_buyer_balance BIGINT;
    v_existing_room_id UUID;
BEGIN
    -- 1. 기존 채팅방 존재 여부 확인 (동일 매물에 대해 동일 구매자가 이미 만든 방이 있는지)
    SELECT id INTO v_existing_room_id
    FROM public.chat_rooms
    WHERE property_id = p_property_id AND buyer_id = p_buyer_id;

    -- 이미 존재한다면 해당 대화방 ID를 반환하여 바로 진입하도록 유도
    IF v_existing_room_id IS NOT NULL THEN
        RETURN jsonb_build_object(
            'success', true,
            'room_id', v_existing_room_id,
            'message', '기존 채팅방이 존재합니다.'
        );
    END IF;

    -- 2. 관리자 설정(site_settings) 테이블에서 대화방 개설 수수료 요금 조회
    SELECT (value->>'chat_open_cost')::INTEGER INTO v_chat_cost
    FROM public.site_settings
    WHERE key = 'point_policy';

    -- 설정값이 없거나 비어있는 경우 기본 요금인 100P를 사용
    IF v_chat_cost IS NULL THEN
        v_chat_cost := 100;
    END IF;

    -- 3. 구매자의 지갑 잔액 조회
    SELECT balance INTO v_buyer_balance
    FROM public.wallets
    WHERE user_id = p_buyer_id;

    -- 지갑 정보가 없거나 보유 포인트가 개설 비용보다 적은 경우 에러 리턴
    IF v_buyer_balance IS NULL OR v_buyer_balance < v_chat_cost THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', '포인트가 부족합니다. (필요 포인트: ' || v_chat_cost || 'P / 보유 포인트: ' || COALESCE(v_buyer_balance, 0) || 'P)'
        );
    END IF;

    -- 4. 구매자 지갑에서 비용 차감 실행
    UPDATE public.wallets
    SET balance = balance - v_chat_cost,
        updated_at = NOW()
    WHERE user_id = p_buyer_id;

    -- 5. 포인트 거래 내역(point_transactions)에 차감 로그 기록
    INSERT INTO public.point_transactions (user_id, amount, type, description, related_entity_id)
    VALUES (p_buyer_id, -v_chat_cost, 'USE', '공장통 톡 대화방 개설 포인트 차감', p_property_id);

    -- 6. 새 대화방(chat_rooms) 개설 (기본적으로 7일의 만료 기간 설정)
    INSERT INTO public.chat_rooms (property_id, buyer_id, seller_id, created_at, expires_at)
    VALUES (p_property_id, p_buyer_id, p_seller_id, NOW(), NOW() + INTERVAL '7 days')
    RETURNING id INTO v_room_id;

    -- 7. 대화방 생성과 동시에 구매자가 전송한 첫 문의 메시지 삽입
    INSERT INTO public.chat_messages (room_id, sender_id, message, created_at, message_type)
    VALUES (v_room_id, p_buyer_id, p_first_message, NOW(), 'TEXT');

    -- 8. 최종 성공 및 생성된 방 ID 반환
    RETURN jsonb_build_object(
        'success', true,
        'room_id', v_room_id
    );

EXCEPTION WHEN OTHERS THEN
    -- 처리 중 임의의 예외 발생 시 에러 메시지 래핑 반환
    RETURN jsonb_build_object(
        'success', false,
        'error', SQLERRM
    );
END;
$$;
