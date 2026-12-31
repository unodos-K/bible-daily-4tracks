import { useState, useEffect, useRef, useCallback } from "react";
import {
  FriendProfile,
  FriendPost,
  FeedCursor,
  searchUsersByNickname,
  sendFriendRequest,
  getPendingRequests,
  respondToFriendRequest,
  getFriendsList,
  getFriendsFeed,
  getFriendReferences,
  toggleLike,
  getSentRequests,
  createInviteLink,
} from "@/lib/social";
import { useRouter, useSearchParams } from "next/navigation";
import type { AuthUser } from "@/lib/auth";

export function useFriends(authUser: AuthUser) {
  const userId = authUser.id;
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get("tab");
  const list = tab === "friends";
  const showDialog = tab === "requests" || tab === "search" || params.get("add") === "1";
  const navigate = (toList: boolean, add = false) => {
    const query = new URLSearchParams();
    if (toList) query.set("tab", "friends");
    if (add) query.set("add", "1");
    router.replace(query.toString() ? "/friends?" + query : "/friends", { scroll: false });
  };
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [requests, setRequests] = useState<Awaited<ReturnType<typeof getPendingRequests>>>([]);
  const [sentRequests, setSentRequests] = useState<string[]>([]);
  const [searchQuery, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FriendProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [posts, setPosts] = useState<FriendPost[]>([]);
  const [next, setNext] = useState<FeedCursor | null>(null);
  const [references, setReferences] = useState<Record<string, string> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [likeError, setLikeError] = useState(false);
  const generation = useRef(0);
  const searchVersion = useRef(0);
  const pendingLikes = useRef(new Set<string>());
  const responding = useRef(false);
  const sending = useRef(new Set<string>());

  const loadData = useCallback(async () => {
    const version = ++generation.current;
    setIsLoading(true);
    setLoadError(false);
    setMoreError(false);
    setLoadingMore(false);
    try {
      const [profiles, received, sent] = await Promise.all([
        getFriendsList(userId),
        getPendingRequests(userId),
        getSentRequests(userId),
      ]);
      if (version !== generation.current) return;
      setFriends(profiles);
      setReferences(null);
      setRequests(received);
      setSentRequests(sent);
      const page = await getFriendsFeed(profiles, userId);
      if (version !== generation.current) return;
      setPosts(page.items);
      setNext(page.next);
    } catch {
      if (version === generation.current) setLoadError(true);
    } finally {
      if (version === generation.current) setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    const requestVersion = generation;
    void loadData();
    return () => {
      requestVersion.current++;
    };
  }, [loadData]);

  useEffect(() => {
    if (!list || isLoading || references !== null) return;
    let active = true;
    const known: Record<string, string> = {};
    if (!loadError)
      for (const post of posts) {
        known[post.user_id] ??= post.one_verse.reference || "Day " + post.day_index;
      }
    const missing = friends.map((friend) => friend.id).filter((id) => !known[id]);
    getFriendReferences(missing)
      .then((rest) => {
        if (active) setReferences({ ...known, ...rest });
      })
      .catch(() => {
        if (active)
          setReferences(Object.fromEntries(friends.map((f) => [f.id, known[f.id] || "발자국 보기"])));
      });
    return () => {
      active = false;
    };
  }, [list, isLoading, friends, posts, references, loadError]);

  const loadMore = async () => {
    if (loadingMore || !next) return;
    const version = generation.current;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const page = await getFriendsFeed(friends, userId, next);
      if (generation.current !== version) return;
      setPosts((previous) =>
        previous.concat(
          page.items.filter(
            (post) =>
              !previous.some((other) => other.user_id === post.user_id && other.day_index === post.day_index),
          ),
        ),
      );
      setNext(page.next);
    } catch {
      if (generation.current === version) setMoreError(true);
    } finally {
      if (generation.current === version) setLoadingMore(false);
    }
  };

  const handleInvite = async () => {
    const origin = window.location.origin || process.env.NEXT_PUBLIC_BASE_URL || "";
    const inviteUrl = await createInviteLink(origin).catch(() => null);
    if (!inviteUrl) {
      alert("초대 링크를 만들지 못했습니다. 잠시 후 다시 시도해주세요.");
      return;
    }
    const shareData = {
      title: "One Verse",
      text: "매일 말씀을 읽고 내게 주신 한 구절을 암송하세요\\nOne Verse와 함께하는 통독과 마음새김",
      url: inviteUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.error("나눔 실패:", err);
      }
    } else if (typeof window !== "undefined" && window.Kakao) {
      window.Kakao.Share.sendDefault({
        objectType: "feed",
        content: {
          title: shareData.title,
          description: shareData.text,
          imageUrl:
            "https://images.unsplash.com/photo-1504052434569-70ad5836ab65?q=80&w=800&auto=format&fit=crop",
          link: {
            mobileWebUrl: inviteUrl,
            webUrl: inviteUrl,
          },
        },
        buttons: [
          {
            title: "함께 시작하기",
            link: {
              mobileWebUrl: inviteUrl,
              webUrl: inviteUrl,
            },
          },
        ],
      });
    } else {
      try {
        await navigator.clipboard.writeText(`${shareData.text}\\n${shareData.url}`);
        alert("초대 링크가 클립보드에 복사되었습니다!");
      } catch {
        alert("나눔 기능을 지원하지 않는 브라우저입니다.");
      }
    }
  };

  const handleCopyNickname = async () => {
    const nickname = (authUser.nickname || authUser.name).split("#")[0];
    const textToCopy = `One Verse에서 저와 함께 말씀 통독을 해요! 제 닉네임은 ${nickname}입니다. (친구 탭에서 검색해 주세요!)`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      alert("클립보드에 복사되었습니다!");
    } catch {
      alert("복사에 실패했습니다.");
    }
  };

  const setSearchQuery = (query: string) => {
    searchVersion.current++;
    setQuery(query);
    setSearched(false);
    setIsSearching(false);
    setSearchResults([]);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim() || isSearching) return;
    const version = ++searchVersion.current;
    setIsSearching(true);
    try {
      const results = await searchUsersByNickname(searchQuery, userId);
      if (version !== searchVersion.current) return;
      setSearchResults(results);
      setSearched(true);
    } catch {
      if (version === searchVersion.current) alert("검색하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      if (version === searchVersion.current) setIsSearching(false);
    }
  };

  const handleSendRequest = async (friendId: string) => {
    if (sending.current.has(friendId)) return;
    sending.current.add(friendId);
    const success = await sendFriendRequest(friendId, userId).catch(() => false);
    sending.current.delete(friendId);
    if (success) setSentRequests((previous) => [...previous, friendId]);
    else alert("친구 요청에 실패했거나 이미 요청을 보낸 사용자입니다.");
  };

  const handleRespondRequest = async (requesterId: string, accept: boolean) => {
    if (responding.current) return;
    responding.current = true;
    try {
      const success = await respondToFriendRequest(requesterId, accept, userId).catch(() => false);
      if (!success) return alert("처리에 실패했습니다.");
      window.dispatchEvent(new CustomEvent("friend_requests_updated"));
      if (accept) navigate(true);
      await loadData();
    } finally {
      responding.current = false;
    }
  };

  useEffect(() => {
    if (!likeError) return;
    const timer = setTimeout(() => setLikeError(false), 3500);
    return () => clearTimeout(timer);
  }, [likeError]);

  const handleLike = async (item: FriendPost) => {
    const key = item.user_id + ":" + item.day_index;
    if (pendingLikes.current.has(key)) return;
    pendingLikes.current.add(key);
    const version = generation.current;
    setLikeError(false);
    const replace = (value: FriendPost) =>
      setPosts((current) =>
        current.map((post) =>
          post.user_id === item.user_id && post.day_index === item.day_index ? value : post,
        ),
      );
    const users = (item.liked_by_users ?? []).filter((user) => user.id !== userId);
    if (!item.is_liked_by_me) users.push({ id: userId, name: authUser.name || "나" });
    replace({
      ...item,
      is_liked_by_me: !item.is_liked_by_me,
      liked_by_users: users,
      like_count: users.length,
    });
    const success = await toggleLike(item.user_id, item.day_index, userId).catch(() => false);
    pendingLikes.current.delete(key);
    if (!success && version === generation.current) {
      replace(item);
      setLikeError(true);
    }
  };

  return {
    list,
    showDialog,
    navigate,
    friends,
    requests,
    sentRequests,
    searchQuery,
    setSearchQuery,
    searched,
    searchResults,
    isSearching,
    posts,
    next,
    references,
    isLoading,
    loadError,
    moreError,
    loadingMore,
    loadData,
    loadMore,
    likeError,
    handleInvite,
    handleCopyNickname,
    handleSearch,
    handleSendRequest,
    handleRespondRequest,
    handleLike,
  };
}
