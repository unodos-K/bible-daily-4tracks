import { celebrationColors, createConfetti } from "./celebrationConfetti";
import type { celebrationLevel } from "@/lib/readingAchievements";

type Level = ReturnType<typeof celebrationLevel>;
type Star = { x: number; y: number; s: number; k: number };
const durations = [1500, 2500, 3500, 5000];

// Draw in logical pixels so the still frame also works on the high-resolution PNG.
export function createCelebrationArt(ctx: CanvasRenderingContext2D, tier: Level, colors = celebrationColors.classic) {
  const level = tier - 1;
  let seed = 321 + level,
    scale = 1;
  const stars: Star[] = [];
  const tau = 2 * Math.PI,
    clamp = (x: number) => Math.min(1, Math.max(0, x)),
    ease = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function sparkle(x: number, y: number, r: number, color: string, opacity: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = clamp(opacity);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0.11 * r, -0.13 * r, 0.77 * r, 0);
    ctx.quadraticCurveTo(0.11 * r, 0.13 * r, 0, r);
    ctx.quadraticCurveTo(-0.11 * r, 0.13 * r, -0.77 * r, 0);
    ctx.quadraticCurveTo(-0.11 * r, -0.13 * r, 0, -r);
    ctx.fill();
    ctx.restore();
  }
  function glow(x: number, y: number, r: number, rgb: string, strength: number) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "rgba(" + rgb + "," + strength + ")");
    gradient.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function book(t: number, width: number, cy: number) {
    const themed = level === 0;
    const p = ease((t - 40) / 670);
    ctx.save();
    ctx.translate(width / 2, cy + 74 + (1 - p) * 9);
    const unit = scale * (level === 3 ? 1.15 : 1) * (0.91 + 0.09 * p);
    ctx.scale(unit, unit);
    glow(0, -18, 92, themed ? colors.glow : "250,178,60", 0.13);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    function sheet(s: number, y: number, extension: number, bg: string | CanvasGradient, edge: string) {
      ctx.save();
      ctx.translate(0, y);
      ctx.scale(s, 1);
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(16, -32, 41, -35, 66 + extension, -27);
      ctx.lineTo(79 + extension, 11);
      ctx.bezierCurveTo(54, 5, 24, 5, 0, 19);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.restore();
    }
    for (const s of [-1, 1]) {
      sheet(s, 9, 4, themed ? colors.cover : "#623a14", themed ? colors.sparks[2] : "#ddb36a");
      for (let j = 7; j > 0; j -= 2) sheet(s, j, 0, "#c69e65", "#85643e");
      const g = ctx.createLinearGradient(0, 0, s * 76, 0);
      g.addColorStop(0, "#bca17b");
      g.addColorStop(0.22, "#ffefd0");
      g.addColorStop(0.55, "#fff7e7");
      g.addColorStop(1, "#ebd4ae");
      sheet(s, 0, 0, g, "#fff0c5");
      ctx.save();
      ctx.scale(s, 1);
      ctx.strokeStyle = "#ab8b6177";
      ctx.lineWidth = 0.95;
      for (let j = 0; j < 6; j++) {
        ctx.beginPath();
        ctx.moveTo(9, -14 + j * 4.5);
        ctx.quadraticCurveTo(33, -26 + j * 4.6, 57 + j * 1.3, -22 + j * 4.7);
        ctx.stroke();
      }
      ctx.restore();
    }
    const q = clamp((t - 85) / 680);
    if (q > 0 && q < 1) {
      const turn = Math.cos(q * Math.PI),
        lift = Math.sin(q * Math.PI);
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(22 * turn, -33 - lift * 21, 52 * turn, -37 - lift * 45, 66 * turn, -27 - lift * 49);
      ctx.lineTo(79 * turn, 11 - lift * 50);
      ctx.quadraticCurveTo(33 * turn, -4 - lift * 38, 0, 19);
      ctx.closePath();
      ctx.fillStyle = turn > 0 ? "#fff8ea" : "#f1dcb9";
      ctx.fill();
      ctx.strokeStyle = "#f5cd8a";
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(17, 11);
    ctx.lineTo(25, 9);
    ctx.lineTo(27, 34);
    ctx.lineTo(22, 30);
    ctx.lineTo(18, 36);
    ctx.closePath();
    ctx.fillStyle = themed ? colors.sparks[3] : "#d58e34";
    ctx.fill();
    ctx.restore();
  }
  function prepare() {
    for (let n = 0; n < [8, 14, 25, 54][level]; n++) {
      const a = random() * tau,
        r = 40 + random() * (level === 3 ? 146 : 100);
      stars.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r * 0.55 + 12,
        s: 1.4 + random() * 4,
        k: random() * tau,
      });
    }
  }
  function draw(t: number, width: number, height: number, cy: number) {
    scale = Math.min(1, width / 350);
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, cy);
    ctx.scale(scale, scale);
    const gold = level > 0;
    if (level >= 2) {
      ctx.save();
      ctx.rotate(0.00014 * Math.min(t, 3200));
      const rays = ctx.createRadialGradient(0, 0, 22, 0, 0, level === 3 ? 166 : 104);
      rays.addColorStop(0, level === 3 ? "#ffda795c" : "#ffda7930");
      rays.addColorStop(1, "#ffda7900");
      ctx.fillStyle = rays;
      for (let i = 0; i < 48; i++) {
        ctx.rotate(tau / 48);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(175, -(i % 3 ? 2 : 7));
        ctx.lineTo(175, 3);
        ctx.fill();
      }
      ctx.restore();
    }
    const pulse = Math.sin(Math.PI * clamp((t - 150) / 980));
    glow(0, 10, 75 + pulse * 45, gold ? "245,175,50" : colors.glow, 0.1 + pulse * 0.18);
    for (const s of stars) {
      const light = 0.5 + 0.5 * Math.sin(s.k + t * 0.005);
      sparkle(
        s.x,
        s.y + 6 * (1 - ease(t / 800)),
        s.s * (0.64 + 0.55 * light),
        gold ? "#ffe0a0" : colors.sparks[0],
        0.35 + 0.57 * light,
      );
    }
    ctx.restore();
    book(t, width, cy);
  }

  prepare();
  return { draw, duration: durations[level] };
}

