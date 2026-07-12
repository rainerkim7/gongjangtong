-- =========================================================================
-- 공장톡 1:1 대화방 스키마 재구성 마이그레이션 (v2)
-- properties.id가 UUID 타입임에 맞추어 chat_rooms.property_id 컬럼을 UUID로 설정합니다.
-- 중복 정책(Policy) 에러 발생을 예방하기 위해 DROP POLICY 구문을 사전에 실행합니다.
-- =========================================================================

-- 1. 기존 트리거 및 함수 제거
DROP TRIGGER IF EXISTS on_new_chat_message ON public.chat_messages;
DROP FUNCTION IF EXISTS public.handle_new_chat_message();

-- 2. 기존 RLS 정책 안전 제거 (중복 생성 오류 방지)
DROP POLICY IF EXISTS "Users can view their own chat rooms" ON public.chat_rooms;
DROP POLICY IF EXISTS "Users can create chat rooms" ON public.chat_rooms;
DROP POLICY IF EXISTS "Members can view messages in their rooms" ON public.chat_messages;
DROP POLICY IF EXISTS "Members can send messages to their rooms" ON public.chat_messages;

-- 3. 기존 테이블 삭제 (CASCADE를 통해 참조 제약조건까지 안전하게 제거)
DROP TABLE IF EXISTS public.chat_messages CASCADE;
DROP TABLE IF EXISTS public.chat_rooms CASCADE;

-- 4. 신규 채팅방 테이블 생성 (property_id를 UUID로 지정)
CREATE TABLE public.chat_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    buyer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    seller_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    last_message TEXT,
    last_message_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    expires_at TIMESTAMP WITH TIME ZONE, -- RPC 함수에서 기본 7일 기한 부여
    UNIQUE(property_id, buyer_id) -- 동일 매물에 대하여 구매자당 하나의 대화방만 허용
);

-- 5. 신규 채팅 메시지 테이블 생성
CREATE TABLE public.chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT false,
    message_type TEXT DEFAULT 'TEXT', -- TEXT, IMAGE 등 확장 대비
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 6. 빠른 조회를 위한 데이터베이스 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_chat_rooms_property_id ON public.chat_rooms(property_id);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_buyer_id ON public.chat_rooms(buyer_id);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_seller_id ON public.chat_rooms(seller_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room_id ON public.chat_messages(room_id);

-- 7. 테이블 RLS (Row Level Security) 설정 활성화
ALTER TABLE public.chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- 8. RLS 정책 재설정
-- 대화방 정책: 본인이 구매자이거나 판매자인 대화방만 조회 가능
CREATE POLICY "Users can view their own chat rooms" 
ON public.chat_rooms FOR SELECT 
USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

-- 대화방 생성 정책: 구매자 본인의 ID로만 대화방 개설 가능
CREATE POLICY "Users can create chat rooms" 
ON public.chat_rooms FOR INSERT 
WITH CHECK (auth.uid() = buyer_id);

-- 메시지 조회 정책: 자신이 속해 있는 대화방의 메시지만 조회 가능
CREATE POLICY "Members can view messages in their rooms" 
ON public.chat_messages FOR SELECT 
USING (
    EXISTS (
        SELECT 1 FROM public.chat_rooms 
        WHERE id = chat_messages.room_id 
        AND (buyer_id = auth.uid() OR seller_id = auth.uid())
    )
);

-- 메시지 전송 정책: 자신이 속해 있는 대화방에 본인 이름으로만 메시지 전송 가능
CREATE POLICY "Members can send messages to their rooms" 
ON public.chat_messages FOR INSERT 
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.chat_rooms 
        WHERE id = chat_messages.room_id 
        AND (buyer_id = auth.uid() OR seller_id = auth.uid())
    )
    AND auth.uid() = sender_id
);

-- 9. 대화방 마지막 메시지 실시간 업데이트 트리거 구성
CREATE OR REPLACE FUNCTION public.handle_new_chat_message()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.chat_rooms
    SET last_message = NEW.message,
        last_message_at = NEW.created_at
    WHERE id = NEW.room_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_new_chat_message
    AFTER INSERT ON public.chat_messages
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_chat_message();
