"use client";

import { Suspense, useEffect, useRef } from "react";
import { ChevronDown, Copy, Share2, UserRoundPlus, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import type { AuthUser } from "@/lib/auth";
import { useFriends } from "@/hooks/useFriends";
import NotificationBell from "@/components/notifications/NotificationBell";
import FriendListWidget, { VersePost } from "@/components/friends/FriendListWidget";
import FriendRequestList from "@/components/friends/FriendRequestList";
import FriendSearchBox from "@/components/friends/FriendSearchBox";

const loading = (
  <p role="status" className="p-6 text-center text-sm text-stone-500">
    친구를 불러오는 중…
  </p>
);

export default function FriendsPage() {
  const { authUser, isAuthLoading } = useAuth();
  if (isAuthLoading) return loading;
  if (!authUser) return <p className="p-6 text-center">로그인 후 친구의 말씀을 볼 수 있습니다.</p>;
  return (
    <Suspense fallback={loading}>
      <FriendsContent key={authUser.id} user={authUser} />
    </Suspense>
  );
}

function FriendsContent({ user }: { user: AuthUser }) {
  const state = useFriends(user);
  const { list, friends, requests, navigate, posts } = state;
  const add = () => navigate(list, true);
  const main = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (main.current) main.current.scrollTop = 0;
  }, [list]);
  return (
    <div
      data-v2-friends
      className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100"
    >
      <div data-v2-standard-header className="shrink-0">
        <header className="flex items-center justify-between pb-1 pl-6 pr-4 pt-4">
          <h1 className="text-2xl font-extrabold tracking-tight">친구</h1>
          <div className="flex items-center">
            <button
              type="button"
              aria-label={`친구 추가 및 받은 요청 ${requests.length}건`}
              aria-haspopup="dialog"
              onClick={add}
              className="relative grid h-11 w-11 place-items-center rounded-full text-stone-600 dark:text-stone-300"
            >
              <UserRoundPlus size={22} strokeWidth={1.8} aria-hidden />
              {requests.length > 0 && (
                <span
                  aria-hidden
                  className="absolute right-0 top-0 min-w-4 rounded-full bg-rose-700 px-1 text-[10px] font-bold leading-4 text-white"
                >
                  {requests.length > 99 ? "99+" : requests.length}
                </span>
              )}
            </button>
            <NotificationBell />
          </div>
        </header>
        <div data-v2-tabs className="mx-4 flex border-b border-stone-200 dark:border-stone-800">
          {[false, true].map((toList) => (
            <button
              key={String(toList)}
              aria-pressed={toList === list}
              onClick={() => navigate(toList)}
              className={`min-h-12 flex-1 border-b-2 text-sm font-semibold ${toList === list ? "border-current" : "border-transparent text-stone-500 dark:text-stone-400"}`}
            >
              {toList ? `내 친구 ${friends.length}` : "말씀 피드"}
            </button>
          ))}
        </div>
      </div>
      <div
        data-v2-friends-content
        ref={main}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-8"
      >
        {state.isLoading ? (
          loading
        ) : state.loadError && (!list || !friends.length) ? (
          <div role="alert" className="py-10 text-center text-sm">
            친구 소식을 불러오지 못했습니다.
            <button className="mx-auto block min-h-11 font-bold" onClick={state.loadData}>
              다시 시도
            </button>
          </div>
        ) : !friends.length ? (
          <div data-v2-empty-state className="py-12 text-center text-sm">
            친구를 추가하면 이곳에서 서로의 말씀을 볼 수 있습니다.
            <button
              className="mx-auto mt-4 flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-5 font-semibold text-white"
              onClick={add}
            >
              <UserRoundPlus size={17} aria-hidden />
              {requests.length ? "받은 요청 보기" : "친구 추가"}
            </button>
          </div>
        ) : list ? (
          <FriendListWidget friends={friends} references={state.references} />
        ) : (
          <div className="flex flex-col gap-3">
            {!posts.length && !state.next && (
              <p className="py-12 text-center text-sm">아직 친구가 선택한 말씀이 없습니다.</p>
            )}
            {posts.map((item) => (
              <VersePost
                key={item.user_id + ":" + item.day_index}
                item={item}
                viewerId={user.id}
                onLike={() => state.handleLike(item)}
              />
            ))}
            {state.next && (
              <button
                disabled={state.loadingMore}
                onClick={state.loadMore}
                className="flex min-h-11 items-center justify-center gap-2 text-sm text-stone-600 dark:text-stone-400"
              >
                {state.loadingMore
                  ? "불러오는 중…"
                  : state.moreError
                    ? "이전 말씀 다시 불러오기"
                    : "이전 말씀 보기"}{" "}
                <ChevronDown size={16} aria-hidden />
              </button>
            )}
          </div>
        )}
        {state.likeError && !list && (
          <p
            role="alert"
            className="sticky bottom-0 rounded-xl bg-stone-800 p-3 text-center text-sm text-white"
          >
            아멘을 반영하지 못했습니다. 다시 시도해 주세요.
          </p>
        )}
      </div>
      {state.showDialog && <FriendSheet state={state} />}
    </div>
  );
}

function FriendSheet({ state }: { state: ReturnType<typeof useFriends> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => state.navigate(state.list);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="friend-add-title"
      className="fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 max-h-[85dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-0 text-stone-900 backdrop:bg-black/65 dark:bg-stone-900 dark:text-stone-100"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div data-v2-dialog-panel className="px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="friend-add-title" className="text-lg font-bold">
            친구 추가
          </h2>
          <button aria-label="친구 추가 닫기" className="grid h-11 w-11 place-items-center" onClick={close}>
            <X size={21} />
          </button>
        </div>
        <FriendSearchBox
          searchQuery={state.searchQuery}
          setSearchQuery={state.setSearchQuery}
          searchResults={state.searchResults}
          isSearching={state.isSearching}
          searched={state.searched}
          friends={state.friends}
          sentRequests={state.sentRequests}
          handleSearch={state.handleSearch}
          handleSendRequest={state.handleSendRequest}
        />
        <h3 className="mb-3 mt-4 text-sm font-bold">받은 요청 {state.requests.length}</h3>
        {state.isLoading ? (
          loading
        ) : (
          <FriendRequestList requests={state.requests} handleRespondRequest={state.handleRespondRequest} />
        )}
        <div data-v2-friend-actions className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={state.handleInvite}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-800 px-3 text-sm font-semibold text-white"
          >
            <Share2 size={16} />
            친구 초대
          </button>
          <button
            onClick={state.handleCopyNickname}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-stone-100 px-3 text-sm font-semibold dark:bg-stone-800"
          >
            <Copy size={16} />내 닉네임 복사
          </button>
        </div>
      </div>
    </dialog>
  );
}
