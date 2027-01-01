import type { Metadata } from "next";
import Link from "next/link";
import {
  History, ArrowRight, BookMarked, CalendarDays, ChevronDown,
  Footprints, Heart, Highlighter, Settings, Smartphone, Users,
} from "lucide-react";
import GuideFrame from "./GuideFrame";

export const metadata: Metadata = { title: "사용 가이드 | One Verse" };

const steps = [
  ["오늘의 말씀을 읽어요", "홈에서 ‘오늘 본문 읽기’를 누르세요. 하루의 기준은 한국 시간 자정이에요."],
  ["한 구절을 골라요", "기억하고 싶은 구절을 누르면 ‘One Verse 지정’과 ‘Mark’가 나타나요."],
  ["통독을 완료해요", "‘One Verse 지정’을 누르면 구절이 저장되고 그날의 통독이 완료돼요."],
];

const questions = [
  {
    icon: History,
    title: "이전 통독 기록을 보거나 새로 시작하려면 어떻게 하나요?",
    answer: [
      "홈의 ‘나의 통독 여정’에서 ‘동행의 기록’을 누르세요. 기간을 선택하면 성경별 진도와 One Verse, Mark, 마음새김, 발자국을 볼 수 있어요. 교체하거나 해제한 구절도 여기에서 확인할 수 있어요.",
      "설정에서 ‘새로운 통독 시작하기’를 누르면 한국 시간으로 오늘부터 Day 1이 시작돼요. 작성 중인 발자국은 먼저 저장해 주세요. 이전 통독은 읽기 전용으로 보관되며 다시 이어서 읽을 수 없어요. 활동이 없는 기간은 보관하지 않아요.",
      "지난 기간의 더보기 메뉴에서 해당 기간의 기록을 삭제할 수 있어요. 해당 기간의 활동과 관련 알림은 복구할 수 없으며 현재 통독은 그대로 유지돼요.",
    ],
    link: ["/journey", "동행의 기록 보기"],
  },
  {
    icon: Highlighter,
    title: "Mark와 One Verse는 어떻게 다른가요?",
    answer: [
      "Mark는 다시 읽고 싶은 구절에 남기는 표시예요. 여러 구절에 표시할 수 있고, 말씀 뷰어 상단의 형광펜을 누르면 표시한 구절을 차례로 볼 수 있어요.",
      "One Verse는 하루에 한 구절만 고를 수 있어요. Mark를 남긴 구절을 One Verse로 지정해도 형광펜으로 찾아갈 수 있어요.",
    ],
  },
  {
    icon: CalendarDays,
    title: "놓친 날의 말씀은 어디서 읽나요?",
    answer: [
      "말씀 뷰어 상단의 Day를 누르고 ‘미완료’에서 읽을 날을 고르세요.",
      "홈의 그래프는 One Verse 선택 여부를 보여 줘요. 초록색은 선택한 날, 빨간색은 선택하지 않은 날, 회색은 아직 열리지 않은 날이에요. ‘선택하지 않은 날’을 펼치면 해당 본문으로 이동할 수 있어요.",
    ],
    link: ["/read", "말씀 뷰어 열기"],
  },
  {
    icon: BookMarked,
    title: "선택한 구절을 바꿀 수 있나요?",
    answer: [
      "같은 Day의 다른 구절을 누르고 ‘One Verse 변경’을 선택하세요. 두 구절을 비교한 뒤 ‘변경하기’를 누르면 돼요.",
      "기존 구절의 발자국과 마음새김 기록은 ‘동행의 기록’의 ‘교체·해제한 말씀’에 보관돼요. 지정만 해제해도 그날의 통독 완료 기록은 남아요.",
    ],
  },
  {
    icon: Heart,
    title: "마음새김은 어떻게 연습하나요?",
    answer: [
      "One Verse 탭에서 외울 구절을 고르고 ‘마음새김’을 누르세요. 속도를 고르면 예상 연습 시간이 보여요. 내 속도에 맞춰 연습하려면 ‘직접 넘기기’를 선택하세요.",
      "‘이전’과 ‘다음’으로 한 구간씩 이동할 수 있어요. 잠시 다른 앱을 열면 연습이 멈춰요. 화면을 닫아도 같은 기기에서 24시간 동안 연습과 쓰기 답안을 이어갈 수 있어요. 로그아웃하면 임시 기록은 지워져요.",
      "마음새김 상단에서 배경음악을 켜고 음량을 조절하세요. ‘고요한 숲’에서는 ‘숲길을 따라’, ‘따스한 서재’에서는 ‘은혜의 단비’, ‘새벽 바다’에서는 ‘바다 끝에서도’가 흘러요. 직접 넘기기와 쓰기 도전에서도 들을 수 있고, 낭독과 음성 도전 중에는 자동으로 멈춰요.",
      "이미 외웠다면 ‘바로 도전하기’를 누르세요. 음성 도전에서는 잠시 쉬었다가 이어 말해도 돼요. 마이크가 멈추면 ‘이어서 말하기’를 누르세요. 전체가 맞으면 자동으로 끝나요. 다 말해도 계속 듣고 있다면 ‘다 말했어요’를 눌러 채점하세요. 띄어쓰기와 문장부호는 달라도 괜찮아요. 음성 도전에서는 ‘바다 속으로’와 ‘바닷속으로’, ‘사십 일’과 ‘40일’처럼 일부 표기 차이를 허용해요. 조사와 부정 표현은 본문대로 말해 주세요. 일부만 다르면 해당 마디를 따로 연습할 수 있어요.",
      "힌트나 정답을 보거나 일부 마디만 맞히면 연습으로만 인정돼요. ‘전체 암송 도전하기’에서 도움 없이 처음부터 끝까지 맞히면 자동으로 저장돼요. 저장이 안 되면 ‘다시 저장’을 누르세요.",
    ],
    link: ["/one-verse", "내 One Verse 보기"],
  },
  {
    icon: Footprints,
    title: "발자국을 어떻게 남기고 나누나요?",
    answer: [
      "One Verse 탭에서 구절을 열고 ‘발자국’을 누르세요. 묵상, 기도, 감사, 적용 중 원하는 항목을 작성하고 저장하세요.",
      "카카오톡으로 보낼 때는 구절에서 ‘나눔’을 누르세요. 보낼 항목만 선택하고 순서를 정한 뒤 ‘카카오톡으로 나누기’를 누르면 돼요.",
    ],
    link: ["/one-verse", "내 One Verse 보기"],
  },
  {
    icon: Users,
    title: "친구와 어떻게 말씀을 나누나요?",
    answer: [
      "친구 탭 오른쪽 위의 친구 추가 아이콘을 누르세요. 닉네임으로 친구를 검색해 요청을 보내거나 ‘받은 요청’에서 수락할 수 있어요.",
      "서로 친구가 되면 ‘말씀 피드’에서 현재 통독 중 완료한 날의 One Verse를 볼 수 있어요. 발자국, Mark, 마음새김 기록은 친구에게 공개되지 않아요. 공감하는 말씀에 ‘아멘’을 눌러 보세요.",
    ],
    link: ["/friends", "친구 탭 열기"],
  },
  {
    icon: Settings,
    title: "글자 크기와 테마는 어디서 바꾸나요?",
    answer: [
      "홈 오른쪽 위의 톱니바퀴를 누르면 말씀 글자 크기와 화면 스타일을 바꿀 수 있어요. ‘고요한 숲’, ‘따스한 서재’, ‘새벽 바다’ 모두 라이트·다크 모드를 지원해요. 시스템 모드를 선택하면 기기 설정에 맞춰 바뀌어요.",
    ],
    link: ["/settings", "환경 설정 열기"],
  },
  {
    icon: Smartphone,
    title: "휴대폰 홈 화면에 어떻게 추가하나요?",
    answer: [
      "iPhone에서는 Safari로 One Verse를 열고 공유 메뉴에서 ‘홈 화면에 추가’를 선택하세요.",
      "Android에서는 Chrome 오른쪽 위 메뉴에서 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 선택하세요. 메뉴가 보이지 않으면 카카오톡 등에서 열었던 링크를 기본 브라우저에서 다시 열어 보세요.",
    ],
  },
];

