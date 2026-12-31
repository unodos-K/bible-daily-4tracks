import type { ReadingAchievement } from "@/lib/readingAchievements";
import { createCelebrationArt } from "./celebrationArt";

// Only these three values can enter the image. Do not export verse text or private notes.
export function finishDetails(result: ReadingAchievement, startDate?: string) {
  const start =
    startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate) && startDate <= result.endDate
      ? startDate
      : result.firstDate;
  return { start, end: result.endDate, collected: result.collected };
}
export type FinishDetails = ReturnType<typeof finishDetails>;

export async function createFinishCard(details: FinishDetails): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(3, 3);
  const glow = ctx.createRadialGradient(180, 130, 20, 180, 130, 310);
  glow.addColorStop(0, "#39270f");
  glow.addColorStop(0.65, "#19140e");
  glow.addColorStop(1, "#110e0b");
  const art = createCelebrationArt(ctx, 4, false);
  art.draw(art.duration, 360, 450, 91);
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 360, 450);
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "#886638";
  ctx.lineWidth = 0.65;
  ctx.strokeRect(13, 13, 334, 424);
  ctx.textAlign = "center";
  const text = (s: string, y: number, size: number, color: string, weight = 500) => {
    ctx.font =
      weight +
      " " +
      size +
      'px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(s, 180, y, 310);
  };
  text("O N E   V E R S E", 46, 11, "#ffdda1", 650);
  text("할렐루야!", 106, 17, "#ffdf9f", 700);
  text("성경 66권 완독", 254, 32, "#ffe4ac", 750);
  text("창세기부터 요한계시록까지", 284, 15, "#fff4e1");
  text("1,189장   ·   31,081절", 308, 14, "#d9c7a8");
  ctx.fillStyle = "#785932";
  ctx.fillRect(68, 331, 224, 0.6);
  text("통독 기간", 356, 12, "#d9c7a8");
  text(
    details.start.replaceAll("-", ".") + "   —   " + details.end.replaceAll("-", "."),
    381,
    16,
    "#fff4de",
    600,
  );
  text("수집한 One Verse  " + details.collected + "개", 411, 14, "#ffda8d", 600);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((file) => (file ? resolve(file) : reject(new Error("PNG unavailable"))), "image/png");
  });
  return new File([blob], "OneVerse-" + details.end + ".png", { type: "image/png" });
}

export function downloadFinishCard(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // WebKit may start reading the blob after the click handler returns.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
