import React from "react";
import { Check, UserRound, X as RejectIcon } from "lucide-react";
import { FriendProfile } from "@/lib/social";
import AvatarImage from "@/components/AvatarImage";

interface FriendRequestListProps {
  requests: { id: string; profile: FriendProfile }[];
  handleRespondRequest: (requesterId: string, accept: boolean) => void;
}

export default function FriendRequestList({
  requests,
  handleRespondRequest,
}: FriendRequestListProps) {
  if (requests.length === 0) {
    return (
      <div data-v2-empty-state className="text-center text-muted py-10">
        받은 친구 요청이 없습니다.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {requests.map(req => (
        <article
          data-v2-friend-card
          key={req.id} 
          className="bg-surface p-5 rounded-2xl shadow-sm border border-line flex flex-col gap-3 group"
        >
          <div className="flex justify-between items-center w-full">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid w-12 h-12 place-items-center rounded-full bg-soft overflow-hidden flex-shrink-0">
                {req.profile.avatar_url ? (
                  <AvatarImage src={req.profile.avatar_url} alt={req.profile.name} size={48} className="w-full h-full object-cover" />
                ) : (
                  <UserRound size={22} className="text-action" aria-hidden />
                )}
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="font-bold text-base text-ink break-all">
                  {(req.profile.nickname || req.profile.name).split('#')[0]}
                </span>
                {req.profile.nickname?.includes('#') && (
                  <span className="text-sm font-medium text-muted mt-0.5">
                    #{req.profile.nickname.split('#')[1]}
                  </span>
                )}
              </div>
            </div>
            <div className="max-w-[35%] truncate text-xs font-medium text-muted shrink-0 ml-2">
              {req.profile.name}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 mt-2">
            <button onClick={() => handleRespondRequest(req.id, false)} className="min-h-11 flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-4 py-2.5 font-bold text-sm bg-soft text-muted hover:bg-line rounded-xl transition-colors">
              <RejectIcon size={18} /> 거절
            </button>
            <button onClick={() => handleRespondRequest(req.id, true)} className="relative flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-4 py-2.5 font-bold text-sm bg-soft text-action hover:bg-soft rounded-xl transition-colors">
              <Check size={18} /> 수락
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-danger ring-2 ring-surface animate-pulse"></span>
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
