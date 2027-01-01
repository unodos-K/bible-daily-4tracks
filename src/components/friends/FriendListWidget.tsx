import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { FriendProfile, FriendPost } from "@/lib/social";
import LikeButton from "./LikeButton";
import AvatarImage from "@/components/AvatarImage";

const dateKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" });
const clock = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "numeric",
  minute: "2-digit",
});
function timestamp(iso: string) {
  const date = new Date(iso);
  const key = dateKey.format(date);
  const today = dateKey.format(new Date());
  if (key === today) return "오늘 " + clock.format(date);
  if (key === dateKey.format(Date.now() - 86400000)) return "어제 " + clock.format(date);
  return key.slice(0, 4) === today.slice(0, 4) ? key.slice(5).replace("-", ". ") : key.replaceAll("-", ". ");
}

function Profile({
  person,
  subtitle,
}: {
  person: Pick<FriendProfile, "nickname" | "name" | "avatar_url">;
  subtitle: React.ReactNode;
}) {
  const name = (person.nickname || person.name || "친구").split("#")[0];
  return (
    <>
      <span
        aria-hidden
        className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-soft font-semibold text-action"
      >
        {person.avatar_url ? (
          <AvatarImage src={person.avatar_url} size={40} alt="" className="h-full w-full object-cover" />
        ) : (
          Array.from(name)[0]
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{name}</span>
        <span className="block truncate text-xs font-normal text-muted">
          {subtitle}
        </span>
      </span>
    </>
  );
}

export default function FriendListWidget({
  friends,
  references,
}: {
  friends: FriendProfile[];
  references: Record<string, string> | null;
}) {
  return (
    <ul className="divide-y divide-line">
      {friends.map((friend) => (
        <li key={friend.id}>
          <Link href={`/friend/${friend.id}`} className="flex items-center gap-3 py-3.5 text-sm">
            <Profile
              person={friend}
              subtitle={references ? references[friend.id] || "공개된 One Verse가 없습니다." : "불러오는 중…"}
            />
            <ChevronRight size={18} aria-hidden className="text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function VersePost({
  item,
  viewerId,
  onLike,
}: {
  item: FriendPost;
  viewerId: string;
  onLike: () => Promise<void>;
}) {
  const href = `/friend/${item.user_id}`;
  return (
    <article
      data-v2-friend-card
      className="rounded-2xl border border-line bg-surface px-4 pb-1 pt-3"
    >
      <div className="flex items-center gap-2">
        <Link href={href} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-sm">
          <Profile
            person={item}
            subtitle={<time dateTime={item.completed_at}>{timestamp(item.completed_at)}</time>}
          />
        </Link>
        <span className="text-xs text-muted">Day {item.day_index}</span>
      </div>
      <blockquote
        data-v2-scripture
        className="mb-2 mt-3 whitespace-pre-line break-keep text-[17px] leading-[1.78] tracking-tight [overflow-wrap:anywhere]"
      >
        “{item.one_verse.displayText || item.one_verse.rawText}”
      </blockquote>
      <p className="mb-3 text-[13px] font-semibold text-action">
        {item.one_verse.reference}
      </p>
      <div className="flex flex-wrap items-center justify-between border-t border-line text-[13px] text-muted">
        <LikeButton item={item} onLike={onLike} viewerId={viewerId} feed />
        <Link href={href} className="flex min-h-11 items-center gap-1">
          말씀 보기 <ChevronRight aria-hidden size={16} />
        </Link>
      </div>
    </article>
  );
}
