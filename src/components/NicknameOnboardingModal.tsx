"use client";

import React, { useState, useEffect } from "react";
import { Dices, Sparkles, UserCircle2 } from "lucide-react";
import { generateNickname } from "@/utils/nicknameGenerator";
import { updateUserNickname } from "@/lib/auth";

interface NicknameOnboardingModalProps {
  onComplete: (nickname: string) => void;
  isOpen: boolean;
  cancellable?: boolean;
  onCancel?: () => void;
}

export default function NicknameOnboardingModal({
  onComplete,
  isOpen,
  cancellable = false,
  onCancel
}: NicknameOnboardingModalProps) {
  const [nickname, setNickname] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen && !nickname) {
      setNickname(generateNickname());
    }
  }, [isOpen, nickname]);

  if (!isOpen) return null;

  const handleShuffle = () => {
    setNickname(generateNickname());
  };

  const handleSave = async () => {
    const confirmMessage = "한 번 정한 닉네임은 변경할 수 없습니다.\n이 이름으로 시작하시겠습니까?";
    if (!window.confirm(confirmMessage)) return;

    setIsSaving(true);
    const success = await updateUserNickname(nickname);
    if (success) {
      onComplete(nickname);
    } else {
      alert("닉네임 저장에 실패했습니다. 다시 시도해주세요.");
      setIsSaving(false);
    }
  };

  return (
    <div data-v2-nickname className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in">
      <div data-v2-dialog-panel className="bg-surface w-full max-w-sm rounded-3xl p-6 sm:p-8 flex flex-col items-center text-center shadow-2xl relative overflow-hidden">
        {/* 장식용 배경 요소 */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-soft rounded-full blur-3xl"></div>
        <div className="absolute -bottom-12 -left-12 w-32 h-32 bg-soft rounded-full blur-3xl"></div>

        <div className="w-16 h-16 bg-soft rounded-full flex items-center justify-center text-muted mb-4 z-10">
          <UserCircle2 size={36} />
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-ink mb-2 z-10">
          나만의 순례자 이름 짓기
        </h2>
        <p className="text-muted text-sm mb-8 z-10 break-keep">
          <span className="block">앱에서 활동할 때 사용될 닉네임을 설정해주세요.</span>
          <span className="block">주사위를 굴려 다른 이름으로 바꿀 수 있습니다.</span>
          <span className="block">한 번 확정된 닉네임은 변경할 수 없으니 신중하게 선택해 주세요!</span>
        </p>

        <div data-v2-nickname-preview className="w-full bg-canvas border border-line rounded-2xl p-6 mb-6 z-10 flex flex-col items-center justify-center min-h-[100px]">
          <div className="text-xl sm:text-2xl font-black text-gold tracking-tight flex items-center gap-2">
            <Sparkles size={20} className="text-gold" />
            {nickname}
          </div>
        </div>

        <div className="flex flex-col w-full gap-3 z-10">
          <button
            data-v2-secondary-action
            onClick={handleShuffle}
            disabled={isSaving}
            className="w-full py-3.5 bg-soft hover:bg-line text-ink font-bold rounded-xl flex justify-center items-center gap-2 transition-colors disabled:opacity-50"
          >
            <Dices size={20} />
            🎲 닉네임 주사위 굴리기
          </button>

          <button
            data-v2-primary-action
            onClick={handleSave}
            disabled={isSaving}
            className="w-full py-3.5 bg-action hover:brightness-95 text-on-action font-bold rounded-xl transition-colors disabled:opacity-50 shadow-md"
          >
            {isSaving ? "저장 중..." : "이 이름으로 시작하기"}
          </button>

          {cancellable && (
            <button
              onClick={onCancel}
              disabled={isSaving}
              className="mt-2 text-sm font-semibold text-muted hover:text-ink transition-colors underline underline-offset-4"
            >
              다음에 할게요
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
