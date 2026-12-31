import { redirect } from "next/navigation";

// Preserve bookmarked dates and links from older notifications and installed PWAs.
export default function LegacyMyPage({ searchParams }: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const { day, date, action } = searchParams;
  const params = new URLSearchParams();
  if (typeof day === "string" && /^\d{1,3}$/.test(day) && +day >= 1 && +day <= 365) params.set("day", day);
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) params.set("date", date);
  if (action === "add-footprint") params.set("action", action);
  redirect(params.size ? `/one-verse?${params}` : "/one-verse");
}
