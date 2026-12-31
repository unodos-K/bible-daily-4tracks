import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Footprints, Heart, Share2 } from "lucide-react";
import LikeButton from "@/components/friends/LikeButton";
import MemoryTrainerModal from "@/components/MemoryTrainerModal";
import ShareModal from "@/components/ShareModal";
import type { AuthUser } from "@/lib/auth";
import { shareOneVerse } from "@/lib/share";
import { getVerseLikes, toggleLike, type VerseLikeData } from "@/lib/social";
import { updateMemorizeRecord, type OneVerseRecord } from "@/lib/storage";
import { dateLabel, noteLines, reference, verseText } from "./collection";

export function VerseSummary({ record, detail = false }: { record: OneVerseRecord; detail?: boolean }) {
  const { oneVerse: verse, readDate, dayIndex } = record;
  return (
    <>
      <span className="flex items-center gap-2 text-xs font-medium">
        <span className="opacity-75"><time dateTime={readDate}>{dateLabel(readDate)}</time> · Day {dayIndex}</span>
        <span className="ml-auto flex gap-2">
          {noteLines(verse).length > 0 && <Footprints aria-label="발자국 있음" role="img" size={16} className="text-sky-700 dark:text-sky-400" />}
          {verse.isMemorized && <Heart aria-label="마음새김 완료" role="img" size={16} fill="currentColor" className="text-amber-600 dark:text-amber-400" />}
        </span>
      </span>
      <span data-v2-scripture className={`block whitespace-pre-line break-keep font-serif font-medium leading-[1.85] [overflow-wrap:anywhere] ${detail ? "my-5 text-xl" : "my-2.5 text-lg"}`}>
        {verseText(verse)}
      </span>
      <span className="block text-sm font-bold text-sky-700 dark:text-sky-400">{reference(verse)}</span>
    </>
  );
}

export default function VerseDetail({ record, user }: { record: OneVerseRecord; user: AuthUser }) {
  const { dayIndex, oneVerse: verse } = record;
  const router = useRouter();
  const notes = noteLines(verse);
  const [modal, setModal] = useState<"share" | "memory" | null>(null);
  const [likes, setLikes] = useState<VerseLikeData | null>(null);
  const [likeBusy, setLikeBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getVerseLikes(user.id, dayIndex, user.id).then(data => {
      if (active) setLikes(data);
    }).catch(() => { if (active) setError("아멘을 불러오지 못했습니다."); });
    return () => { active = false; };
  }, [user.id, dayIndex]);

  async function onLike() {
    if (likeBusy) return;
    setLikeBusy(true);
    setError("");
    try {
      if (!await toggleLike(user.id, dayIndex, user.id)) throw new Error();
      setLikes(await getVerseLikes(user.id, dayIndex, user.id));
    } catch {
      setError("아멘을 업데이트하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setLikeBusy(false);
    }
  }

  async function complete(method?: "voice" | "writing") {
    try {
      await updateMemorizeRecord(dayIndex, true, verse, user.id, method);
    } catch {
      setError("마음새김을 저장하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setModal(null);
    }
  }

  const action = "flex min-h-16 flex-col items-center justify-center gap-2 rounded-xl text-xs font-semibold active:opacity-60";
  return (
    <article className="py-7">
      <VerseSummary record={record} detail />
      {notes.length > 0 && (
        <section data-v2-scripture-panel className="mt-6 space-y-2 rounded-xl bg-stone-100 p-4 text-sm leading-relaxed dark:bg-stone-900">
          <h2 className="flex items-center gap-2 font-bold text-sky-700 dark:text-sky-400"><Footprints size={16} />나의 발자국</h2>
          {notes.map((note, i) => <p key={i} className="whitespace-pre-wrap break-words">{note}</p>)}
        </section>
      )}
      <div className="my-4 flex min-h-11 items-center justify-end gap-2 text-sm">
        {likes && <>
          아멘
          <LikeButton
            viewerId={user.id}
            disabled={likeBusy}
            onLike={onLike}
            item={{
              user_id: user.id, name: user.name, avatar_url: user.avatar_url ?? "",
              day_index: dayIndex, read_date: record.readDate, completed_at: record.completedAt ?? "", one_verse: verse,
              like_count: likes.count, is_liked_by_me: likes.isLikedByMe, liked_by_users: likes.likers,
            }}
          />
        </>}
      </div>
      <div data-v2-record-actions className="grid grid-cols-4 gap-1 border-y border-stone-200 py-2 dark:border-stone-800">
        <button type="button" className={action} onClick={() => router.push(`/memo?day=${dayIndex}&mode=${notes.length ? "view" : "edit"}`)}>
          <Footprints size={20} />발자국
        </button>
        <button type="button" className={action} onClick={() => setModal("memory")}>
          <Heart size={20} />{verse.isMemorized ? "다시 새김" : "마음새김"}
        </button>
        <button type="button" className={action} onClick={() => setModal("share")}>
          <Share2 size={20} />나눔
        </button>
        <button type="button" className={action} onClick={() => router.push(`/read?day=${dayIndex}`)}>
          <BookOpen size={20} />본문 보기
        </button>
      </div>
      {error && <p role="alert" className="mt-4 text-sm">{error}</p>}
      {modal === "memory" && <MemoryTrainerModal oneVerse={verse} onClose={() => setModal(null)} onComplete={complete} />}
      {modal === "share" && (
        <ShareModal
          isOpen record={record} onClose={() => setModal(null)}
          onShare={items => shareOneVerse(record, (user.nickname || user.name).split("#")[0], items)}
        />
      )}
    </article>
  );
}
