const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = 'https://aritafpspygbtjbhvcqc.supabase.co';
const supabaseKey = 'sb_publishable_1fBqKRFSDWUvbZyJ8qNzyg_Fr2pIipV';
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
  const targetPropertyId = '85aa8e05-14b7-46b9-b670-28f9c4c7e3d6';
  const targetAgentId = '51f06e30-0516-4ba3-8a2b-7fee825100af'; // 정아나
  
  // 1. 임시 구매자(보내는 사람) 가입
  const buyerEmail = `buyer_${Date.now()}@example.com`;
  const buyerPassword = 'Password123!';
  
  console.log('1. Signing up a temporary buyer user:', buyerEmail);
  const { data: authBuyer, error: sbe } = await supabase.auth.signUp({
    email: buyerEmail,
    password: buyerPassword,
    options: { data: { name: '테스트구매자' } }
  });

  if (sbe) {
    console.error('Buyer sign up error:', sbe.message);
    return;
  }
  
  const buyer = authBuyer.user;
  console.log('Buyer user created. ID:', buyer.id);

  // 동기화 트리거 대기
  await new Promise(resolve => setTimeout(resolve, 2000));

  // 2. 구매자로 로그인하여 문의 작성
  console.log('\n2. Logging in as buyer to post inquiry:');
  const { error: lie } = await supabase.auth.signInWithPassword({
    email: buyerEmail,
    password: buyerPassword
  });
  if (lie) {
    console.error('Buyer login error:', lie.message);
    return;
  }

  console.log(`\n3. Inserting inquiry from buyer to property [${targetPropertyId}]`);
  const { data: inquiry, error: ie } = await supabase
    .from('property_inquiries')
    .insert({
      property_id: targetPropertyId,
      user_id: buyer.id,
      message: '보낸 문의함에서 등록자명이 제대로 로딩되는지 확인하기 위한 테스트 문의입니다.'
    })
    .select()
    .single();

  if (ie) {
    console.error('Inquiry insert error:', ie.message);
    return;
  }
  console.log('Inquiry created successfully. ID:', inquiry.id);

  // 4. 구매자 세션 상태에서 중첩 조인 쿼리 검증 (보낸 문의함에서 실행하는 쿼리)
  console.log('\n4. Fetching sent inquiries with nested joins:');
  const { data: result, error: fe } = await supabase
    .from('property_inquiries')
    .select(`
      *,
      properties (
        id,
        title,
        agent_id,
        users (
          name
        )
      )
    `)
    .eq('id', inquiry.id);

  if (fe) {
    console.error('Fetch error:', fe.message);
  } else {
    console.log('Fetch success!');
    console.log('Fetched data (with nested users structure):');
    console.log(JSON.stringify(result, null, 2));

    if (result && result.length > 0) {
      const item = result[0];
      const name = item.properties?.users?.name;
      const displayLabel = name 
        ? `매물 등록자 [${name}]의 답변` 
        : "매물 등록자의 답변";
      console.log(`\nVerified UI text rendering: [${displayLabel}]`);
    }
  }

  // 5. 청소 (테스트 데이터 삭제)
  console.log('\n5. Cleaning up test data:');
  if (inquiry) {
    await supabase.from('property_inquiries').delete().eq('id', inquiry.id);
  }
  await supabase.from('users').delete().eq('id', buyer.id);
  console.log('Cleanup finished.');
}

check();
