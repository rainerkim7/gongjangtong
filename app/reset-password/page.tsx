"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Eye, EyeOff, Building2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

/**
 * 비밀번호 재설정 페이지 (Reset Password Page)
 * - Supabase Auth 비밀번호 복구 메일의 토큰 링크를 통해 직접 접근하는 페이지입니다.
 * - 사용자는 새 비밀번호와 새 비밀번호 확인을 입력하고 갱신을 실행할 수 있습니다.
 */

export default function ResetPasswordPage() {
  // 비밀번호 입력 상태 관리
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const router = useRouter();
  const supabase = createClient();

  // 비밀번호 변경 제출 처리
  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!password) {
      setError("새 비밀번호를 입력해주세요.");
      return;
    }
    if (password.length < 8) {
      setError("비밀번호는 최소 8자 이상이어야 합니다.");
      return;
    }
    if (password !== confirm) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }

    setIsLoading(true);

    // Supabase Auth API를 사용해 현재 접속 중인 복구 세션 유저의 비밀번호를 업데이트합니다.
    const { error: resetError } = await supabase.auth.updateUser({
      password: password,
    });

    setIsLoading(false);

    if (resetError) {
      console.error("[ResetPassword] Supabase Auth Error:", resetError);
      setError("비밀번호 변경에 실패했습니다. 다시 시도해주세요. (" + resetError.message + ")");
      return;
    }

    setSuccess(true);
  };

  // 비밀번호가 성공적으로 변경된 경우의 UI
  if (success) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 font-sans">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden p-8 text-center border border-slate-200">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 mb-3">비밀번호 변경 완료</h2>
          <p className="text-xs text-muted-foreground mb-8 leading-relaxed font-semibold">
            새로운 비밀번호가 성공적으로 설정되었습니다. <br />
            이제 새 비밀번호를 사용하여 메인 화면에서 로그인해 주세요.
          </p>
          <Button
            onClick={() => router.push("/")}
            className="w-full bg-slate-950 hover:bg-slate-900 text-white font-extrabold py-3.5 h-auto rounded-xl text-xs"
          >
            메인 페이지로 돌아가기
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 py-12 font-sans">
      {/* 로고 영역 */}
      <div className="flex items-center gap-3 mb-8 cursor-pointer" onClick={() => router.push("/")}>
        <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center shadow-md">
          <Building2 className="w-6 h-6 text-white" />
        </div>
        <span className="font-black text-2xl tracking-tight text-slate-900">
          공장<span className="text-orange-500">통</span>
        </span>
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">
        <div className="bg-slate-900 px-8 py-6 text-white text-center">
          <h1 className="text-lg font-extrabold">새 비밀번호 설정</h1>
          <p className="text-xs text-slate-400 mt-1 font-semibold">사용하실 새로운 비밀번호를 입력해주세요.</p>
        </div>

        <div className="px-8 py-8">
          {error && (
            <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 text-red-650 text-xs rounded-xl px-4 py-3 mb-6 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span className="flex-1">{error}</span>
            </div>
          )}

          <form onSubmit={handleReset} className="space-y-5">
            {/* 새 비밀번호 입력 */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">새 비밀번호</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-450" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="8자 이상 영문·숫자 포함"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-3 border border-slate-200 rounded-xl text-xs font-semibold bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-300 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-750 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* 새 비밀번호 확인 입력 */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">새 비밀번호 확인</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-450" />
                <input
                  type={showConfirm ? "text" : "password"}
                  placeholder="비밀번호 재입력"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={`w-full pl-10 pr-10 py-3 border rounded-xl text-xs font-semibold bg-white focus:outline-hidden focus:ring-1 focus:border-slate-350 transition-all ${
                    confirm && password !== confirm
                      ? "border-red-400 focus:ring-red-200"
                      : "border-slate-200 focus:ring-slate-900"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-750 transition-colors"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirm && password !== confirm && (
                <p className="text-[10px] text-red-500 mt-1.5 pl-1 font-bold">비밀번호가 서로 일치하지 않습니다.</p>
              )}
            </div>

            {/* 제출 버튼 */}
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-extrabold py-3.5 h-auto text-xs rounded-xl mt-4 disabled:opacity-50 transition-colors shadow-sm"
            >
              {isLoading ? "변경 중..." : "비밀번호 변경하기"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
