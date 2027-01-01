import { kstIsoDate } from "@/lib/kst";
import { useState, useEffect, useRef } from "react";
import { 
  ReadingSettings, ReadRecordsMap, OneVerse, OneVerseCandidate, ShareableOneVerseRecord,
  fetchReadingSettings, fetchReadRecords, fetchOneVerseRecord,
  saveOneVerseSelection,
  saveReadingSettings, fetchOneVerseCandidates, saveOneVerseCandidate, removeOneVerseCandidate
} from "@/lib/storage";
import { getReadingAchievement, type ReadingAchievement } from "@/lib/readingAchievements";
import { useAuth } from "@/components/AuthProvider";
import { clampReadingDay, getMaxAllowedDay, getResumeDay } from "@/hooks/bible-reader/dayUtils";
import { getVerseLikes, toggleLike, type VerseLikeData } from "@/lib/social";

function syncReaderDay(day: number) {
  const url = new URL(window.location.href);
  if (url.searchParams.get("day") === String(day)) return;
  url.searchParams.set("day", String(day));
  try {
    window.history.replaceState(null, "", url);
  } catch {
    // A restricted webview may reject history changes. Keep the reader usable.
  }
}

export function useBibleReader() {
  const [isClient, setIsClient] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [verseError, setVerseError] = useState(false);
  const [markError, setMarkError] = useState(false);
  const [retryDay, setRetryDay] = useState(0);
  const { authUser, isAuthLoading } = useAuth();
  const readerUserId = authUser?.id;
  const isDataLoaded = !!readerUserId && loadedFor === readerUserId && !isAuthLoading;
  const [settings, setSettings] = useState<ReadingSettings | null>(null);
  const [records, setRecords] = useState<ReadRecordsMap>({});
  
  const maxAllowedDay = getMaxAllowedDay(settings, records);
  const [dayIndex, setDayIndex] = useState<number>(1);
  const [isDaySelectorOpen, setIsDaySelectorOpen] = useState(false);
  const [isCompletedDay, setIsCompletedDay] = useState(false);
  
  const [selectedVerse, setSelectedVerse] = useState<OneVerse | null>(null);
  const [confirmedVerse, setConfirmedVerse] = useState<OneVerse | null>(null);
  const [isVerseLoaded, setIsVerseLoaded] = useState(false);
  const [oneVerseCandidates, setOneVerseCandidates] = useState<OneVerseCandidate[] | null>(null);
  const markWrites = useRef(new Map<string, Promise<boolean>>());
  const [verseLikes, setVerseLikes] = useState<VerseLikeData | null>(null);
  const [isLikeBusy, setIsLikeBusy] = useState(false);
  const [achievement, setAchievement] = useState<ReadingAchievement | null>(null);
  const [isMemoryModalOpen, setIsMemoryModalOpen] = useState(false);
  
  const [showReselectModal, setShowReselectModal] = useState(false);
  const [pendingVerse, setPendingVerse] = useState<OneVerse | null>(null);
  const [isSelectionSaving, setIsSelectionSaving] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const selectionLock = useRef(false);
  const scope = useRef('');
  scope.current = `${readerUserId}:${dayIndex}`;
  useEffect(() => {
    setAchievement(null);
    setIsMemoryModalOpen(false);
    setPendingVerse(null);
    setShowReselectModal(false);
    setSelectionError(null);
  }, [readerUserId, dayIndex]);
  
  const [selectedRecordToShare, setSelectedRecordToShare] = useState<ShareableOneVerseRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const headerRef = useRef<HTMLElement>(null);
  const [headerHeight, setHeaderHeight] = useState<number>(64);

  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const showToast = (msg: string, duration = 3000) => {
    clearTimeout(toastTimer.current);
    setToastMessage(msg);
    toastTimer.current = setTimeout(() => setToastMessage(null), duration);
  };

  useEffect(() => {
    if (!headerRef.current) return;
    const updateHeight = () => {
      if (headerRef.current) {
        const height = headerRef.current.getBoundingClientRect().height;
        setHeaderHeight((currentHeight) => (
          Math.abs(currentHeight - height) < 0.01 ? currentHeight : height
        ));
      }
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(headerRef.current);
    window.addEventListener("resize", updateHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateHeight);
    };
  }, [isClient, isDataLoaded]);

  const handleSetDay = (newDay: number) => {
    if (selectionLock.current) return;
    const validDay = clampReadingDay(newDay);
    setIsDaySelectorOpen(false);
    if (validDay === dayIndex) return;

    const daysUntilOpen = validDay - getMaxAllowedDay(settings, records);
    if (daysUntilOpen > 0) {
      const when = daysUntilOpen === 1 ? "내일" : `${daysUntilOpen}일 뒤에`;
      showToast(`Day ${validDay} 본문은 ${when} 열려요.`);
      return;
    }

    syncReaderDay(validDay);
    setDayIndex(validDay);
    setSelectedVerse(null);
    setConfirmedVerse(null);
    setOneVerseCandidates(null);
    setToastMessage(null);
  };

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    setLoadedFor(null);
    setLoadFailed(false);
    setConfirmedVerse(null);
    setSelectedRecordToShare(null);
    if (isAuthLoading || !readerUserId) return;
    let isActive = true;
    const loadReader = async () => {
      let currentSettings = await fetchReadingSettings(readerUserId);
      if (!isActive) return;
      if (!currentSettings?.hasStarted) {
        await saveReadingSettings(kstIsoDate(), readerUserId);
        if (!isActive) return;
        currentSettings = await fetchReadingSettings(readerUserId);
        if (!currentSettings) throw new Error("READING_SETTINGS_UNAVAILABLE");
      }
      const currentRecords = await fetchReadRecords(readerUserId);
      if (!isActive) return;
      setSettings(currentSettings);
      setRecords(currentRecords);

      const maxAllowed = getMaxAllowedDay(currentSettings, currentRecords);
      const requestedDay = Number(new URLSearchParams(window.location.search).get("day"));
      const initialDay = Number.isInteger(requestedDay) && requestedDay >= 1
        ? Math.min(requestedDay, maxAllowed)
        : getResumeDay(readerUserId, currentSettings, currentRecords) ?? maxAllowed;
      setDayIndex(initialDay);
      setLoadedFor(readerUserId);
      if (readerUserId) syncReaderDay(initialDay);
    };

    void loadReader().catch(() => {
      if (isActive) setLoadFailed(true);
    });

    const handleRecordsUpdated = async () => {
      // The selection handler refreshes once itself to compare the two saved snapshots.
      if (!readerUserId || selectionLock.current) return;
      const r = await fetchReadRecords(readerUserId).catch(() => null);
      if (isActive && r && !selectionLock.current) setRecords(r);
    };
    window.addEventListener('records_updated', handleRecordsUpdated);
    return () => {
      isActive = false;
      window.removeEventListener('records_updated', handleRecordsUpdated);
    };
  }, [readerUserId, isAuthLoading, retry]);

  useEffect(() => {
    let isActive = true;
    setOneVerseCandidates(null);
    setMarkError(false);
    if (!readerUserId || !isDataLoaded) return;

    // Wait only for writes to this Day if the reader leaves and returns mid-save.
    const prefix = `${readerUserId}:${dayIndex}:`;
    const pending = Array.from(markWrites.current)
      .filter(([key]) => key.startsWith(prefix))
      .map(([, write]) => write);
    const loadMarks = async () => {
      if (pending.length) await Promise.allSettled(pending);
      if (!isActive) return;
      try {
        const candidates = await fetchOneVerseCandidates(dayIndex, readerUserId);
        if (isActive) setOneVerseCandidates(candidates);
      } catch {
        if (isActive) setMarkError(true);
      }
    };
    void loadMarks();

    return () => { isActive = false; };
  }, [readerUserId, dayIndex, isDataLoaded, retryDay]);

  useEffect(() => {
    let isActive = true;
    setVerseLikes(null);
    if (!readerUserId || !confirmedVerse || !isDataLoaded) return () => { isActive = false; };

    void getVerseLikes(readerUserId, dayIndex, readerUserId)
      .then((likes) => { if (isActive) setVerseLikes(likes); })
      .catch((error: unknown) => console.error("Failed to load One Verse amens:", error));
    return () => { isActive = false; };
  }, [readerUserId, dayIndex, confirmedVerse, isDataLoaded]);

  useEffect(() => {
    if (isClient && settings?.hasStarted) {
      const record = records[dayIndex];
      setIsCompletedDay(Boolean(record));
      setSelectedVerse(null);
    }
  }, [isClient, dayIndex, settings, records]);

  // `fetchReadRecords` intentionally contains completed records only. Final One
  // Verse drafts must be restored separately so they remain visible before a
  // Day is completed and after returning to the reader.
  useEffect(() => {
    let isActive = true;
    setIsVerseLoaded(false);
    setVerseError(false);

    if (!readerUserId || !isDataLoaded) {
      setConfirmedVerse(null);
      return () => { isActive = false; };
    }

    setConfirmedVerse(null);
    void fetchOneVerseRecord(dayIndex, readerUserId)
      .then((record) => {
        if (isActive) {
          setConfirmedVerse(record?.oneVerse ?? null);
          setIsVerseLoaded(true);
        }
      })
      .catch((error: unknown) => {
        console.error("Failed to restore One Verse:", error);
        if (isActive) {
          setConfirmedVerse(null);
          setVerseError(true);
        }
      });

    return () => { isActive = false; };
  }, [readerUserId, dayIndex, isDataLoaded, retryDay]);

  const handleVerseClick = async (trackType: string, book: string, chapter: number, verse: number, rawText: string, displayText: string, chunks: string[]) => {
    if (selectionLock.current) return;
    const verseObj = {
      trackType, book, chapter, verse, rawText, displayText, chunks,
      reference: `${book} ${chapter}:${verse}`
    };

    const isSelected = selectedVerse?.book === book && selectedVerse?.chapter === chapter && selectedVerse?.verse === verse;
    if (isSelected) {
      setSelectedVerse(null);
    } else {
      setSelectedVerse(verseObj);
    }
  };

  const isSameVerse = (left: OneVerse, right: OneVerse) =>
    left.book === right.book && left.chapter === right.chapter && left.verse === right.verse;

  const handleToggleCandidate = async (verse: OneVerse, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!readerUserId) return;
    if (!oneVerseCandidates) {
      showToast("Mark 목록을 확인한 뒤 다시 시도해 주세요.");
      return;
    }

    const operationScope = scope.current;
    const key = `${operationScope}:${verse.book}:${verse.chapter}:${verse.verse}`;
    if (markWrites.current.has(key)) return;

    const isCandidate = oneVerseCandidates.some(candidate => isSameVerse(candidate, verse));
    const write = isCandidate ? removeOneVerseCandidate : saveOneVerseCandidate;
    const request = write(dayIndex, verse, readerUserId, settings?.journeyId);
    markWrites.current.set(key, request);
    try {
      const success = await request.catch(() => false);
      if (scope.current !== operationScope) return;
      if (!success) {
        showToast(isCandidate ? "마킹 해제에 실패했습니다." : "마킹 저장에 실패했습니다.");
        return;
      }
      setOneVerseCandidates(current => {
        if (!current) return null;
        const other = current.filter(candidate => !isSameVerse(candidate, verse));
        return isCandidate ? other : [...other, verse];
      });
      setSelectedVerse(current => current && isSameVerse(current, verse) ? null : current);
      showToast(`${isCandidate ? "Mark 해제" : "Mark 추가"} · ${verse.reference}`, 1700);
    } finally {
      markWrites.current.delete(key);
    }
  };

  const handleConfirmVerse = (verse: OneVerse, e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectionLock.current) return;
    if (!isVerseLoaded) {
      showToast("기존 One Verse를 확인 중입니다. 불러오기가 실패했다면 새로고침해 주세요.");
      return;
    }
    if (confirmedVerse && isSameVerse(confirmedVerse, verse)) return;
    setSelectionError(null);
    if (confirmedVerse) setPendingVerse(verse);
    else void persistSelection(verse);
  };

  const persistSelection = async (verse: OneVerse | null) => {
    if (selectionLock.current) return;
    if (!readerUserId) {
      setSelectionError("로그인 후 다시 시도해 주세요.");
      return;
    }
    const reportFailure = (msg: string) => {
      if (confirmedVerse || !verse) setSelectionError(msg);
      else showToast(msg);
    };
    const operationScope = scope.current;
    selectionLock.current = true;
    setIsSelectionSaving(true);
    setSelectionError(null);
    try {
      const result = await saveOneVerseSelection(dayIndex, verse, confirmedVerse, readerUserId, settings?.journeyId);
      if (scope.current !== operationScope) return;
      if (!result) {
        reportFailure("저장하지 못했습니다. 다른 화면에서 기록이 변경되었다면 새로고침 후 다시 시도해 주세요.");
        return;
      }
      setSelectedVerse(null);
      setPendingVerse(null);
      setShowReselectModal(false);
      if (verse) setIsCompletedDay(true);
      setToastMessage(null);
      // A failed refresh or celebration must never turn a committed write into a failed save.
      const refreshed = await fetchReadRecords(readerUserId).catch(() => null);
      if (scope.current !== operationScope) return;
      if (refreshed) setRecords(refreshed);
      // Use the server selection version even for the celebration's direct trainer.
      const selected = refreshed ? refreshed[dayIndex]
        : verse ? await fetchOneVerseRecord(dayIndex, readerUserId).catch(() => ({ oneVerse: verse })) : null;
      if (scope.current !== operationScope) return;
      setConfirmedVerse(selected?.oneVerse ?? null);
      // The write checks the previous verse against the server. Only an empty slot on a
      // completed Day qualifies for replay, not a direct replacement.
      const reselected = !result.firstCompletion && !confirmedVerse && !!verse;
      if (!verse || (!result.firstCompletion && !reselected)) {
        showToast(verse ? "One Verse를 저장했어요." : "One Verse 지정을 해제했어요.");
        return;
      }
      const savedVerse = refreshed?.[dayIndex]?.oneVerse;
      const award = refreshed && savedVerse && isSameVerse(verse, savedVerse)
        ? await getReadingAchievement(records, refreshed, dayIndex, reselected).catch(() => null)
        : null;
      if (scope.current !== operationScope) return;
      if (award) setAchievement(award);
      else showToast(reselected ? "One Verse를 다시 지정했어요!" : `One Verse 저장 · Day ${dayIndex} 통독 완료`);
    } catch {
      if (scope.current === operationScope) reportFailure("저장에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      selectionLock.current = false;
      setIsSelectionSaving(false);
    }
  };
  const handleSaveSelection = () => pendingVerse ? persistSelection(pendingVerse) : Promise.resolve();


  const handleRequestReselect = () => {
    if (selectionLock.current) return;
    setSelectionError(null);
    setShowReselectModal(true);
  };

  const handleToggleLike = async () => {
    if (!readerUserId || !confirmedVerse || !isCompletedDay || isLikeBusy || !verseLikes) return;
    const previous = verseLikes;
    const isLiked = !previous.isLikedByMe;
    const currentUser = authUser?.nickname || authUser?.name || '나';
    setIsLikeBusy(true);
    setVerseLikes({
      count: previous.count + (isLiked ? 1 : -1),
      isLikedByMe: isLiked,
      likers: isLiked
        ? [...previous.likers, { id: readerUserId, name: currentUser }]
        : previous.likers.filter((liker) => liker.id !== readerUserId),
    });
    const success = await toggleLike(readerUserId, dayIndex, readerUserId);
    if (!success) {
      setVerseLikes(previous);
      showToast("아멘 처리에 실패했어요. 잠시 후 다시 시도해 주세요.");
    }
    setIsLikeBusy(false);
  };

  const handleConfirmReselect = async () => {
    await persistSelection(null);
  };

  const handleMemoryComplete = (saved: OneVerse) => {
    setConfirmedVerse(saved);
    setRecords(current => current[dayIndex]
      ? { ...current, [dayIndex]: { ...current[dayIndex], oneVerse: saved } }
      : current);
  };

  useEffect(() => {
    const isAnyModalOpen = !!achievement || showReselectModal || !!pendingVerse || isMemoryModalOpen;
    if (isAnyModalOpen) document.body.classList.add('modal-open');
    else document.body.classList.remove('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, [achievement, showReselectModal, pendingVerse, isMemoryModalOpen]);

  return {
    isClient,
    achievement,
    setAchievement,
    pendingVerse,
    setPendingVerse,
    isSelectionSaving,
    selectionError,
    handleSaveSelection,
    authUser,
    settings,
    records,
    dayIndex,
    setDayIndex,
    isDaySelectorOpen,
    setIsDaySelectorOpen,
    isCompletedDay,
    selectedVerse,
    setSelectedVerse,
    confirmedVerse,
    setConfirmedVerse,
    oneVerseCandidates: oneVerseCandidates ?? [],
    verseLikes,
    isLikeBusy,
    isMemoryModalOpen,
    setIsMemoryModalOpen,
    showReselectModal,
    setShowReselectModal,
    selectedRecordToShare,
    setSelectedRecordToShare,
    toastMessage,
    showToast,
    headerRef,
    headerHeight,
    isDataLoaded, isAuthLoading, loadFailed,
    reloadReader: () => setRetry(n => n + 1),
    dayError: verseError || markError,
    reloadDay: () => setRetryDay(n => n + 1),
    handleSetDay,
    handleVerseClick,
    handleToggleCandidate,
    handleConfirmVerse,
    handleRequestReselect,
    handleConfirmReselect,
    handleToggleLike,
    handleMemoryComplete,
    maxAllowedDay,
  };
}
