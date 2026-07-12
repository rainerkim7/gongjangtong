-- [한글 주석] properties 테이블에 매물 등록자(중개사) 전용 메모(매도자 요구사항 및 상담 이력) 컬럼 추가
ALTER TABLE properties ADD COLUMN IF NOT EXISTS agent_memo TEXT;
