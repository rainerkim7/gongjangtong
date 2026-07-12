"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Search, 
  MoreHorizontal,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Building2,
  Loader2
} from "lucide-react";
import { format, parseISO } from "date-fns";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// 서버 액션 및 인터페이스 임포트
import { 
  getAdminProperties, 
  updateAdminPropertyStatus, 
  extendAdminPropertyExpiration, 
  AdminPropertyItem 
} from "@/actions/admin";

// 매물 상태 매핑 정보 (한국어 배지 매핑)
const STATUS_MAP: Record<string, { label: string; color: string }> = {
  active: { label: "게시 중", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  expired: { label: "기간 만료", color: "bg-red-100 text-red-700 border-red-200" },
  sold: { label: "거래 완료", color: "bg-blue-50 text-blue-700 border-blue-250/60" },
  withdrawn: { label: "탈퇴 회원", color: "bg-slate-100 text-slate-700 border-slate-200" },
};

// 매물 유형 매핑 정보 (DB 실제 데이터 타입과 호환)
const TYPE_MAP: Record<string, string> = {
  factory_warehouse: "공장/창고",
  knowledge_industry_center: "지식산업센터",
  factory_site: "공장부지",
  land: "토지",
  building: "창고/건물",
  factory: "공장",
  site: "부지",
  apt_factory: "아파트형 공장",
};

export default function AdminPropertiesPage() {
  const [properties, setProperties] = useState<AdminPropertyItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  
  // 페이징 상태 관리
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // 기간 연장 다이얼로그 관리 상태
  const [selectedProperty, setSelectedProperty] = useState<AdminPropertyItem | null>(null);
  const [isExtendModalOpen, setIsExtendModalOpen] = useState(false);
  const [extendMonths, setExtendMonths] = useState("1");

  // 1. 매물 데이터 가져오기 핵심 로직 (덮어쓰기/덧붙이기 지원)
  const fetchProperties = async (page = 1, append = false) => {
    if (append) {
      setIsFetchingNextPage(true);
    } else {
      setIsLoading(true);
    }
    setError(null);
    try {
      // [한글 주석] 서버 액션을 통해 페이징 범위에 해당되는 데이터를 DB 쿼리로 긁어옵니다.
      const res = await getAdminProperties({
        searchQuery,
        statusFilter,
        page,
        pageSize: 10
      });
      if (res.success && res.data) {
        if (append) {
          setProperties(prev => [...prev, ...res.data!.properties]);
        } else {
          setProperties(res.data.properties);
        }
        setTotalPages(res.data.totalPages);
        setTotalCount(res.data.totalCount);
        setCurrentPage(res.data.currentPage);
      } else {
        setError(res.error || "데이터를 조회하지 못했습니다.");
      }
    } catch (err: any) {
      console.error("[fetchProperties] Error:", err);
      setError("서버 통신 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
      setIsFetchingNextPage(false);
    }
  };

  // 2. 검색어 입력 및 필터 변경 시 디바운스를 주어 1페이지부터 리프레시 로드
  useEffect(() => {
    const handler = setTimeout(() => {
      fetchProperties(1, false);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery, statusFilter]);

  // 3. 모바일용 무한 스크롤 (바닥 감지 및 앵커를 활용하여 다음 페이지 자동 덧붙임 로딩)
  useEffect(() => {
    const anchor = document.getElementById("infinite-scroll-anchor");
    if (!anchor) return;

    const observer = new IntersectionObserver((entries) => {
      const first = entries[0];
      // 데스크톱 화면 넓이(768px 이상)일 때는 무한 스크롤 동작 차단 (데스크톱은 번호형 페이징 적용)
      if (window.innerWidth >= 768) return;

      if (first.isIntersecting && !isLoading && !isFetchingNextPage && currentPage < totalPages) {
        const nextPage = currentPage + 1;
        fetchProperties(nextPage, true);
      }
    }, {
      threshold: 0.1
    });

    observer.observe(anchor);
    return () => {
      observer.unobserve(anchor);
      observer.disconnect();
    };
  }, [currentPage, totalPages, isLoading, isFetchingNextPage]);

  // 4. 데스크톱 페이지 클릭 전환
  const handlePageChange = (pageNumber: number) => {
    if (pageNumber === currentPage) return;
    fetchProperties(pageNumber, false);
  };

  // 5. 매물 상태 수동 변경 처리 (거래 완료 처리 등)
  const handleStatusChange = async (id: string, newStatus: "sold" | "active") => {
    const koreanStatus = STATUS_MAP[newStatus]?.label || newStatus;
    const confirmChange = confirm(`매물 상태를 '${koreanStatus}'(으)로 변경하시겠습니까?`);
    if (!confirmChange) return;

    try {
      const res = await updateAdminPropertyStatus(id, newStatus);
      if (res.success) {
        alert("성공적으로 상태가 변경되었습니다.");
        fetchProperties(currentPage, false); // 현재 보고있던 페이지 유지하며 갱신
      } else {
        alert("상태 변경 실패: " + res.error);
      }
    } catch (err) {
      alert("서버 오류가 발생했습니다.");
    }
  };

  // 6. 기간 연장 모달 오픈 핸들러
  const handleOpenExtendModal = (prop: AdminPropertyItem) => {
    setSelectedProperty(prop);
    setExtendMonths("1");
    setIsExtendModalOpen(true);
  };

  // 7. 기간 연장 처리 실행 핸들러
  const handleExtendSubmit = async () => {
    if (!selectedProperty) return;
    try {
      const res = await extendAdminPropertyExpiration(selectedProperty.id, parseInt(extendMonths));
      if (res.success) {
        alert(`[${selectedProperty.title}]\n매물의 게시 기한이 정상적으로 연장되었습니다.`);
        setIsExtendModalOpen(false);
        fetchProperties(currentPage, false); // 현재 머물고 있던 페이지 유지 갱신
      } else {
        alert("기간 연장 실패: " + res.error);
      }
    } catch (err) {
      alert("서버 오류가 발생했습니다.");
    }
  };

  // 날짜 포맷팅 유틸
  const formatDate = (dateString: string) => {
    if (!dateString) return "-";
    try {
      return format(parseISO(dateString), "yyyy-MM-dd");
    } catch (e) {
      return dateString.slice(0, 10);
    }
  };

  // 8. 데스크톱 번호 페이지네이션 컴포넌트 렌더러
  const renderPagination = () => {
    if (totalPages <= 1) return null;
    
    const pageNumbers = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - 2);
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      pageNumbers.push(i);
    }
    
    return (
      <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3 sm:px-6 rounded-b-xl shadow-sm border-x border-b">
        <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-slate-700">
              총 <span className="font-semibold">{totalCount}</span>개 중{" "}
              <span className="font-semibold">{Math.min(totalCount, (currentPage - 1) * 10 + 1)}</span>부터{" "}
              <span className="font-semibold">{Math.min(totalCount, currentPage * 10)}</span>까지 표시
            </p>
          </div>
          <div>
            <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
              <Button
                variant="outline"
                className="rounded-l-md border-slate-200 px-2 h-9 text-slate-700 hover:bg-slate-50"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
              >
                이전
              </Button>
              {pageNumbers.map((page) => (
                <Button
                  key={page}
                  variant={page === currentPage ? "default" : "outline"}
                  className={`px-4 h-9 ${page === currentPage ? "bg-slate-900 text-white hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}
                  onClick={() => handlePageChange(page)}
                >
                  {page}
                </Button>
              ))}
              <Button
                variant="outline"
                className="rounded-r-md border-slate-200 px-2 h-9 text-slate-700 hover:bg-slate-50"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
              >
                다음
              </Button>
            </nav>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 페이지 타이틀 */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">매물 관리</h1>
        <p className="text-sm text-slate-500 mt-1">등록된 매물의 상태(게시 중/만료/거래 완료)와 게시 기간을 관리합니다.</p>
      </div>

      {/* 필터 및 검색 툴바 */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="매물명 또는 등록자 검색"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-slate-50 border-slate-200"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px] bg-slate-50 border-slate-200">
              <SelectValue placeholder="모든 상태" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">모든 상태</SelectItem>
              <SelectItem value="active">게시 중</SelectItem>
              <SelectItem value="expired">기간 만료</SelectItem>
              <SelectItem value="sold">거래 완료</SelectItem>
              <SelectItem value="withdrawn">탈퇴 회원</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 매물 관리 리스트 (반응형 구성) */}
      
      {/* 1) 데스크톱 뷰: 테이블 형식 + 하단 숫자형 페이지네이션 (hidden md:block) */}
      <div className="hidden md:block bg-white rounded-t-xl border-t border-x border-slate-200 shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="font-semibold text-slate-700 w-[80px]">상태</TableHead>
              <TableHead className="font-semibold text-slate-700 w-[120px]">매물 번호</TableHead>
              <TableHead className="font-semibold text-slate-700">매물 정보</TableHead>
              <TableHead className="font-semibold text-slate-700">구분/유형</TableHead>
              <TableHead className="font-semibold text-slate-700">등록자</TableHead>
              <TableHead className="font-semibold text-slate-700">게시 기한 (만료일)</TableHead>
              <TableHead className="text-right font-semibold text-slate-700">작업</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && properties.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-48 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
                    <span>매물 목록을 불러오는 중...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : error ? (
              <TableRow>
                <TableCell colSpan={6} className="h-48 text-center text-red-500 font-medium">
                  {error}
                </TableCell>
              </TableRow>
            ) : properties.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-48 text-center text-slate-500">
                  검색 결과가 없습니다.
                </TableCell>
              </TableRow>
            ) : (
              properties.map((prop) => {
                const statusInfo = STATUS_MAP[prop.status] || { label: prop.status, color: "bg-slate-100 text-slate-700" };
                
                return (
                  <TableRow key={prop.id} className="hover:bg-slate-50/50 transition-colors">
                    <TableCell>
                      <Badge variant="outline" className={`whitespace-nowrap ${statusInfo.color}`}>
                        {statusInfo.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm font-medium text-slate-650 font-mono">
                        {prop.propertyNumber || "-"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-start gap-3 max-w-[300px]">
                        <div className="w-10 h-10 rounded-md bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                          <Building2 className="w-5 h-5 text-slate-400" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          {/* 매물 제목 클릭 시 해당 매물의 상세 페이지(/listings/[id])를 새 탭으로 엽니다. */}
                          {/* 버블링 방지를 위해 e.stopPropagation() 추가 및 Next.js Link 컴포넌트 적용 */}
                          <Link
                            href={`/listings/${prop.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="font-semibold text-slate-900 hover:text-blue-600 hover:underline cursor-pointer truncate"
                            title={prop.title}
                          >
                            {prop.title}
                          </Link>
                          <span className="text-xs text-slate-500">{prop.region} {prop.district}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-slate-700">{prop.transactionType}</span>
                        <span className="text-xs text-slate-500">{TYPE_MAP[prop.propertyType] || prop.propertyType}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-slate-700 font-medium">{prop.contactName}</span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className={`text-sm font-medium ${prop.status === 'expired' ? 'text-red-500' : 'text-slate-700'}`}>
                          {formatDate(prop.expiresAt)}
                        </span>
                        <span className="text-[10px] text-slate-400">등록일: {formatDate(prop.createdAt)}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">메뉴 열기</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuLabel>작업 관리</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          
                          {prop.status === 'active' && (
                            <DropdownMenuItem onClick={() => handleStatusChange(prop.id, 'sold')} className="cursor-pointer">
                              거래 완료 처리
                            </DropdownMenuItem>
                          )}

                          {prop.status === 'sold' && (
                            <DropdownMenuItem onClick={() => handleStatusChange(prop.id, 'active')} className="cursor-pointer text-blue-600 font-medium">
                              게시 중으로 복원
                            </DropdownMenuItem>
                          )}
                          
                          <DropdownMenuItem onClick={() => handleOpenExtendModal(prop)} className="cursor-pointer">
                            <CalendarDays className="mr-2 h-4 w-4 text-blue-500" /> 
                            {prop.status === 'expired' ? '기간 연장(끌올)' : '만료일 연장'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      {/* 데스크톱 페이징 패널 */}
      <div className="hidden md:block">
        {renderPagination()}
      </div>

      {/* 2) 모바일 뷰: 카드 레이아웃 + 무한 스크롤 자동 로딩 (block md:hidden) */}
      <div className="block md:hidden space-y-4">
        {isLoading && properties.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
            <span>매물 목록을 불러오는 중...</span>
          </div>
        ) : error ? (
          <div className="text-center py-12 text-red-500 font-medium">{error}</div>
        ) : properties.length === 0 ? (
          <div className="text-center py-12 text-slate-500">검색 결과가 없습니다.</div>
        ) : (
          properties.map((prop) => {
            const statusInfo = STATUS_MAP[prop.status] || { label: prop.status, color: "bg-slate-100 text-slate-700" };
            return (
              <div key={prop.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={`${statusInfo.color}`}>
                      {statusInfo.label}
                    </Badge>
                    {prop.propertyNumber && (
                      <span className="text-xs text-slate-500 font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                        No. {prop.propertyNumber}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">
                    등록: {formatDate(prop.createdAt)}
                  </span>
                </div>
                
                <div className="space-y-1">
                  {/* 모바일 뷰에서도 제목 클릭 시 해당 매물 상세 페이지를 새 탭으로 엽니다. */}
                  {/* 버블링 방지를 위해 e.stopPropagation() 추가 및 Next.js Link 컴포넌트 적용 */}
                  <Link
                    href={`/listings/${prop.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="font-bold text-slate-900 text-base leading-snug hover:text-blue-600 hover:underline cursor-pointer block"
                  >
                    {prop.title}
                  </Link>
                  <p className="text-xs text-slate-500">{prop.region} {prop.district}</p>
                </div>
                
                <div className="flex justify-between items-center text-sm border-t border-slate-100 pt-3">
                  <div>
                    <span className="font-semibold text-slate-800 mr-2">{prop.transactionType}</span>
                    <span className="text-slate-500">{TYPE_MAP[prop.propertyType] || prop.propertyType}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    등록자: <span className="font-medium text-slate-700">{prop.contactName}</span>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-slate-100/50">
                  <span className="text-xs text-slate-500">
                    기한: {formatDate(prop.expiresAt)}
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-8 px-2 border-slate-200 text-slate-700">
                        작업 관리
                        <MoreHorizontal className="h-4 w-4 ml-1.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40">
                      <DropdownMenuLabel>작업 관리</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {prop.status === 'active' && (
                        <DropdownMenuItem onClick={() => handleStatusChange(prop.id, 'sold')} className="cursor-pointer">
                          거래 완료 처리
                        </DropdownMenuItem>
                      )}
                      {prop.status === 'sold' && (
                        <DropdownMenuItem onClick={() => handleStatusChange(prop.id, 'active')} className="cursor-pointer text-blue-600 font-medium">
                          게시 중으로 복원
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => handleOpenExtendModal(prop)} className="cursor-pointer">
                        <CalendarDays className="mr-2 h-4 w-4 text-blue-500" /> 
                        {prop.status === 'expired' ? '기간 연장(끌올)' : '만료일 연장'}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            );
          })
        )}
        
        {/* 모바일 무한 스크롤 감지 및 로딩 앵커 */}
        <div id="infinite-scroll-anchor" className="h-8 w-full flex items-center justify-center">
          {isFetchingNextPage && (
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>다음 매물 더 불러오는 중...</span>
            </div>
          )}
        </div>
      </div>

      {/* 기간 연장 모달 다이얼로그 */}
      <Dialog open={isExtendModalOpen} onOpenChange={setIsExtendModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>게시 기간 연장</DialogTitle>
            <DialogDescription>
              선택한 매물의 게시 만료일을 연장합니다. <br/>
              <span className="text-orange-600 font-medium mt-1 inline-block">{selectedProperty?.title}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="flex flex-col gap-4">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex justify-between items-center text-sm">
                <span className="text-slate-500">현재 만료일</span>
                <span className={selectedProperty?.status === 'expired' ? "text-red-500 font-bold" : "text-slate-900 font-bold"}>
                  {selectedProperty ? formatDate(selectedProperty.expiresAt) : "-"}
                </span>
              </div>
              
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-slate-700">연장할 기간 선택</label>
                <Select value={extendMonths} onValueChange={setExtendMonths}>
                  <SelectTrigger>
                    <SelectValue placeholder="연장 기간 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1개월 연장</SelectItem>
                    <SelectItem value="3">3개월 연장</SelectItem>
                    <SelectItem value="6">6개월 연장</SelectItem>
                    <SelectItem value="12">1년 연장</SelectItem>
                  </SelectContent>
                </Select>
                {selectedProperty?.status === 'expired' && (
                  <p className="text-xs text-blue-500 mt-1">
                    * 기간이 연장되면 매물 상태가 자동으로 '게시 중(Active)'으로 변경됩니다.
                  </p>
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsExtendModalOpen(false)}>취소</Button>
            <Button onClick={handleExtendSubmit} className="bg-slate-900 hover:bg-slate-800 text-white">기간 연장 실행</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
