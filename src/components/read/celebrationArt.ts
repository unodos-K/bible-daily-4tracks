import type { celebrationLevel } from "@/lib/readingAchievements";

type Level = ReturnType<typeof celebrationLevel>;
type Star = { x: number; y: number; s: number; k: number };
type Particle = {
  x: number;
  y: number;
  delay: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  confetti: boolean;
  life: number;
  rot: number;
  spin: number;
};
const durations = [1550, 2350, 3050, 4900];

// Draw in logical pixels so the still frame also works on the high-resolution PNG.
export function createCelebrationArt(ctx: CanvasRenderingContext2D, tier: Level, motion: boolean) {
  const level = tier - 1;
  let seed = 321 + level,
    scale = 1;
  const particles: Particle[] = [],
    stars: Star[] = [];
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
    const mint = level === 0;
    const p = ease((t - 40) / 670);
    ctx.save();
    ctx.translate(width / 2, cy + 74 + (1 - p) * 9);
    const unit = scale * (level === 3 ? 1.15 : 1) * (0.91 + 0.09 * p);
    ctx.scale(unit, unit);
    glow(0, -18, 92, mint ? "82,228,186" : "250,178,60", 0.13);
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
      sheet(s, 9, 4, mint ? "#155543" : "#623a14", mint ? "#8deac2" : "#ddb36a");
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
    ctx.fillStyle = mint ? "#44b993" : "#d58e34";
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
    function burst(
      x: number,
      y: number,
      delay: number,
      count: number,
      power: number,
      confetti = false,
      mint = false,
    ) {
      const colors = mint
        ? ["#84efcc", "#f6c567", "#fff3ce", "#54bd9c"]
        : ["#fff4b9", "#ffd266", "#e79b34", "#fffbe3"];
      for (let n = 0; n < count; n++) {
        const a = confetti
          ? (x < 0 ? -0.97 : -2.17) + (random() - 0.5) * 1.55
          : (tau * (n + random())) / count;
        const v = power * (0.44 + random() * 0.6);
        particles.push({
          x,
          y,
          delay: delay + random() * 55,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          color: colors[n % 4],
          size: confetti ? 2 + random() * 3.5 : 1 + random() * 1.36,
          confetti,
          life: confetti ? 940 + random() * 560 : 750 + random() * 620,
          rot: random() * tau,
          spin: random() * 11 + 4,
        });
      }
    }
    if (!motion) return;
    if (level === 1) {
      burst(-155, 67, 320, 31, 271, true, true);
      burst(155, 67, 460, 31, 271, true, true);
    }
    if (level === 2) {
      burst(-103, 4, 255, 39, 153);
      burst(106, 16, 525, 42, 149);
      burst(0, -12, 985, 58, 177);
      burst(-150, 86, 1080, 20, 264, true);
      burst(150, 86, 1150, 20, 264, true);
    }
    if (level === 3) {
      burst(0, 0, 260, 72, 230);
      burst(-120, 30, 655, 47, 174);
      burst(119, 0, 920, 45, 175);
      burst(-169, 150, 1190, 49, 388, true, true);
      burst(169, 150, 1290, 49, 390, true, true);
      burst(-83, -15, 1770, 57, 194);
      burst(90, 12, 2080, 52, 192);
      burst(0, 22, 2660, 80, 268);
      burst(-157, 84, 2930, 31, 265, true);
      burst(157, 84, 3020, 31, 265, true);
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
    glow(0, 10, 75 + pulse * 45, gold ? "245,175,50" : "66,215,169", 0.1 + pulse * 0.18);
    for (const s of stars) {
      const light = 0.5 + 0.5 * Math.sin(s.k + t * 0.005);
      sparkle(
        s.x,
        s.y + 6 * (1 - ease(t / 800)),
        s.s * (0.64 + 0.55 * light),
        gold ? "#ffe0a0" : "#9bf6d6",
        0.35 + 0.57 * light,
      );
    }
    for (const b of particles) {
      const age = t - b.delay;
      if (age < 0 || age >= b.life) continue;
      const progress = age / b.life,
        u = age / 1000,
        drag = b.confetti ? 1.02 : 2.15;
      const distance = (1 - Math.exp(-drag * u)) / drag;
      const x = b.x + b.vx * distance,
        y = b.y + b.vy * distance + (b.confetti ? 173 : 59) * u * u;
      const edge = level === 3 && b.confetti ? clamp((Math.abs(x) - 105) / 50) : 0;
      const opacity =
        clamp((1 - progress) * 2.3) * Math.max(edge, clamp((153 - y) / 56)) * clamp((y + 65) / 22);
      if (opacity <= 0) continue;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.fillStyle = b.color;
      if (b.confetti) {
        ctx.translate(x + Math.sin(b.rot + u * 6) * 6, y);
        ctx.rotate(b.rot + b.spin * u);
        ctx.scale(0.23 + 0.77 * Math.abs(Math.cos(b.rot + u * 8)), 1);
        ctx.fillRect(-b.size / 2, -b.size, b.size, 2 * b.size);
      } else {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.size * 0.72;
        ctx.lineCap = "round";
        const tail = 0.046 * Math.exp(-drag * u);
        ctx.beginPath();
        ctx.moveTo(x - b.vx * tail, y - b.vy * tail - 4 * u);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.globalAlpha = opacity * (0.68 + 0.32 * Math.cos(u * b.spin * 3));
        ctx.beginPath();
        ctx.arc(x, y, b.size * 0.73, 0, tau);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    book(t, width, cy);
  }

  prepare();
  return { draw, duration: durations[level] };
}

export function playCelebration(canvas: HTMLCanvasElement, tier: Level) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0,
    elapsed = 0;
  let art = createCelebrationArt(context, tier, !reduce.matches);
  const render = () => art.draw(elapsed, canvas.clientWidth, canvas.clientHeight, 65);
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    context?.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }
  function start() {
    cancelAnimationFrame(frame);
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
  function changeMotion() {
    art = createCelebrationArt(context!, tier, !reduce.matches);
    start();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  reduce.addEventListener?.("change", changeMotion);
  start();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    reduce.removeEventListener?.("change", changeMotion);
  };
}
