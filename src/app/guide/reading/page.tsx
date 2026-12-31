import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import GuideFrame from "../GuideFrame";

export const metadata: Metadata = { title: "성경 읽기 방식 | One Verse" };

const firstDay = [
  ["구약", "창세기 1~2장", "하나님께서 말씀으로 세상을 지으세요."],
  ["신약", "마태복음 1장", "예수님의 탄생 이야기에서 ‘하나님이 우리와 함께 계시다’는 뜻의 임마누엘을 만나요."],
  ["시편", "시편 1편", "시냇가에 심은 나무를 떠올리며 말씀을 묵상하는 기쁨을 노래해요."],
  ["잠언", "잠언 1장 1~5절", "지혜로운 사람도 귀 기울여 듣고 더 배운다는 가르침을 마음에 담아요."],
];

export default function ReadingGuidePage() {
  return (
    <GuideFrame title="성경 읽기 방식">
      <article className="space-y-8 pt-7 text-base leading-relaxed">
        <header className="space-y-4">
          <h2 className="text-2xl font-bold leading-snug tracking-tight">
            하루 네 본문,<br />
            <span className="text-action">한 분 하나님의 말씀</span>
          </h2>
          <p>
            One Verse에서는 매일 <strong>구약, 신약, 시편, 잠언</strong>을 조금씩 읽어요.
            하루 분량을 차근차근 읽어 가면 <strong>1년 만에 성경 66권을 통독</strong>할 수 있어요.
          </p>
        </header>

        <section className="rounded-2xl border border-line bg-surface px-5 py-1">
          <h3 className="pt-4 text-lg font-bold">첫날에는 이렇게 읽어요</h3>
          <dl className="divide-y divide-line">
            {firstDay.map(([track, passage, description]) => (
              <div key={track} className="py-4">
                <dt className="flex items-center gap-2 font-semibold">
                  <span className="shrink-0 rounded-md bg-soft px-2 py-1 text-xs text-action">{track}</span>
                  {passage}
                </dt>
                <dd className="mt-1.5 text-[0.9375rem] text-muted">{description}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="space-y-4">
          <h3 className="text-xl font-bold tracking-tight">약속이 나의 기도가 될 때</h3>
          <p>
            95일차에는 요단강을 앞에 둔 여호수아의 이야기를 읽어요.
            하나님께서는 모세와 함께하셨던 것처럼 여호수아와도 함께하겠다고 약속하세요.
            <span className="whitespace-nowrap text-sm text-muted"> (여호수아 3장 7절)</span>
          </p>
          <p>그날 시편을 펼치면 이런 고백이 들려와요.</p>
          <figure className="border-l-2 border-action pl-4">
            <blockquote data-v2-scripture className="text-lg font-semibold leading-relaxed">
              “만군의 주님이 우리와 함께 계신다. 야곱의 하나님이 우리의 피난처시다.”
            </blockquote>
            <figcaption className="mt-2 text-sm text-muted">시편 46편 11절</figcaption>
          </figure>
          <p>
            여호수아에게 주신 약속이 시편에서는 ‘우리’의 고백이 돼요.
            내일을 걱정하며 이 두 본문을 읽는 날에는 이런 기도가 나올지도 몰라요.
          </p>
          <p className="font-semibold text-action">
            “주님, 내일이 두렵습니다. 오늘도 저와 함께 계신 주님을 믿고 한 걸음 내딛게 해 주세요.”
          </p>
          <p>
            성경을 기록한 사람도, 그들이 살았던 시대도 달라요.
            그런데 여호수아와 함께하신 하나님을 시편의 노래에서 다시 만나요.
            이런 순간이 쌓이며 <strong>성경 전체가 한 분 하나님의 말씀</strong>이라는 사실을 깨닫게 돼요.
          </p>
        </section>

        <section className="space-y-4 border-t border-line pt-6">
          <h3 className="text-xl font-bold tracking-tight">오늘의 한 구절</h3>
          <p>
            매일 네 본문에서 같은 주제를 찾으려고 애쓰지 않아도 괜찮아요.
            다 읽은 뒤 잠시 멈추고 스스로에게 물어보세요.
          </p>
          <p className="font-semibold text-action">“오늘 말씀에서 나는 어떤 하나님을 만났나요?”</p>
          <p>다시 읽고 싶은 한 구절을 오늘의 <span className="whitespace-nowrap">One Verse로</span> 골라 보세요.</p>
          <Link href="/read" prefetch={false} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-action px-3 text-sm font-bold text-on-action hover:brightness-95">
            말씀 뷰어 열기 <ArrowRight size={17} aria-hidden />
          </Link>
        </section>
      </article>
    </GuideFrame>
  );
}
