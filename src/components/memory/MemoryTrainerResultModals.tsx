import React from "react";
import { CheckCircle2 } from "lucide-react";

import type { TrainerResult } from "@/hooks/useMemoryTrainer";

interface MemoryTrainerResultModalsProps {
  testResult: TrainerResult;
  retrySave: () => void;
  handleComplete: () => void;
}

export default function MemoryTrainerResultModals({
  testResult,
  handleComplete,
  retrySave,
}: MemoryTrainerResultModalsProps) {
  if (testResult === 'none') return null;
  if (testResult !== 'success') {
    const saving = testResult === 'saving';
    const retry = testResult === 'save-error';
    const changed = testResult === 'changed';
    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div data-v2-memory-result tabIndex={-1} className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border border-line bg-surface p-6 text-center shadow-xl">
          <div role={saving ? "status" : "alert"}>
            <h3 className="text-xl font-bold text-ink">{saving ? "마음새김을 저장하고 있어요" : changed
              ? "One Verse가 바뀌었어요" : retry ? "저장을 확인하지 못했어요" : "로그인을 확인해 주세요"}</h3>
            <p className="mt-2 text-sm text-muted">{saving ? "정답이에요. 잠시만 기다려 주세요." : changed
              ? "현재 구절을 보호하기 위해 저장을 멈췄어요." : retry
                ? "연결을 확인하고 같은 답안으로 다시 저장해 주세요."
                : "이전 계정의 기록에 저장할 수 없어요."}</p>
          </div>
          {!saving && (
            <div className="mt-5 grid gap-2">
              <button type="button" className="min-h-12 rounded-xl bg-action font-bold text-on-action"
                onClick={retry ? retrySave : () => window.location.reload()}>
                {retry ? "다시 저장" : "새로고침"}
              </button>
              <button type="button" className="min-h-11 rounded-xl text-muted" onClick={handleComplete}>
                {retry ? "다시 시도하지 않고 닫기" : "닫기"}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-black/50 z-50 rounded-3xl flex items-center justify-center px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] animate-in fade-in">
      <div data-v2-memory-result tabIndex={-1} className="max-h-full overflow-y-auto bg-surface rounded-2xl p-5 sm:p-8 text-center max-w-sm w-full shadow-2xl transform animate-in zoom-in-90 border border-line">
        <div className="w-14 h-14 sm:w-20 sm:h-20 bg-soft rounded-full flex items-center justify-center mx-auto mb-3 sm:mb-6">
          <CheckCircle2 size={40} className="text-action" />
        </div>
        <h3 className="text-xl sm:text-2xl font-bold text-ink mb-2">
          🎉 마음새김을 완료했어요!
        </h3>
        <p className="text-muted mb-4 sm:mb-8">
          암송 기록을 저장했어요.
        </p>
        <button
          onClick={handleComplete}
          className="w-full py-4 bg-action hover:brightness-95 text-on-action font-bold rounded-xl shadow-lg transition-transform hover:scale-[1.02]"
        >
          확인
        </button>
      </div>
    </div>
  );
}
