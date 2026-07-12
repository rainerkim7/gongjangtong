"use client";

import { useState, useEffect } from "react";
import { 
  Search, 
  Settings2,
  ShieldCheck,
  User,
  Shield,
  Loader2
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { createClient } from "@/lib/supabase/client";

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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

// 서버 액션 임포트
import { 
  getAdminUsers, 
  updateAdminUserSettings, 
  AdminUserItem,
  getAdminWithdrawnUsers,
  AdminWithdrawnUserItem
} from "@/actions/admin";

// 회원 권한 역할 한글 이름 매핑
const ROLE_MAP: Record<string, { label: string; color: string; icon: any }> = {
  ADMIN: { label: "관리자", color: "bg-red-50 text-red-700 border-red-200", icon: Shield },
  REALTOR: { label: "공인중개사", color: "bg-blue-50 text-blue-700 border-blue-200", icon: ShieldCheck },
  SELLER: { label: "임대/임차인", color: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: User },
  BUYER: { label: "일반 회원", color: "bg-slate-50 text-slate-700 border-slate-200", icon: User },
  user: { label: "일반 회원", color: "bg-slate-50 text-slate-700 border-slate-200", icon: User },
};

export default function AdminUsersPage() {
  const supabase = createClient();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 탭 상태 ("active" = 가입 회원, "withdrawn" = 탈퇴 회원)
  const [activeTab, setActiveTab] = useState<"active" | "withdrawn">("active");

  // 탈퇴 회원 정보 관련 상태
  const [withdrawnUsers, setWithdrawnUsers] = useState<AdminWithdrawnUserItem[]>([]);
  const [isWithdrawnLoading, setIsWithdrawnLoading] = useState(false);
  const [withdrawnCurrentPage, setWithdrawnCurrentPage] = useState(1);
  const [withdrawnTotalPages, setWithdrawnTotalPages] = useState(1);
  const [withdrawnTotalCount, setWithdrawnTotalCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  
  // 기본 설정 한도 및 기간 정보 상태
  const [defaultLimit, setDefaultLimit] = useState(10);
  const [defaultDuration, setDefaultDuration] = useState(1);
  
  // 페이징 상태
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // 유저 권한 관리 모달 상태
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // 모달 입력 데이터 폼 상태
  const [editLimit, setEditLimit] = useState("");
  const [editDuration, setEditDuration] = useState("");
  const [editRole, setEditRole] = useState("");

  // 1. 회원 목록 조회 로직
  const fetchUsers = async (page = 1, append = false) => {
    if (append) {
      setIsFetchingNextPage(true);
    } else {
      setIsLoading(true);
    }
    setError(null);
    try {
      // [한글 주석] getAdminUsers 서버 액션을 통해 DB에서 필터링 및 페이징 범위에 적합한 유저 목록을 받아옵니다.
      const res = await getAdminUsers({
        searchQuery,
        roleFilter,
        page,
        pageSize: 10
      });
      if (res.success && res.data) {
        if (append) {
          setUsers(prev => [...prev, ...res.data!.users]);
        } else {
          setUsers(res.data.users);
        }
        setTotalPages(res.data.totalPages);
        setTotalCount(res.data.totalCount);
        setCurrentPage(res.data.currentPage);
      } else {
        setError(res.error || "데이터를 조회하지 못했습니다.");
      }
    } catch (err: any) {
      console.error("[fetchUsers] Error:", err);
      setError("서버 통신 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
      setIsFetchingNextPage(false);
    }
  };

  // 1-2. 탈퇴 회원 목록 조회 로직
  const fetchWithdrawnUsers = async (page = 1) => {
    setIsWithdrawnLoading(true);
    setError(null);
    try {
      // [한글 주석] getAdminWithdrawnUsers 서버 액션을 통해 탈퇴 처리되어 withdrawn_users 테이블에 이관된 회원 정보를 받아옵니다.
      const res = await getAdminWithdrawnUsers({
        searchQuery,
        page,
        pageSize: 10
      });
      if (res.success && res.data) {
        setWithdrawnUsers(res.data.users);
        setWithdrawnTotalPages(res.data.totalPages);
        setWithdrawnTotalCount(res.data.totalCount);
        setWithdrawnCurrentPage(res.data.currentPage);
      } else {
        setError(res.error || "탈퇴 회원 데이터를 조회하지 못했습니다.");
      }
    } catch (err: any) {
      console.error("[fetchWithdrawnUsers] Error:", err);
      setError("서버 통신 중 오류가 발생했습니다.");
    } finally {
      setIsWithdrawnLoading(false);
    }
  };

  // 2. 최초 페이지 진입 시 가입 회원 및 탈퇴 회원 양쪽 총 개수 초기화 조회
  useEffect(() => {
    getAdminUsers({ page: 1, pageSize: 1 }).then(res => {
      if (res.success && res.data) setTotalCount(res.data.totalCount);
    });
    getAdminWithdrawnUsers({ page: 1, pageSize: 1 }).then(res => {
      if (res.success && res.data) setWithdrawnTotalCount(res.data.totalCount);
    });
  }, []);

  // 3. 검색어, 필터 및 탭 변경 시 300ms 디바운스 적용하여 1페이지부터 초기 로드
  useEffect(() => {
    const handler = setTimeout(() => {
      if (activeTab === "active") {
        fetchUsers(1, false);
      } else {
        fetchWithdrawnUsers(1);
      }
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery, roleFilter, activeTab]);

  // [한글 주석] 플랫폼 설정(site_settings)에 저장된 기본 최대 등록 건수 및 기본 게시 기간 로드
  useEffect(() => {
    const fetchPolicyDefaults = async () => {
      try {
        const { data, error: fetchErr } = await supabase
          .from("site_settings")
          .select("value")
          .eq("key", "point_policy")
          .maybeSingle();
        if (fetchErr) {
          console.warn("기본 정책 설정을 불러오지 못했습니다.", fetchErr);
        } else if (data && data.value) {
          const val = data.value as any;
          if (val.default_property_limit !== undefined) {
            setDefaultLimit(val.default_property_limit);
          }
          if (val.default_listing_duration !== undefined) {
            setDefaultDuration(val.default_listing_duration);
          }
        }
      } catch (err) {
        console.error("기본 설정 로드 오류:", err);
      }
    };
    fetchPolicyDefaults();
  }, [supabase]);

  // 3. 모바일 환경용 무한 스크롤 감지 (IntersectionObserver)
  useEffect(() => {
    const anchor = document.getElementById("infinite-scroll-users-anchor");
    if (!anchor) return;

    const observer = new IntersectionObserver((entries) => {
      const first = entries[0];
      // 화면 너비가 768px 이상(데스크톱)일 경우 무한 스크롤 동작을 생략합니다.
      if (window.innerWidth >= 768) return;

      if (first.isIntersecting && !isLoading && !isFetchingNextPage && currentPage < totalPages) {
        const nextPage = currentPage + 1;
        fetchUsers(nextPage, true);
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

  // 4. 데스크톱 페이지 직접 전환 핸들러
  const handlePageChange = (pageNumber: number) => {
    if (activeTab === "active") {
      if (pageNumber === currentPage) return;
      fetchUsers(pageNumber, false);
    } else {
      if (pageNumber === withdrawnCurrentPage) return;
      fetchWithdrawnUsers(pageNumber);
    }
  };

  // 5. 회원 설정 아이콘 클릭 시 모달 초기값 연동
  const handleManageClick = (user: AdminUserItem) => {
    setSelectedUser(user);
    setEditLimit(user.propertyLimit.toString());
    setEditDuration(user.defaultListingDuration === null ? "default" : user.defaultListingDuration.toString());
    setEditRole(user.userRole);
    setIsDialogOpen(true);
  };

  // 6. 회원 설정 데이터 최종 저장 처리 핸들러
  const handleSaveSettings = async () => {
    if (!selectedUser) return;
    try {
      const res = await updateAdminUserSettings(selectedUser.id, {
        userRole: editRole,
        propertyLimit: parseInt(editLimit),
        defaultListingDuration: editDuration === "default" ? null : parseInt(editDuration)
      });
      if (res.success) {
        alert(`${selectedUser.name}님의 설정이 반영되었습니다.`);
        setIsDialogOpen(false);
        fetchUsers(currentPage, false); // 현재 페이지 번호 상태를 유지하며 갱신
      } else {
        alert("설정 저장 실패: " + res.error);
      }
    } catch (err) {
      alert("서버 처리 중 오류가 발생했습니다.");
    }
  };

  // 날짜 형식 변환
  const formatDate = (dateString: string) => {
    if (!dateString) return "-";
    try {
      return format(parseISO(dateString), "yyyy-MM-dd");
    } catch (e) {
      return dateString.slice(0, 10);
    }
  };

  // 7. 데스크톱 페이지 번호 페이지네이션 렌더러
  const renderPagination = () => {
    const isAct = activeTab === "active";
    const tPages = isAct ? totalPages : withdrawnTotalPages;
    const cPage = isAct ? currentPage : withdrawnCurrentPage;
    const tCount = isAct ? totalCount : withdrawnTotalCount;

    if (tPages <= 1) return null;
    
    const pageNumbers = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, cPage - 2);
    let endPage = Math.min(tPages, startPage + maxVisiblePages - 1);
    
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
              총 <span className="font-semibold">{tCount}</span>명 중{" "}
              <span className="font-semibold">{Math.min(tCount, (cPage - 1) * 10 + 1)}</span>부터{" "}
              <span className="font-semibold">{Math.min(tCount, cPage * 10)}</span>까지 표시
            </p>
          </div>
          <div>
            <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
              <Button
                variant="outline"
                className="rounded-l-md border-slate-200 px-2 h-9 text-slate-700 hover:bg-slate-50"
                onClick={() => handlePageChange(cPage - 1)}
                disabled={cPage === 1}
              >
                이전
              </Button>
              {pageNumbers.map((page) => (
                <Button
                  key={page}
                  variant={page === cPage ? "default" : "outline"}
                  className={`px-4 h-9 ${page === cPage ? "bg-slate-900 text-white hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}
                  onClick={() => handlePageChange(page)}
                >
                  {page}
                </Button>
              ))}
              <Button
                variant="outline"
                className="rounded-r-md border-slate-200 px-2 h-9 text-slate-700 hover:bg-slate-50"
                onClick={() => handlePageChange(cPage + 1)}
                disabled={cPage === tPages}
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">회원 및 권한 관리</h1>
        <p className="text-sm text-slate-500 mt-1">사용자의 매물 등록 권한과 게시 제한을 관리합니다.</p>
      </div>

      {/* 가입 회원 / 탈퇴 회원 탭 선택기 */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => {
            setActiveTab("active");
            setSearchQuery("");
            setRoleFilter("all");
          }}
          className={`px-5 py-3 font-bold text-sm border-b-2 transition-all ${
            activeTab === "active"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-400 hover:text-slate-700"
          }`}
        >
          가입 회원 ({totalCount}명)
        </button>
        <button
          onClick={() => {
            setActiveTab("withdrawn");
            setSearchQuery("");
            setRoleFilter("all");
          }}
          className={`px-5 py-3 font-bold text-sm border-b-2 transition-all ${
            activeTab === "withdrawn"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-400 hover:text-slate-700"
          }`}
        >
          탈퇴 회원 ({withdrawnTotalCount}명)
        </button>
      </div>

      {/* 툴바 필터 영역 */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder={activeTab === "active" ? "이름 또는 이메일 검색" : "탈퇴 전 이름 또는 이메일 검색"}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-slate-50 border-slate-200"
            />
          </div>
          {activeTab === "active" && (
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-[140px] bg-slate-50 border-slate-200">
                <SelectValue placeholder="모든 권한" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">모든 권한</SelectItem>
                <SelectItem value="realtor">공인중개사</SelectItem>
                <SelectItem value="user">일반 회원</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* 1) 데스크톱 뷰: 테이블 형식 (hidden md:block) */}
      <div className="hidden md:block bg-white rounded-t-xl border-t border-x border-slate-200 shadow-sm overflow-hidden">
        {activeTab === "active" ? (
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead className="font-semibold text-slate-700">사용자 정보</TableHead>
                <TableHead className="font-semibold text-slate-700">권한</TableHead>
                <TableHead className="font-semibold text-slate-700">등록 현황 (활성/제한)</TableHead>
                <TableHead className="font-semibold text-slate-700">기본 게시 기간</TableHead>
                <TableHead className="font-semibold text-slate-700">가입일</TableHead>
                <TableHead className="text-right font-semibold text-slate-700">관리</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-48 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
                      <span>회원 목록을 불러오는 중...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : error ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-48 text-center text-red-500 font-medium">
                    {error}
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-48 text-center text-slate-500">
                    검색 결과가 없습니다.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => {
                  const isLimitReached = user.registeredCount >= user.propertyLimit;
                  const roleConfig = ROLE_MAP[user.userRole] || { label: user.userRole, color: "bg-slate-50 text-slate-700 border-slate-200", icon: User };
                  const IconComponent = roleConfig.icon;
                  
                  return (
                    <TableRow key={user.id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-slate-900">{user.name}</span>
                          <span className="text-xs text-slate-500">{user.email}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`${roleConfig.color} flex items-center gap-1 w-fit whitespace-nowrap`}>
                          <IconComponent className="w-3 h-3" /> {roleConfig.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex flex-col">
                            <span className={isLimitReached ? "text-red-600 font-bold" : "text-slate-900 font-medium"}>
                              {user.registeredCount} <span className="text-slate-400 font-normal">/ {user.propertyLimit}건</span>
                            </span>
                            <div className="w-24 h-1.5 bg-slate-100 rounded-full mt-1 overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${isLimitReached ? 'bg-red-500' : 'bg-emerald-500'}`}
                                style={{ width: `${Math.min((user.registeredCount / user.propertyLimit) * 100, 100)}%` }}
                              />
                            </div>
                          </div>
                          {isLimitReached && (
                            <Badge variant="outline" className="border-red-200 text-red-600 bg-red-50 text-[10px] px-1.5 py-0">한도 초과</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-slate-700 font-medium">
                          {user.defaultListingDuration === null 
                            ? `기본 설정 상속 (${defaultDuration}개월)` 
                            : user.defaultListingDuration === -1 
                            ? "무제한" 
                            : `${user.defaultListingDuration}개월`}
                        </span>
                      </TableCell>
                      <TableCell className="text-slate-500 text-sm">
                        {formatDate(user.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => handleManageClick(user)}
                          className="text-slate-900 hover:text-orange-600 hover:bg-orange-50 font-medium border border-transparent hover:border-orange-100"
                        >
                          <Settings2 className="w-4 h-4 mr-1.5" /> 설정
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        ) : (
          /* 탈퇴 회원 테이블 뷰 */
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead className="font-semibold text-slate-700">사용자 정보 (탈퇴 전)</TableHead>
                <TableHead className="font-semibold text-slate-700">연락처 (탈퇴 전)</TableHead>
                <TableHead className="font-semibold text-slate-700">원래 권한</TableHead>
                <TableHead className="font-semibold text-slate-700">가입일</TableHead>
                <TableHead className="font-semibold text-slate-700">탈퇴일</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isWithdrawnLoading && withdrawnUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-48 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
                      <span>탈퇴 회원 목록을 불러오는 중...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : error ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-48 text-center text-red-500 font-medium">
                    {error}
                  </TableCell>
                </TableRow>
              ) : withdrawnUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-48 text-center text-slate-500">
                    검색 결과가 없습니다.
                  </TableCell>
                </TableRow>
              ) : (
                withdrawnUsers.map((user) => {
                  const roleConfig = ROLE_MAP[user.userRole] || { label: user.userRole, color: "bg-slate-50 text-slate-700 border-slate-200", icon: User };
                  return (
                    <TableRow key={user.id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-slate-900">{user.name}</span>
                          <span className="text-xs text-slate-500">{user.email}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-slate-700 font-medium">
                        {user.phoneNumber || "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`${roleConfig.color} flex items-center gap-1 w-fit whitespace-nowrap`}>
                          {roleConfig.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-500 text-sm">
                        {formatDate(user.createdAt)}
                      </TableCell>
                      <TableCell className="text-slate-500 text-sm font-semibold">
                        {formatDate(user.withdrawnAt)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        )}
      </div>

      {/* 데스크톱 페이징 패널 */}
      <div className="hidden md:block">
        {renderPagination()}
      </div>

      {/* 2) 모바일 뷰: 가로 찌그러짐 없는 카드 레이아웃 (block md:hidden) */}
      <div className="block md:hidden space-y-4">
        {activeTab === "active" ? (
          isLoading && users.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
              <span>회원 목록을 불러오는 중...</span>
            </div>
          ) : error ? (
            <div className="text-center py-12 text-red-500 font-medium">{error}</div>
          ) : users.length === 0 ? (
            <div className="text-center py-12 text-slate-500">가입된 회원이 없습니다.</div>
          ) : (
            users.map((user) => {
              const isLimitReached = user.registeredCount >= user.propertyLimit;
              const roleConfig = ROLE_MAP[user.userRole] || { label: user.userRole, color: "bg-slate-50 text-slate-700 border-slate-200", icon: User };
              const IconComponent = roleConfig.icon;
              
              return (
                <div key={user.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-950 text-base">{user.name}</h4>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                    <Badge variant="outline" className={`${roleConfig.color} flex items-center gap-1 whitespace-nowrap`}>
                      <IconComponent className="w-3 h-3" /> {roleConfig.label}
                    </Badge>
                  </div>
                  
                  <div className="flex justify-between items-center text-sm border-t border-slate-100 pt-3">
                    <div className="space-y-1">
                      <span className="text-xs text-slate-500 block">등록 제한 현황</span>
                      <span className={isLimitReached ? "text-red-600 font-bold" : "text-slate-800 font-semibold"}>
                        {user.registeredCount} / {user.propertyLimit}건
                      </span>
                    </div>
                    <div className="space-y-1 text-right">
                      <span className="text-xs text-slate-500 block">기본 게시 기간</span>
                      <span className="font-semibold text-slate-800">
                        {user.defaultListingDuration === null 
                          ? `기본 상속 (${defaultDuration}개월)` 
                          : user.defaultListingDuration === -1 
                          ? "무제한" 
                          : `${user.defaultListingDuration}개월`}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-2.5 border-t border-slate-100/50">
                    <span className="text-xs text-slate-400">
                      가입일: {formatDate(user.createdAt)}
                    </span>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => handleManageClick(user)}
                      className="h-8 px-2 border-slate-200 text-slate-700"
                    >
                      <Settings2 className="w-4 h-4 mr-1.5" /> 설정 변경
                    </Button>
                  </div>
                </div>
              );
            })
          )
        ) : (
          /* 탈퇴 회원 모바일 카드 뷰 */
          isWithdrawnLoading && withdrawnUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
              <span>탈퇴 회원 목록을 불러오는 중...</span>
            </div>
          ) : error ? (
            <div className="text-center py-12 text-red-500 font-medium">{error}</div>
          ) : withdrawnUsers.length === 0 ? (
            <div className="text-center py-12 text-slate-500">탈퇴한 회원이 없습니다.</div>
          ) : (
            withdrawnUsers.map((user) => {
              const roleConfig = ROLE_MAP[user.userRole] || { label: user.userRole, color: "bg-slate-50 text-slate-700 border-slate-200", icon: User };
              return (
                <div key={user.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-950 text-base">{user.name}</h4>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                    <Badge variant="outline" className={`${roleConfig.color} whitespace-nowrap`}>
                      {roleConfig.label}
                    </Badge>
                  </div>
                  
                  <div className="flex justify-between items-center text-sm border-t border-slate-100 pt-3">
                    <div className="space-y-1">
                      <span className="text-xs text-slate-500 block">원래 연락처</span>
                      <span className="font-semibold text-slate-800">{user.phoneNumber || "-"}</span>
                    </div>
                    <div className="space-y-1 text-right">
                      <span className="text-xs text-slate-500 block">원래 가입일</span>
                      <span className="font-semibold text-slate-800">{formatDate(user.createdAt)}</span>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100/50 flex justify-between items-center text-xs text-slate-400">
                    <span>탈퇴 일시:</span>
                    <span className="font-bold text-slate-600">{formatDate(user.withdrawnAt)}</span>
                  </div>
                </div>
              );
            })
          )
        )}
        
        {/* 모바일 무한 스크롤 감지 및 로딩 앵커 */}
        <div id="infinite-scroll-users-anchor" className="h-8 w-full flex items-center justify-center">
          {activeTab === "active" && isFetchingNextPage && (
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>다음 회원 더 불러오는 중...</span>
            </div>
          )}
        </div>
      </div>

      {/* 설정 변경 다이얼로그 모달 */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>권한 및 제한 설정</DialogTitle>
            <DialogDescription>
              {selectedUser?.name}님의 매물 등록 권한과 설정값을 변경합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-6 py-4">
            {/* 1) 회원 권한(역할) 설정 */}
            <div className="flex flex-col gap-3">
              <Label htmlFor="role" className="font-semibold text-slate-700">권한 역할 (Role)</Label>
              <Select value={editRole} onValueChange={setEditRole}>
                <SelectTrigger id="role">
                  <SelectValue placeholder="역할 선택" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BUYER">일반 회원 (BUYER)</SelectItem>
                  <SelectItem value="SELLER">임대/임차 회원 (SELLER)</SelectItem>
                  <SelectItem value="REALTOR">공인중개사 (REALTOR)</SelectItem>
                  <SelectItem value="ADMIN">관리자 (ADMIN)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-500">
                사용자의 기본 접근 및 매물 관리 권한을 설정합니다.
              </p>
            </div>

            {/* 2) 등록 제한 한도 설정 */}
            <div className="flex flex-col gap-3">
              <Label htmlFor="limit" className="font-semibold text-slate-700">최대 등록 가능 건수 (Limit)</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="limit"
                  type="number"
                  value={editLimit}
                  onChange={(e) => setEditLimit(e.target.value)}
                  className="col-span-3"
                />
                <span className="text-sm text-slate-500 font-medium mr-2">건</span>
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setEditLimit(defaultLimit.toString())}
                  className="text-xs h-9 shrink-0 border-slate-200"
                >
                  기본값 ({defaultLimit}건)
                </Button>
              </div>
              <p className="text-xs text-slate-500">
                현재 활성화된 매물: <strong className="text-slate-700">{selectedUser?.registeredCount}</strong>건 / 등록 제한: <strong className="text-slate-700">{selectedUser?.propertyLimit}</strong>건
              </p>
            </div>
            
            {/* 3) 기본 게시 기간 설정 */}
            <div className="flex flex-col gap-3">
              <Label htmlFor="duration" className="font-semibold text-slate-700">기본 게시 기간 (Duration)</Label>
              <div className="flex items-center gap-2">
                <Select value={editDuration} onValueChange={setEditDuration}>
                  <SelectTrigger id="duration" className="flex-1">
                    <SelectValue placeholder="기간 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">기본 설정 상속</SelectItem>
                    <SelectItem value="1">1 개월</SelectItem>
                    <SelectItem value="3">3 개월</SelectItem>
                    <SelectItem value="6">6 개월</SelectItem>
                    <SelectItem value="12">12 개월 (1년)</SelectItem>
                    <SelectItem value="-1">무제한</SelectItem>
                  </SelectContent>
                </Select>
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setEditDuration("default")}
                  className="text-xs h-9 shrink-0 border-slate-200"
                >
                  기본값 상속
                </Button>
              </div>
              <p className="text-xs text-slate-500">
                새 매물 등록 시 만료일 계산용 기준 기간을 지정합니다.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>취소</Button>
            <Button onClick={handleSaveSettings} className="bg-orange-600 hover:bg-orange-500 text-white">저장</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
