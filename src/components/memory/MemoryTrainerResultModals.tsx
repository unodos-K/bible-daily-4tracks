import React from "react";
import { CheckCircle2, XCircle, Mic } from "lucide-react";

import type { TrainerResult } from "@/hooks/useMemoryTrainer";

interface MemoryTrainerResultModalsProps {
  testResult: TrainerResult;
  retrySave: () => void;
  speechResult: string;
  handleComplete: () => void;
  handleStartListening: () => void;
  handleRestart: () => void;
}

export default function MemoryTrainerResultModals({
  testResult,
  speechResult,
  handleComplete,
  retrySave,
  handleStartListening,
  handleRestart
}: MemoryTrainerResultModalsProps) {
  if (testResult === 'none') return null;
  if (testResult !== 'success' && testResult !== 'fail') {
    const saving = testResult === 'saving';
    const retry = testResult === 'save-error';
    const changed = testResult === 'changed';
    return (
      <div className="absolute inset-0 z-50 grid place-items-center bg-black/50 p-6">
        <div data-v2-memory-result className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border border-line bg-surface p-6 text-center shadow-xl">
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
    <>
      {testResult === 'success' && (
        <div className="absolute inset-0 bg-black/50 z-50 rounded-3xl flex items-center justify-center p-6 animate-in fade-in">
          <div data-v2-memory-result className="max-h-full overflow-y-auto bg-surface rounded-2xl p-8 text-center max-w-sm w-full shadow-2xl transform animate-in zoom-in-90 border border-line">
            <div className="w-20 h-20 bg-soft rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 size={40} className="text-action" />
            </div>
            <h3 className="text-2xl font-bold text-ink mb-2">
              🎉 마음새김을 완료했어요!
            </h3>
            <p className="text-muted mb-8">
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
      )}

      {testResult === 'fail' && (
        <div className="absolute inset-0 bg-black/50 z-50 rounded-3xl flex items-center justify-center p-6 animate-in fade-in">
          <div data-v2-memory-result className="max-h-full overflow-y-auto bg-surface rounded-2xl p-8 text-center max-w-sm w-full shadow-2xl transform animate-in zoom-in-90 border border-line">
            <div className="w-20 h-20 bg-warning rounded-full flex items-center justify-center mx-auto mb-6">
              <XCircle size={40} className="text-danger" />
            </div>
            <h3 className="text-2xl font-bold text-ink mb-2">
              💡 다시 한 번 암송해볼까요?
            </h3>
            <p className="text-muted mb-8 text-sm">
              <span className="block">인식된 음성: </span>
              <span className="block text-ink italic font-semibold">{speechResult}</span>
            </p>
            <div className="flex flex-col gap-3">
              <button 
                onClick={handleStartListening}
                className="w-full py-3.5 bg-action hover:brightness-95 text-on-action font-bold rounded-xl shadow-md transition-colors flex items-center justify-center gap-2"
              >
                <Mic size={18} />
                🔥 한 번 더 도전하기
              </button>
              <button 
                onClick={handleRestart}
                className="w-full py-3.5 bg-soft hover:bg-line text-muted font-bold rounded-xl transition-colors"
              >
                설정 화면으로 돌아가기
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