export function playCelebration(
  canvas: HTMLCanvasElement,
  sky: HTMLCanvasElement,
  panel: HTMLElement,
  tier: Level,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const fx = sky.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const theme = document.documentElement.dataset.uiVersion;
  const colors = tier !== 4 && (theme === "new" || theme === "dawn")
    ? celebrationColors[theme]
    : celebrationColors.classic;
  const art = createCelebrationArt(ctx, tier, colors);
  let frame = 0,
    elapsed = 0;
  let drawSky: ReturnType<typeof createConfetti> | undefined;
  let width = 0,
    height = 0,
    skyWidth = 0,
    skyHeight = 0;
  let bounds: Parameters<ReturnType<typeof createConfetti>>[3];
  function measure() {
    const card = panel.getBoundingClientRect();
    const origin = sky.getBoundingClientRect();
    const book = canvas.getBoundingClientRect();
    bounds = {
      left: card.left - origin.left,
      right: card.right - origin.left,
      top: card.top - origin.top,
      bottom: card.bottom - origin.top,
      artTop: book.top - origin.top,
      artBottom: book.top - origin.top + book.height * 0.73,
    };
  }
  function render() {
    art.draw(elapsed, width, height, 65);
    if (skyWidth && skyHeight) drawSky?.(elapsed, skyWidth, skyHeight, bounds);
  }
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    skyWidth = sky.clientWidth;
    skyHeight = sky.clientHeight;
    // Limit the second canvas to two megapixels on large or high-DPI displays.
    const ratio = Math.min(dpr, Math.sqrt(2_000_000 / Math.max(1, skyWidth * skyHeight)));
    sky.width = drawSky ? Math.round(skyWidth * ratio) : 0;
    sky.height = drawSky ? Math.round(skyHeight * ratio) : 0;
    fx?.setTransform(ratio, 0, 0, ratio, 0, 0);
    measure();
    render();
  }
  function start() {
    cancelAnimationFrame(frame);
    drawSky = fx && !reduce.matches ? createConfetti(fx, tier, art.duration, colors) : undefined;
    const startTime = performance.now();
    elapsed = reduce.matches ? art.duration : 0;
    resize();
    function tick(time: number) {
      elapsed = Math.min(art.duration, Math.max(0, time - startTime));
      render();
      if (elapsed < art.duration) frame = requestAnimationFrame(tick);
    }
    if (!reduce.matches) frame = requestAnimationFrame(tick);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(sky);
  observer.observe(panel);
  panel.addEventListener("scroll", measure, { passive: true });
  reduce.addEventListener?.("change", start);
  start();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    panel.removeEventListener("scroll", measure);
    reduce.removeEventListener?.("change", start);
  };
}
