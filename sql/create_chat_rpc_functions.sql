-- =========================================================================
-- 공장톡 1:1 대화방 확장 RPC 함수 정의 (v2)
-- 대화 기간 연장 및 포인트 차감 파일 전송 기능을 원자적(Atomic)으로 처리하는 함수들입니다.
-- =========================================================================

-- 1. 대화 기간 연장 RPC 함수 (extend_chat_session)
DROP FUNCTION IF EXISTS public.extend_chat_session(UUID, UUID);

CREATE OR REPLACE FUNCTION public.extend_chat_session(
    p_room_id UUID,
    p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER -- 지갑 및 거래 내역 테이블에 관리자 권한으로 안전하게 접근
AS $$
DECLARE
    v_extend_cost INTEGER;
    v_balance BIGINT;
    v_expires_at TIMESTAMP WITH TIME ZONE;
BEGIN
    -- 1) 포인트 정책 테이블(site_settings)에서 연장 비용 조회
    SELECT (value->>'chat_extend_cost')::INTEGER INTO v_extend_cost
    FROM public.site_settings
    WHERE key = 'point_policy';

    -- 설정값이 없으면 기본 비용인 300P 적용
    IF v_extend_cost IS NULL THEN
        v_extend_cost := 300;
    END IF;

    -- 2) 유저 지갑 잔액 조회
    SELECT balance INTO v_balance
    FROM public.wallets
    WHERE user_id = p_user_id;

    -- 잔액 부족 시 예외 반환
    IF v_balance IS NULL OR v_balance < v_extend_cost THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', '포인트가 부족합니다. (필요 포인트: ' || v_extend_cost || 'P / 보유 포인트: ' || COALESCE(v_balance, 0) || 'P)'
        );
    END IF;

    -- 3) 지갑에서 포인트 차감
    UPDATE public.wallets
    SET balance = balance - v_extend_cost,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    -- 4) 포인트 거래 이력 추가
    INSERT INTO public.point_transactions (user_id, amount, type, description, related_entity_id)
    VALUES (p_user_id, -v_extend_cost, 'USE', '공장통 톡 대화 기간 7일 연장 포인트 차감', p_room_id);

    -- 5) 대화방 expires_at 7일 연장
    -- 만약 기존 expires_at이 현재 시각보다 이전이라면 현재 시각 기준으로 7일을 더하고, 미래라면 기존 만료일 기준으로 7일을 더합니다.
    SELECT expires_at INTO v_expires_at FROM public.chat_rooms WHERE id = p_room_id;
    IF v_expires_at IS NULL OR v_expires_at < NOW() THEN
        v_expires_at := NOW() + INTERVAL '7 days';
    ELSE
        v_expires_at := v_expires_at + INTERVAL '7 days';
    END IF;

    UPDATE public.chat_rooms
    SET expires_at = v_expires_at
    WHERE id = p_room_id;

    -- 6) 최종 성공 반환
    RETURN jsonb_build_object(
        'success', true,
        'message', '대화 기간이 성공적으로 연장되었습니다.'
    );

EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object(
        'success', false,
        'error', SQLERRM
    );
END;
$$;


-- 2. 포인트 차감 파일 전송 RPC 함수 (send_chat_file_with_points)
DROP FUNCTION IF EXISTS public.send_chat_file_with_points(UUID, UUID, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.send_chat_file_with_points(
    p_room_id UUID,
    p_sender_id UUID,
    p_file_name TEXT,
    p_file_url TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER -- 지갑 및 거래 내역 테이블에 관리자 권한으로 안전하게 접근
AS $$
DECLARE
    v_file_cost INTEGER;
    v_balance BIGINT;
    v_msg_id UUID;
BEGIN
    -- 1) 포인트 정책 테이블(site_settings)에서 파일 전송 비용 조회
    SELECT (value->>'chat_file_cost')::INTEGER INTO v_file_cost
    FROM public.site_settings
    WHERE key = 'point_policy';

    -- 설정값이 없으면 기본 비용인 500P 적용
    IF v_file_cost IS NULL THEN
        v_file_cost := 500;
    END IF;

    -- 2) 유저 지갑 잔액 조회
    SELECT balance INTO v_balance
    FROM public.wallets
    WHERE user_id = p_sender_id;

    -- 잔액 부족 시 예외 반환
    IF v_balance IS NULL OR v_balance < v_file_cost THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', '포인트가 부족합니다. (필요 포인트: ' || v_file_cost || 'P / 보유 포인트: ' || COALESCE(v_balance, 0) || 'P)'
        );
    END IF;

    -- 3) 지갑에서 포인트 차감
    UPDATE public.wallets
    SET balance = balance - v_file_cost,
        updated_at = NOW()
    WHERE user_id = p_sender_id;

    -- 4) 포인트 거래 이력 추가
    INSERT INTO public.point_transactions (user_id, amount, type, description, related_entity_id)
    VALUES (p_sender_id, -v_file_cost, 'USE', '공장통 톡 첨부파일 전송 포인트 차감', p_room_id);

    -- 5) chat_messages 테이블에 파일 타입 메시지 삽입 (프론트엔드 조건에 맞춰 message_type을 소문자 'file'로 삽입)
    INSERT INTO public.chat_messages (room_id, sender_id, message, message_type, file_url, file_name, created_at)
    VALUES (p_room_id, p_sender_id, p_file_name, 'file', p_file_url, p_file_name, NOW())
    RETURNING id INTO v_msg_id;

    -- 6) 최종 성공 반환
    RETURN jsonb_build_object(
        'success', true,
        'message_id', v_msg_id
    );

EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object(
        'success', false,
        'error', SQLERRM
    );
END;
$$;