export default function GuidePage() {
  return (
    <GuideFrame title="사용 가이드">

      <section className="mt-5 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-xl font-bold tracking-tight">첫 통독은 이렇게 시작해요</h2>
        <ol className="my-5 space-y-4">
          {steps.map(([title, description], i) => (
            <li key={title} className="flex gap-3">
              <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-soft text-sm font-bold text-action">{i + 1}</span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{description}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link href="/read" prefetch={false} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-action px-3 text-sm font-bold text-on-action hover:brightness-95">
          말씀 뷰어 열기 <ArrowRight size={17} aria-hidden />
        </Link>
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-bold">자주 묻는 질문</h2>
        <div className="divide-y divide-line">
          {questions.map(({ icon: Icon, title, answer, link }) => (
            <details key={title} className="group scroll-mt-[calc(5rem+env(safe-area-inset-top))]">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-4 text-[0.9375rem] font-semibold hover:text-action [&::-webkit-details-marker]:hidden">
                <Icon size={19} className="shrink-0 text-action" aria-hidden />
                {title}
                <ChevronDown size={18} className="ml-auto shrink-0 text-muted motion-safe:transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="space-y-3 pb-5 pl-8 text-sm leading-relaxed text-muted">
                {answer.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
                {link && (
                  <Link href={link[0]} prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-soft px-3 font-semibold text-action">
                    {link[1]} <ArrowRight size={15} aria-hidden />
                  </Link>
                )}
              </div>
            </details>
          ))}
        </div>
      </section>
    </GuideFrame>
  );
}
