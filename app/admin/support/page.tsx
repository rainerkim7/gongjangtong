"use client";

import { useState, useEffect, useCallback } from "react";
import {
  CheckCircle2,
  MessageSquare,
  Clock,
  ShieldAlert,
  Loader2,
  X,
  Phone,
  Mail,
  User,
  Calendar,
} from "lucide-react";
import { format, parseISO } from "date-fns";

import { Button } from "@/components/ui/button";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// 서버 액션 및 타입 임포트
import {
  getAdminSupportItems,
  resolveAdminSupportItem,
  AdminSupportItem,
} from "@/actions/admin";

export default function AdminSupportPage() {
  const [items, setItems] = useState<AdminSupportItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 필터 및 페이징 상태
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // 요약 통계 상태
  const [stats, setStats] = useState({
    pendingReports: 0,
    pendingInquiries: 0,
    resolvedCount: 0,
  });

  // [한글 주석] 상세보기 모달 상태 - 클릭한 항목을 저장
  const [selectedItem, setSelectedItem] = useState<AdminSupportItem | null>(null);
  const [isResolving, setIsResolving] = useState(false);

  // 1. 고객 문의/신고 데이터 패칭 핵심 함수 (덮어쓰기/덧붙이기 지원)
  const fetchItems = useCallback(async (page = 1, append = false) => {
    if (append) {
      setIsFetchingNextPage(true);
    } else {
      setIsLoading(true);
    }
    setError(null);
    try {
      const res = await getAdminSupportItems({
        page,
        pageSize: 10,
        statusFilter,
      });

      if (res.success && res.data) {
        if (append) {
          setItems((prev) => [...prev, ...res.data!.items]);
        } else {
          setItems(res.data.items);
        }
        setTotalPages(res.data.totalPages);
        setTotalCount(res.data.totalCount);
        setCurrentPage(res.data.currentPage);
        setStats(res.data.stats);
      } else {
        setError(res.error || "데이터를 조회하지 못했습니다.");
      }
    } catch (err: any) {
      console.error("[fetchItems] Error:", err);
      setError("서버 통신 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
      setIsFetchingNextPage(false);
    }
  }, [statusFilter]);

  // 2. 필터 변경 시 1페이지부터 리로드
  useEffect(() => {
    fetchItems(1, false);
  }, [statusFilter]);

  // 3. 모바일용 무한 스크롤 (바닥 감지 앵커)
  useEffect(() => {
    const anchor = document.getElementById("infinite-scroll-support-anchor");
    if (!anchor) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (window.innerWidth >= 768) return;
        if (
          first.isIntersecting &&
          !isLoading &&
          !isFetchingNextPage &&
          currentPage < totalPages
        ) {
          fetchItems(currentPage + 1, true);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(anchor);
    return () => {
      observer.unobserve(anchor);
      observer.disconnect();
    };
  }, [currentPage, totalPages, isLoading, isFetchingNextPage, fetchItems]);

  // 4. 데스크톱 페이지네이션 번호 이동
  const handlePageChange = (pageNumber: number) => {
    if (pageNumber === currentPage) return;
    fetchItems(pageNumber, false);
  };

  // 5. 문의/신고 해결완료 처리 핸들러 (모달 내에서 호출)
  const handleResolve = async (id: string) => {
    const confirmChange = confirm("해당 문의/신고건을 '해결 완료' 처리하시겠습니까?");
    if (!confirmChange) return;

    setIsResolving(true);
    try {
      const res = await resolveAdminSupportItem(id);
      if (res.success) {
        // [한글 주석] 상세 모달 내의 선택된 항목 상태도 동기화하여 즉시 배지가 변경되도록 처리
        setSelectedItem((prev) =>
          prev ? { ...prev, status: "resolved", statusName: "처리완료" } : null
        );
        // [한글 주석] 목록 리스트도 갱신하여 배지/버튼 상태 동기화
        setItems((prev) =>
          prev.map((item) =>
            item.id === id
              ? { ...item, status: "resolved", statusName: "처리완료" }
              : item
          )
        );
        // [한글 주석] 통계 카드도 즉시 반영 (별도 리패치 없이 로컬 상태 업데이트)
        setStats((prev) => ({
          ...prev,
          pendingInquiries: Math.max(0, prev.pendingInquiries - 1),
          resolvedCount: prev.resolvedCount + 1,
        }));
      } else {
        alert("상태 변경 실패: " + res.error);
      }
    } catch (err) {
      alert("서버 처리 중 오류가 발생했습니다.");
    } finally {
      setIsResolving(false);
    }
  };

  // 날짜 변환 유틸
  const formatDate = (dateString: string) => {
    if (!dateString) return "-";
    try {
      return format(parseISO(dateString), "yyyy-MM-dd HH:mm");
    } catch (e) {
      return dateString.slice(0, 10);
    }
  };

  // 6. 데스크톱 페이지 번호 렌더러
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
              총 <span className="font-semibold">{totalCount}</span>건 중{" "}
              <span className="font-semibold">
                {Math.min(totalCount, (currentPage - 1) * 10 + 1)}
              </span>
              부터{" "}
              <span className="font-semibold">
                {Math.min(totalCount, currentPage * 10)}
              </span>
              까지 표시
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
                  className={`px-4 h-9 ${
                    page === currentPage
                      ? "bg-slate-900 text-white hover:bg-slate-800"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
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
      {/* 타이틀 헤더 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">고객센터 / 신고 관리</h1>
          <p className="text-sm text-slate-500 mt-1">
            사용자가 등록한 1:1 문의 및 허위매물 신고 내역을 처리합니다.
          </p>
        </div>

        {/* 필터 셀렉트박스 */}
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[140px] bg-white border-slate-200 shadow-sm">
            <SelectValue placeholder="모든 상태" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">모든 상태</SelectItem>
            <SelectItem value="pending">접수대기</SelectItem>
            <SelectItem value="resolved">처리완료</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* 상태 현황판 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-red-100 text-red-600 rounded-lg">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">대기 중인 신고</p>
            <p className="text-2xl font-bold text-slate-900">{stats.pendingReports}건</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-orange-100 text-orange-600 rounded-lg">
            <MessageSquare className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">대기 중인 문의</p>
            <p className="text-2xl font-bold text-slate-900">{stats.pendingInquiries}건</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-emerald-100 text-emerald-600 rounded-lg">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">해결된 내역</p>
            <p className="text-2xl font-bold text-slate-900">{stats.resolvedCount}건</p>
          </div>
        </div>
      </div>

      {/* ─── 데스크톱 뷰: 테이블 (hidden md:block) ─── */}
      <div className="hidden md:block bg-white rounded-t-xl border-t border-x border-slate-200 shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="font-semibold text-slate-700 w-[100px]">접수번호</TableHead>
              <TableHead className="font-semibold text-slate-700">제목</TableHead>
              <TableHead className="font-semibold text-slate-700 w-[140px]">작성자 정보</TableHead>
              <TableHead className="font-semibold text-slate-700 w-[130px]">등록일시</TableHead>
              <TableHead className="font-semibold text-slate-700 w-[100px]">상태</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-48 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
                    <span>목록을 불러오는 중...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : error ? (
              <TableRow>
                <TableCell colSpan={5} className="h-48 text-center text-red-500 font-medium">
                  {error}
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-48 text-center text-slate-500">
                  접수된 문의/신고 건이 없습니다.
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                // [한글 주석] 행 클릭 시 해당 항목을 selectedItem으로 설정하여 상세 모달을 오픈합니다.
                <TableRow
                  key={item.id}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                  onClick={() => setSelectedItem(item)}
                >
                  <TableCell>
                    <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded">
                      #{item.inquiryNumber}
                    </span>
                  </TableCell>
                  <TableCell>
                    {/* [한글 주석] 리스트에는 제목만 표시. 전체 내용은 클릭 후 상세 모달에서 확인 */}
                    <span className="font-semibold text-slate-900 truncate block max-w-[420px]">
                      {item.title}
                    </span>
                  </TableCell>
                  <TableCell className="text-slate-700 text-sm font-medium">
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-900">{item.reporter}</span>
                      <span className="text-xs text-slate-500 mt-0.5">{item.phone}</span>
                      {item.email && (
                        <span className="text-[10px] text-slate-400">{item.email}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-slate-500 text-xs">{formatDate(item.createdAt)}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        item.status === "pending"
                          ? "bg-orange-50 text-orange-600 border-orange-200"
                          : "bg-emerald-50 text-emerald-600 border-emerald-200"
                      }
                    >
                      {item.statusName}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {/* 데스크톱 페이징 패널 */}
      <div className="hidden md:block">{renderPagination()}</div>

      {/* ─── 모바일 뷰: 카드 레이아웃 + 무한 스크롤 (block md:hidden) ─── */}
      <div className="block md:hidden space-y-3">
        {isLoading && items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
            <span>목록을 불러오는 중...</span>
          </div>
        ) : error ? (
          <div className="text-center py-12 text-red-500 font-medium">{error}</div>
        ) : items.length === 0 ? (
          <div className="text-center py-12 text-slate-500 font-medium">
            접수된 문의/신고 건이 없습니다.
          </div>
        ) : (
          items.map((item) => (
            // [한글 주석] 모바일 카드도 클릭 시 상세 모달 오픈
            <div
              key={item.id}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2 cursor-pointer active:bg-slate-50 transition-colors"
              onClick={() => setSelectedItem(item)}
            >
              <div className="flex justify-between items-center">
                <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded">
                  #{item.inquiryNumber}
                </span>
                <Badge
                  variant="outline"
                  className={
                    item.status === "pending"
                      ? "bg-orange-50 text-orange-600 border-orange-200"
                      : "bg-emerald-50 text-emerald-600 border-emerald-200"
                  }
                >
                  {item.statusName}
                </Badge>
              </div>

              {/* [한글 주석] 모바일 카드에도 제목만 표시 */}
              <h4 className="font-bold text-slate-900 text-sm leading-snug truncate">
                {item.title}
              </h4>

              <div className="flex justify-between items-center text-xs text-slate-400 pt-1 border-t border-slate-100">
                <span>
                  <span className="font-semibold text-slate-600">{item.reporter}</span>{" "}
                  · {item.phone}
                </span>
                <span>{formatDate(item.createdAt).slice(0, 10)}</span>
              </div>
            </div>
          ))
        )}

        {/* 모바일 무한 스크롤 감지 앵커 */}
        <div
          id="infinite-scroll-support-anchor"
          className="h-8 w-full flex items-center justify-center"
        >
          {isFetchingNextPage && (
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>다음 항목 더 불러오는 중...</span>
            </div>
          )}
        </div>
      </div>

      {/* ─── 상세보기 슬라이드 모달 ─── */}
      {/* [한글 주석] selectedItem이 있을 때만 렌더링. 배경 오버레이 클릭 시 모달 닫힘 */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* 배경 딤처리 - 클릭 시 닫기 */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setSelectedItem(null)}
          />

          {/* 슬라이드 패널 */}
          <div className="relative w-full max-w-lg bg-white h-full shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
            {/* 모달 헤더 */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50 shrink-0">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-bold text-slate-500 bg-white border border-slate-200 px-2.5 py-1 rounded-md">
                  #{selectedItem.inquiryNumber}
                </span>
                <Badge
                  variant="outline"
                  className={
                    selectedItem.status === "pending"
                      ? "bg-orange-50 text-orange-600 border-orange-200"
                      : "bg-emerald-50 text-emerald-600 border-emerald-200"
                  }
                >
                  {selectedItem.statusName}
                </Badge>
              </div>
              <button
                onClick={() => setSelectedItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
                aria-label="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 모달 본문 (스크롤 가능) */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* 제목 */}
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  제목
                </p>
                <h2 className="text-base font-bold text-slate-900 leading-snug">
                  {selectedItem.title}
                </h2>
              </div>

              {/* 작성자 정보 */}
              <div className="bg-slate-50 rounded-xl p-4 space-y-2.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  작성자 정보
                </p>
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="font-semibold">{selectedItem.reporter}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{selectedItem.phone}</span>
                </div>
                {selectedItem.email && (
                  <div className="flex items-center gap-2 text-sm text-slate-700">
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{selectedItem.email}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{formatDate(selectedItem.createdAt)}</span>
                </div>
              </div>

              {/* 문의 전체 내용 */}
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  문의 내용
                </p>
                <div className="bg-white border border-slate-200 rounded-xl p-4 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words min-h-[120px]">
                  {selectedItem.content}
                </div>
              </div>
            </div>

            {/* 모달 하단 - 해결 완료 버튼 */}
            <div className="px-6 py-4 border-t border-slate-100 bg-white shrink-0">
              {selectedItem.status === "pending" ? (
                <Button
                  onClick={() => handleResolve(selectedItem.id)}
                  disabled={isResolving}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold h-11"
                >
                  {isResolving ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />처리 중...</>
                  ) : (
                    <><CheckCircle2 className="w-4 h-4 mr-2" />해결 완료 처리</>
                  )}
                </Button>
              ) : (
                <div className="flex items-center justify-center gap-2 text-emerald-600 font-semibold text-sm h-11">
                  <CheckCircle2 className="w-5 h-5" />
                  처리 완료된 문의입니다.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
