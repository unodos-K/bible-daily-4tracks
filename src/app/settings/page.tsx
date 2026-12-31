"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { 
  ChevronLeft, 
  Moon, 
  Sun, 
  Monitor, 
  Minus, 
  Plus, 
  Footprints, 
  AlertCircle, 
  UserCircle2,
  ShieldCheck,
  GripVertical, 
  Settings, 
  LogOut 
} from "lucide-react";
import { useSettings } from "@/contexts/SettingsContext";
import { startNewReading } from "@/lib/storage";
import { signOut } from "@/lib/supabase";
import NicknameOnboardingModal from "@/components/NicknameOnboardingModal";
import { useAuth } from "@/components/AuthProvider";
import AvatarImage from "@/components/AvatarImage";
import { isAdminUserId } from "@/lib/admin";
import UIVersionToggle from "@/components/UIVersionToggle";

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme, fontSize, setFontSize, autoPlayBgm, setAutoPlayBgm, shareOptions, setShareOptions } = useSettings();
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const { authUser, isAuthLoading } = useAuth();
  const [showNicknameModal, setShowNicknameModal] = useState(false);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const handleLogout = async () => {
    await signOut();
    window.location.href = "/";
  };

  const executeReset = async () => {
    const dateObj = new Date();
    const todayStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
    await startNewReading(todayStr, authUser?.id);
    setIsResetModalOpen(false);
    window.location.href = "/";
  };

  const handleDecreaseFontSize = () => setFontSize(Math.max(fontSize - 2, 14));
  const handleIncreaseFontSize = () => setFontSize(Math.min(fontSize + 2, 28));

  const handleDragStart = (e: React.DragEvent, index: number) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", index.toString());
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    const dragIndex = parseInt(e.dataTransfer.getData("text/plain"), 10);
    if (dragIndex === dropIndex) return;
    
    const newItems = [...shareOptions];
    const [draggedItem] = newItems.splice(dragIndex, 1);
    newItems.splice(dropIndex, 0, draggedItem);
    setShareOptions(newItems);
  };

  if (!isClient || isAuthLoading) return null;

  return (
    <div data-v2-settings className="w-full min-h-[100dvh] bg-canvas flex flex-col">
      {/* 고정 헤더 */}
      <header data-v2-settings-header className="sticky top-0 z-40 bg-canvas backdrop-blur-md pt-[calc(1rem+env(safe-area-inset-top))] pb-4 px-4 sm:px-6 border-b border-line flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => router.back()}
            className="p-2 bg-soft hover:bg-line rounded-full text-muted transition-colors"
            aria-label="뒤로 가기"
          >
            <ChevronLeft size={24} />
          </button>
          <div className="flex items-center gap-2">
            <Settings size={22} className="text-action" />
            <h1 className="text-xl font-black text-ink">환경 설정</h1>
          </div>
        </div>
      </header>

      {/* 메인 스크롤 콘텐츠 */}
      <main className="flex-1 w-full overflow-y-auto pb-24 px-4 sm:px-6">
        <div className="max-w-xl mx-auto w-full flex flex-col gap-6 py-6 animate-in fade-in duration-200">
          
          {/* 테마 설정 카드 */}
          <div data-v2-settings-card className="bg-surface rounded-2xl md:rounded-3xl p-5 md:p-6 shadow-sm border border-line flex flex-col gap-3">
            <label className="text-sm font-bold text-muted">화면 테마 모드</label>
            <div className="flex bg-soft rounded-xl p-1 gap-1">
              <button
                aria-pressed={theme === "light"}
                onClick={() => setTheme("light")}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all ${
                  theme === "light"
                    ? "bg-action text-on-action shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
              >
                <Sun size={18} /> 라이트
              </button>
              <button
                aria-pressed={theme === "dark"}
                onClick={() => setTheme("dark")}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all ${
                  theme === "dark"
                    ? "bg-action text-on-action shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
              >
                <Moon size={18} /> 다크
              </button>
              <button
                aria-pressed={theme === "system"}
                onClick={() => setTheme("system")}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all ${
                  theme === "system"
                    ? "bg-action text-on-action shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
              >
                <Monitor size={18} /> 시스템
              </button>
            </div>
          </div>

          <div data-v2-settings-card className="bg-surface rounded-2xl md:rounded-3xl p-5 md:p-6 shadow-sm border border-line flex flex-col gap-3">
            <div>
              <label className="text-sm font-bold text-muted">화면 스타일</label>
              <p className="mt-1 text-xs text-muted">고요한 숲과 따스한 서재 중에서 선택하세요.</p>
            </div>
            <UIVersionToggle />
          </div>

          {/* 글씨 크기 설정 카드 */}
          <div data-v2-settings-card className="bg-surface rounded-2xl md:rounded-3xl p-5 md:p-6 shadow-sm border border-line flex flex-col gap-4">
            <label className="text-sm font-bold text-muted">뷰어 글씨 크기</label>
            
            <div className="flex items-center gap-4">
              <button
                onClick={handleDecreaseFontSize}
                disabled={fontSize <= 14}
                className="w-12 h-12 flex items-center justify-center bg-soft text-ink rounded-xl hover:bg-line disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                aria-label="글자 크기 축소"
              >
                <Minus size={20} />
              </button>
              
              <div className="flex-1 flex flex-col items-center justify-center">
                <span className="text-2xl font-black text-ink mb-0.5">{fontSize}</span>
                <span className="text-xs font-semibold text-muted">미리보기</span>
              </div>

              <button
                onClick={handleIncreaseFontSize}
                disabled={fontSize >= 28}
                className="w-12 h-12 flex items-center justify-center bg-soft text-ink rounded-xl hover:bg-line disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                aria-label="글자 크기 확대"
              >
                <Plus size={20} />
              </button>
            </div>
            
            <div data-v2-settings-preview className="p-4 bg-canvas border border-line rounded-xl">
              <p className="text-ink text-center font-medium" style={{ fontSize: `${fontSize}px`, lineHeight: 1.8 }}>
                태초에 하나님이 천지를 창조하시니라
              </p>
            </div>
          </div>

          {/* 마음새김 음악 자동 재생 설정 카드 */}
          <div data-v2-settings-card className="bg-surface rounded-2xl md:rounded-3xl p-5 md:p-6 shadow-sm border border-line flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-bold text-ink">마음새김 배경음악</span>
              <span className="text-xs text-muted">연습할 때 화면 테마에 맞는 음악이 나와요. 음량은 마음새김에서 조절할 수 있어요.</span>
            </div>
            <button
              onClick={() => setAutoPlayBgm(!autoPlayBgm)}
              className={`w-12 h-6 rounded-full flex items-center transition-colors p-1 shrink-0 ${
                autoPlayBgm ? "bg-action" : "bg-muted"
              }`}
              role="switch" aria-checked={autoPlayBgm} aria-label="마음새김 배경음악 자동 재생"
            >
              <div className={`w-4 h-4 rounded-full bg-on-action transition-transform ${autoPlayBgm ? "translate-x-6" : "translate-x-0"}`} />
            </button>
          </div>

          {/* 발자국 나눔 기본 설정 카드 */}
          <div data-v2-settings-card className="bg-surface rounded-2xl md:rounded-3xl p-5 md:p-6 shadow-sm border border-line flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-bold text-ink">발자국 나눔 기본 설정</label>
              <p className="text-xs text-muted">나눔 시 포함할 항목과 표시 순서를 변경할 수 있습니다 (드래그하여 순서 변경)</p>
            </div>
            <div className="flex flex-col gap-2 mt-1">
              {shareOptions.map((item, index) => (
                <div 
                  key={item.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e)}
                  onDrop={(e) => handleDrop(e, index)}
                  className="flex items-center justify-between p-3.5 bg-canvas rounded-xl border border-line cursor-grab active:cursor-grabbing hover:bg-soft transition-colors"
                >
                  <label className="flex items-center gap-3 cursor-pointer flex-1">
                    <input 
                      type="checkbox" 
                      checked={item.checked} 
                      onChange={() => {
                        const newOptions = [...shareOptions];
                        newOptions[index].checked = !newOptions[index].checked;
                        setShareOptions(newOptions);
                      }} 
                      className="w-5 h-5 accent-action bg-surface border-line rounded"
                    />
                    <span className="text-sm font-semibold text-ink">{item.label}</span>
                  </label>
                  <div className="text-muted cursor-grab active:cursor-grabbing px-2">
                    <GripVertical size={16} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 프로필 설정 카드 */}
          {authUser && (
            <div data-v2-settings-card className="bg-surface rounded-2xl md:rounded-3xl p-5 md:p-6 shadow-sm border border-line flex flex-col gap-4">
              <label className="text-sm font-bold text-ink">프로필 및 계정</label>
              <button
                onClick={() => setShowNicknameModal(true)}
                className="flex items-center justify-between w-full px-4 py-3.5 bg-canvas text-ink font-bold rounded-xl transition-colors hover:bg-soft border border-line"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {authUser.avatar_url ? (
                    <AvatarImage src={authUser.avatar_url} alt="" size={28} className="h-7 w-7 shrink-0 rounded-full object-cover" />
                  ) : <UserCircle2 size={20} className="shrink-0 text-muted" />}
                  <span className="truncate">{authUser.nickname ? `닉네임: ${authUser.nickname}` : "닉네임 설정하기"}</span>
                </div>
                <span className="shrink-0 text-xs font-bold text-action bg-soft px-2.5 py-1 rounded-md">변경</span>
              </button>

              {isAdminUserId(authUser.id) && (
                <button
                  type="button"
                  onClick={() => router.push("/admin")}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line font-bold"
                >
                  <ShieldCheck size={18} aria-hidden="true" /> 관리자 점검
                </button>
              )}
              <button
                onClick={handleLogout}
                className="flex items-center justify-center gap-2 w-full py-3.5 bg-soft hover:bg-line text-muted font-bold rounded-xl transition-colors"
              >
                <LogOut size={18} />
                로그아웃
              </button>
            </div>
          )}

          {/* 설정 초기화 영역 */}
          <div data-v2-settings-card data-v2-danger-zone className="bg-surface rounded-2xl md:rounded-3xl p-5 md:p-6 shadow-sm border border-line flex flex-col gap-3">
            <label className="text-sm font-bold text-danger flex items-center gap-1.5">
              <AlertCircle size={16} /> Danger Zone
            </label>
            <button
              onClick={() => setIsResetModalOpen(true)}
              className="flex items-center justify-center gap-2 w-full py-4 bg-warning hover:brightness-95 text-danger font-bold rounded-xl transition-colors border border-line active:scale-[0.99]"
            >
              <Footprints size={18} />
              설정 초기화 및 통독 다시 시작하기
            </button>
            <p className="text-xs text-danger text-center font-medium">
              모든 읽기 기록과 발자국, 마음 새김 기록이 삭제 됩니다
            </p>
          </div>
        </div>
      </main>

      {/* Reset Confirm Modal */}
      {isResetModalOpen && (
        <div data-v2-dialog className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in" onClick={() => setIsResetModalOpen(false)}>
          <div data-v2-dialog-panel className="bg-surface w-full max-w-sm rounded-2xl p-6 shadow-xl text-center flex flex-col gap-4 animate-in zoom-in-95 border border-line" onClick={e => e.stopPropagation()}>
            <div className="w-12 h-12 rounded-full bg-warning text-danger mx-auto flex items-center justify-center mb-1">
              <AlertCircle size={24} />
            </div>
            <h3 className="text-lg font-bold text-ink">정말 모든 기록을 삭제하고 처음부터 다시 시작하시겠습니까?</h3>
            <p className="text-muted text-sm break-keep leading-relaxed">
              지금까지의 통독 발자국과 마음 새김 데이터가 모두 삭제되며, 처음부터 다시 시작하게 됩니다. 이 작업은 되돌릴 수 없습니다.
            </p>
            <div className="flex gap-3 mt-2">
              <button
                onClick={() => setIsResetModalOpen(false)}
                className="flex-1 py-3 bg-soft hover:bg-line text-ink font-bold rounded-xl transition-colors"
              >
                취소
              </button>
              <button
                onClick={executeReset}
                className="flex-1 py-3 bg-danger hover:brightness-95 text-on-danger font-bold rounded-xl transition-colors"
              >
                초기화
              </button>
            </div>
          </div>
        </div>
      )}

      {showNicknameModal && (
        <NicknameOnboardingModal 
          isOpen={showNicknameModal} 
          cancellable={true} 
          onCancel={() => setShowNicknameModal(false)}
          onComplete={() => {
            setShowNicknameModal(false);
          }}
        />
      )}
    </div>
  );
}
