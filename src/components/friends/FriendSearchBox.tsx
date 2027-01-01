import React from "react";
import { Search, User, UserPlus } from "lucide-react";
import { FriendProfile } from "@/lib/social";
import AvatarImage from "@/components/AvatarImage";

interface FriendSearchBoxProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchResults: FriendProfile[];
  isSearching: boolean;
  searched: boolean;
  friends: FriendProfile[];
  sentRequests: string[];
  handleSearch: () => void;
  handleSendRequest: (friendId: string) => void;
}

export default function FriendSearchBox({
  searchQuery,
  setSearchQuery,
  searchResults,
  isSearching,
  searched,
  friends,
  sentRequests,
  handleSearch,
  handleSendRequest,
}: FriendSearchBoxProps) {
  // 이미 친구 상태인 유저 제외 필터링
  const filteredResults = searchResults.filter(user => !friends.some(f => f.id === user.id));

  return (
    <div className="flex flex-col gap-4">
      {/* 검색창 */}
      <div data-v2-search-control className="flex gap-2">
        <input 
          type="text" 
          placeholder="친구의 닉네임을 입력하세요" 
          aria-label="친구 닉네임"
          className="min-w-0 flex-1 px-4 py-2.5 text-base text-ink placeholder:text-muted bg-surface border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-action"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && handleSearch()}
        />
        <button 
          onClick={handleSearch}
          disabled={isSearching || !searchQuery.trim()}
          aria-label="친구 검색"
          className="px-4 bg-action hover:brightness-95 text-on-action font-bold rounded-xl transition-colors text-sm flex items-center justify-center cursor-pointer"
        >
          <Search size={18} />
        </button>
      </div>
      
      {/* 검색 결과 리스트 */}
      <div className="flex flex-col gap-2.5 mt-2">
        {filteredResults.length === 0 && searched && !isSearching && (
          <div data-v2-empty-state className="text-center text-muted text-sm py-8 bg-surface rounded-2xl border border-line">
            검색 결과가 없거나 이미 친구로 등록되어 있습니다.
          </div>
        )}

        {filteredResults.map(user => {
          const isPendingRequest = sentRequests.includes(user.id);
          
          return (
            <article
              data-v2-friend-card
              key={user.id} 
              className="bg-surface p-3.5 sm:p-4 rounded-2xl shadow-xs border border-line flex items-center justify-between gap-3 group transition-all"
            >
              {/* 유저 프로필 정보 (썸네일 + 닉네임 + 카카오 이름) */}
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-soft overflow-hidden flex-shrink-0">
                  {user.avatar_url ? (
                    <AvatarImage src={user.avatar_url} alt={user.name} size={40} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted text-sm">
                      <User size={18} />
                    </div>
                  )}
                </div>

                <div className="flex min-w-0 flex-col">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="font-bold text-sm sm:text-base text-ink truncate">
                      {(user.nickname || user.name).split('#')[0]}
                    </span>
                    {user.nickname?.includes('#') && (
                      <span className="text-xs font-normal text-muted shrink-0">
                        #{user.nickname.split('#')[1]}
                      </span>
                    )}
                  </div>
                  {user.name && user.nickname && (
                    <span className="text-[11px] font-medium text-muted truncate">
                      카카오 이름: {user.name}
                    </span>
                  )}
                </div>
              </div>
              
              {/* 친구 요청 / 상태 버튼 (우측 슬림 배치) */}
              <div className="shrink-0">
                {isPendingRequest ? (
                  <span className="px-3 py-1.5 bg-soft text-muted font-semibold text-xs rounded-lg select-none">
                    요청 대기 중
                  </span>
                ) : (
                  <button 
                    onClick={() => handleSendRequest(user.id)} 
                    className="min-h-11 px-3 py-1.5 bg-soft hover:bg-line text-action font-bold text-xs rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus size={14} /> 친구 추가
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
