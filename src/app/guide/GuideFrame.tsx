import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export default function GuideFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl break-keep px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] text-ink">
      <header className="sticky top-0 z-10 -mx-5 grid grid-cols-[1fr_auto_1fr] items-center border-b border-line bg-canvas px-3 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <Link href="/home" replace className="inline-flex min-h-11 items-center gap-1 justify-self-start rounded-lg pr-2 text-sm font-medium text-action hover:bg-soft">
          <ChevronLeft size={20} aria-hidden />홈
        </Link>
        <h1 className="text-lg font-bold">{title}</h1>
      </header>
      {children}
    </div>
  );
}
