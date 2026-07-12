"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { REGION_EN_TO_KO } from "@/lib/constants";

// 카카오 맵 컴포넌트 프로퍼티 인터페이스 정의
interface KakaoMapProps {
  address: string;    // 매물 상세 주소
  region?: string;    // 주소 검색 실패 시 fallback용 상위 지역명 (예: 경기 안성)
  district?: string;  // 주소 검색 실패 시 fallback용 하위 구/동명 (선택)
}

/**
 * 카카오 지도 API를 활용하여 전달받은 주소의 위치를 마커로 표시하는 컴포넌트입니다.
 * NEXT_PUBLIC_KAKAO_JS_KEY 환경변수 설정이 필요합니다.
 */
export default function KakaoMap({ address, region, district }: KakaoMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [isSdkLoaded, setIsSdkLoaded] = useState(() => {
    // [한글 주석] 이미 window 객체에 카카오 맵 SDK가 로드되어 있는 상태라면 
    // 컴포넌트 재마운트 시 즉시 true로 초기화하여 재로딩 차단을 방지합니다.
    if (typeof window !== "undefined") {
      return !!((window as any).kakao && (window as any).kakao.maps);
    }
    return false;
  });
  
  // 카카오 맵 JS KEY (환경변수에서 로드)
  const KAKAO_JS_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
  // 카카오 맵 SDK URL (Services 라이브러리를 포함하여 비동기 로드)
  const KAKAO_SDK_URL = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_JS_KEY}&libraries=services&autoload=false`;

  useEffect(() => {
    // 주소가 없거나, SDK가 아직 로드되지 않았거나, 마운트될 DOM 엘리먼트가 없으면 중단
    if (!address || !isSdkLoaded || !mapRef.current) return;

    const initializeMap = () => {
      // 카카오 맵 SDK 내부 모듈 로드 완료 후 실행
      (window as any).kakao.maps.load(() => {
        const container = mapRef.current;
        const options = {
          // 초기 위치는 임시로 서울시청 지정 (좌표 변환 성공 시 해당 매물 위치로 자동 이동함)
          center: new (window as any).kakao.maps.LatLng(37.5665, 126.9780),
          level: 3, // 지도 확대 레벨 (기본 3)
        };

        // 지도 객체 생성
        const map = new (window as any).kakao.maps.Map(container, options);
        // 주소-좌표 변환 객체 생성
        const geocoder = new (window as any).kakao.maps.services.Geocoder();

        // [한글 주석] 행정관청 주소 추출 헬퍼 함수
        const getAdministrativeOfficeQuery = (addr: string): string => {
          const tokens = addr.trim().split(/\s+/);
          if (tokens.length === 0) return addr;

          for (let i = tokens.length - 1; i >= 0; i--) {
            const token = tokens[i];
            
            if (
              token.endsWith("동") || 
              token.endsWith("읍") || 
              token.endsWith("면") || 
              token.endsWith("리") || 
              token.endsWith("가")
            ) {
              const base = tokens.slice(0, i + 1).join(" ");
              return `${base} 주민센터`;
            }
            
            if (
              (token.endsWith("구") || token.endsWith("군") || token.endsWith("시")) &&
              !token.endsWith("특별시") && 
              !token.endsWith("광역시") && 
              !token.endsWith("도")
            ) {
              const base = tokens.slice(0, i + 1).join(" ");
              if (base.endsWith("청")) {
                return base;
              }
              return `${base}청`;
            }
          }
          return addr;
        };

        // [한글 주석] 개략적인 주소인지 판단하는 헬퍼 함수 (시/군/구 또는 동/읍/면 등으로 끝나는 경우)
        const isCoarseAddress = (addr: string): boolean => {
          const cleanAddr = addr.trim();
          const tokens = cleanAddr.split(/\s+/);
          if (tokens.length === 0) return false;
          const lastToken = tokens[tokens.length - 1];
          
          if (
            (lastToken.endsWith("구") || lastToken.endsWith("군") || lastToken.endsWith("시")) &&
            !lastToken.endsWith("특별시") && 
            !lastToken.endsWith("광역시") && 
            !lastToken.endsWith("도")
          ) {
            return true;
          }
          
          if (
            lastToken.endsWith("동") || 
            lastToken.endsWith("읍") || 
            lastToken.endsWith("면") || 
            lastToken.endsWith("리") || 
            lastToken.endsWith("가")
          ) {
            return true;
          }
          
          return false;
        };

        // 지도에 마커와 정보창(InfoWindow)을 표시하는 내부 공통 함수
        const displayMarker = (coords: any, label: string) => {
          const marker = new (window as any).kakao.maps.Marker({
            map: map,
            position: coords,
          });

          const infowindow = new (window as any).kakao.maps.InfoWindow({
            content: `<div style="width:180px;text-align:center;padding:6px 0;font-size:12px;color:#333;font-weight:bold;">${label}</div>`,
          });
          infowindow.open(map, marker);
          
          // 지도의 중심을 마커 위치로 이동
          map.setCenter(coords);
        };

        // [한글 주석] 카카오 장소 검색 API를 이용한 키워드 검색 헬퍼 함수
        const searchOfficeByKeyword = (keyword: string, successCallback: (coords: any, lastWord: string) => void, failCallback: () => void) => {
          const ps = new (window as any).kakao.maps.services.Places();
          const lastWord = keyword.split(/\s+/).slice(-1)[0] || "행정관청";
          
          ps.keywordSearch(keyword, (data: any, status: any) => {
            if (status === (window as any).kakao.maps.services.Status.OK && data && data.length > 0) {
              const coords = new (window as any).kakao.maps.LatLng(data[0].y, data[0].x);
              successCallback(coords, lastWord);
            } else {
              console.warn(`키워드 장소 검색 실패: ${keyword}. 상태코드: ${status}`);
              failCallback();
            }
          });
        };

        // [한글 주석] 행정관청 주소로 검색 및 표시 처리 함수
        const searchAdministrativeOffice = (searchAddr: string) => {
          const adminQuery = getAdministrativeOfficeQuery(searchAddr);
          
          searchOfficeByKeyword(
            adminQuery,
            (coords, lastWord) => {
              displayMarker(coords, `${lastWord} (상세주소 미확인)`);
              map.setLevel(4);
            },
            () => {
              console.warn(`행정관청 장소 검색 실패: ${adminQuery}. 기존 Fallback 주소로 검색을 시도합니다.`);
              fallbackToRegionDistrict();
            }
          );
        };

        // [한글 주석] 기존의 region + district 조합을 통한 최종 Fallback 처리 함수
        const fallbackToRegionDistrict = () => {
          const koreanRegion = region ? (REGION_EN_TO_KO[region] || region) : "";
          const fallbackAddress = `${koreanRegion} ${district || ""}`.trim();
          if (fallbackAddress) {
            const fallbackAdminQuery = getAdministrativeOfficeQuery(fallbackAddress);
            
            searchOfficeByKeyword(
              fallbackAdminQuery,
              (coords, lastWord) => {
                displayMarker(coords, `${lastWord} (상세주소 미확인)`);
                map.setLevel(5);
              },
              () => {
                // 키워드 검색마저 실패 시 최후 수단으로 geocoder를 통한 단순 행정구역 좌표 표시
                geocoder.addressSearch(fallbackAddress, (fbResult: any, fbStatus: any) => {
                  if (fbStatus === (window as any).kakao.maps.services.Status.OK) {
                    const fbCoords = new (window as any).kakao.maps.LatLng(fbResult[0].y, fbResult[0].x);
                    displayMarker(fbCoords, "지역 중심(상세주소 미확인)");
                    map.setLevel(5);
                  } else {
                    console.error(`모든 Fallback 주소 검색이 실패했습니다: ${fallbackAddress}`);
                  }
                });
              }
            );
          }
        };

        // [한글 주석] 메인 검색 분기 처리
        if (isCoarseAddress(address)) {
          // 1. 주소 자체가 개략적인 수준일 경우 바로 행정관청 위치 검색
          searchAdministrativeOffice(address);
        } else {
          // 2. 상세 주소가 있는 경우 1차 상세 주소 검색 시도
          geocoder.addressSearch(address, (result: any, status: any) => {
            if (status === (window as any).kakao.maps.services.Status.OK) {
              const coords = new (window as any).kakao.maps.LatLng(result[0].y, result[0].x);
              displayMarker(coords, "매물 위치");
            } else {
              // 상세 주소 검색에 실패한 경우 행정관청 위치 검색 시도
              console.warn(`상세 주소 검색 실패 (status=${status}): ${address}. 행정관청 위치를 검색합니다.`);
              searchAdministrativeOffice(address);
            }
          });
        }
      });
    };

    // window 객체에 카카오 맵 SDK가 정상 바인딩되어 있다면 바로 맵 초기화 진행
    if (window && (window as any).kakao && (window as any).kakao.maps) {
      initializeMap();
    }
  }, [address, region, district, isSdkLoaded]);

  // 카카오 맵 API Key가 존재하지 않을 때 대체 가이드 UI 표시
  if (!KAKAO_JS_KEY) {
    return (
      <div className="w-full h-full min-h-[350px] flex items-center justify-center bg-secondary/30 rounded-xl border border-dashed border-border text-muted-foreground text-sm flex-col p-4 text-center">
        <p className="font-bold mb-1">카카오 맵 API 키가 설정되지 않았습니다.</p>
        <p className="text-xs">.env.local 파일에 NEXT_PUBLIC_KAKAO_JS_KEY를 추가해 주세요.</p>
      </div>
    );
  }

  return (
    <>
      {/* Script 컴포넌트를 사용하여 Kakao 지도 API 로드 */}
      {/* [한글 주석] onLoad와 더불어 onReady 훅을 추가하여 이미 로드된 스크립트 재사용 시에도 상태를 갱신하게 합니다. */}
      <Script
        src={KAKAO_SDK_URL}
        strategy="lazyOnload"
        onLoad={() => setIsSdkLoaded(true)}
        onReady={() => setIsSdkLoaded(true)}
      />
      {/* 지도가 그려질 DOM 영역 */}
      <div 
        ref={mapRef} 
        className="w-full h-full min-h-[350px] rounded-xl overflow-hidden border border-border/80 shadow-inner animate-in fade-in duration-500"
      />
    </>
  );
}
