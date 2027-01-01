import type { celebrationLevel } from "@/lib/readingAchievements";

type Spark = { x: number; y: number; c: string; life: number; r: number; blink: number };
type Burst = {
  time: number;
  x: number;
  y: number;
  points: Spark[];
  launch: number;
  side: number;
  light: string;
};
type Foil = {
  x: number;
  y: number;
  delay: number;
  vx: number;
  vy: number;
  gravity: number;
  c: string;
  drag: number;
  flutter: number;
  phase: number;
  spin: number;
  size: number;
  shape: number;
  life: number;
};
type Bounds = { left: number; right: number; top: number; bottom: number; artTop: number; artBottom: number };

// Canvas paints cannot resolve CSS custom properties. Keep the gold finale independent of the app theme.
export const celebrationColors = {
  classic: { cover: "#155543", glow: "82,228,186", sparks: ["#b2ffe3", "#56d8ab", "#83efd1", "#37be99", "#e4fff0"] },
  new: { cover: "#604633", glow: "226,157,92", sparks: ["#ffe4bd", "#de9a5b", "#f3bf85", "#bf774a", "#fff4df"] },
  dawn: { cover: "#205b85", glow: "113,190,245", sparks: ["#caeaff", "#69b7ee", "#9ac8ee", "#438ecb", "#edf8ff"] },
};

export function createConfetti(
  fx: CanvasRenderingContext2D,
  tier: ReturnType<typeof celebrationLevel>,
  duration: number,
  colors = celebrationColors.classic,
) {
  const level = tier - 1;
  const events: Burst[] = [],
    paper: Foil[] = [],
    dust: { x: number; y: number; r: number; phase: number }[] = [];
  const tau = 2 * Math.PI,
    clamp = (n: number) => Math.min(1, Math.max(0, n));
  let seed = 321 + level;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const theme = colors.sparks;
  const gold = ["#fff4bc", "#ffc94e", "#e79c38", "#ffe094", "#ffedce"];
  const mixed = [...theme.slice(0, 3), ...gold.slice(0, 3)];
  // Launches use fractions of the viewport. All timings below are in seconds.
  function makeShow() {
    for (let n = 0; n < 48 + level * 13; n++)
      dust.push({ x: random(), y: random(), r: 0.4 + random() * 1.25, phase: random() * tau });

    function shell(
      time: number,
      x: number,
      y: number,
      power: number,
      count: number,
      palette: string[],
      launch = 0,
    ) {
      const points: Spark[] = [];
      for (let k = 0; k < count; k++) {
        const a = (tau * (k + random() * 0.75)) / count;
        const speed = power * (k % 3 === 0 ? 0.38 + random() * 0.35 : 0.8 + random() * 0.24);
        points.push({
          x: Math.cos(a) * speed,
          y: Math.sin(a) * speed,
          c: palette[k % palette.length],
          life: (0.6 + random() * 0.53) * (level === 0 ? 0.64 : 1),
          r: 0.7 + random() * 1.35,
          blink: random() * tau,
        });
      }
      events.push({
        time,
        x,
        y,
        points,
        launch,
        side: x < 0.5 ? -1 : 1,
        light: palette === theme ? colors.glow : "255,192,75",
      });
    }
    function foil(
      x: number,
      y: number,
      delay: number,
      vx: number,
      vy: number,
      gravity: number,
      palette: string[],
      lifetime: number,
      big: boolean,
    ) {
      const depth = 0.65 + random() * 0.65;
      const c = palette[Math.floor(random() * palette.length)];
      paper.push({
        x,
        y,
        delay,
        vx,
        vy,
        gravity,
        c,
        drag: 1.45 + random() * 0.7,
        flutter: 4 + random() * 5.5,
        phase: random() * tau,
        spin: (random() < 0.5 ? -1 : 1) * (3 + random() * 7),
        size: (big ? 5.8 : 4.1) * depth * (0.7 + random() * 0.55),
        shape: random(),
        life: lifetime * (0.78 + random() * 0.36),
      });
    }
    function cannon(at: number, n: number, palette: string[], origin = 0.66, rate = 1) {
      for (const side of [-1, 1]) {
        for (let j = 0; j < n; j++) {
          const fast = level === 0;
          const speed = (fast ? 2.45 : 1.97) * rate;
          const angle = 0.08 + random() * 0.88;
          const vy = -speed * (0.69 + random() * 0.55) * Math.cos(angle * 0.81);
          const vx = -side * speed * (0.09 + Math.sin(angle) * 0.97);
          foil(
            side < 0 ? -0.018 : 1.018,
            origin + random() * 0.075,
            at + random() * (fast ? 0.11 : 0.19),
            vx,
            vy,
            fast ? 2.78 : 1.48,
            palette,
            fast ? 1.31 : 2.38,
            true,
          );
        }
      }
    }
    function shower(time: number, count: number, palette: string[], duration: number) {
      for (let n = 0; n < count; n++) {
        foil(
          random(),
          -0.03 - random() * 0.1,
          time + random() * duration,
          (random() - 0.5) * 0.55,
          0.05 + random() * 0.25,
          0.84 + random() * 0.54,
          palette,
          2.65,
          true,
        );
      }
    }
    function bloom(at: number, x: number, y: number, n: number, palette: string[]) {
      for (let j = 0; j < n; j++) {
        const a = random() * tau,
          speed = 0.22 + random() * 0.67;
        foil(
          x,
          y,
          at + random() * 0.09,
          speed * Math.cos(a),
          speed * 0.68 * Math.sin(a) - 0.27,
          1.29,
          palette,
          2.14,
          false,
        );
      }
    }
    if (level === 0) {
      cannon(0.045, 30, theme, 0.58, 0.93);
      shell(0.14, 0.092, 0.41, 0.63, 16, theme);
      shell(0.2, 0.908, 0.39, 0.63, 16, theme);
    } else if (level === 1) {
      cannon(0.045, 51, mixed, 0.72, 1.07);
      shell(0.27, 0.21, 0.19, 0.81, 32, theme, 0.25);
      shell(0.45, 0.79, 0.17, 0.9, 35, gold, 0.32);
      bloom(0.28, 0.21, 0.19, 19, theme);
      bloom(0.46, 0.79, 0.17, 19, gold);
      shower(0.56, 30, mixed, 0.63);
    } else if (level === 2) {
      shell(0.35, 0.17, 0.225, 1.08, 52, gold, 0.35);
      shell(0.64, 0.84, 0.18, 1.14, 54, gold, 0.41);
      shell(1.08, 0.5, 0.105, 1.28, 68, gold, 0.57);
      bloom(0.36, 0.17, 0.22, 24, gold);
      bloom(0.65, 0.84, 0.18, 24, gold);
      bloom(1.1, 0.5, 0.11, 42, gold);
      cannon(0.6, 36, gold, 0.69, 1.02);
      shower(1.08, 74, gold, 0.87);
    } else {
      shell(0.38, 0.5, 0.12, 1.28, 78, gold, 0.38);
      cannon(0.27, 57, gold, 0.72, 1.09);
      shell(0.79, 0.12, 0.24, 1.06, 58, gold, 0.52);
      shell(0.94, 0.88, 0.225, 1.07, 58, gold, 0.47);
      bloom(0.4, 0.5, 0.12, 40, gold);
      shower(0.85, 58, gold, 0.8);
      shell(1.55, 0.27, 0.125, 0.92, 42, theme, 0.46);
      shell(1.76, 0.74, 0.16, 0.94, 42, theme, 0.56);
      cannon(1.75, 44, mixed, 0.8, 1.14);
      shell(2.23, 0.09, 0.3, 0.94, 50, gold, 0.45);
      shell(2.42, 0.92, 0.28, 0.94, 50, gold, 0.51);
      shell(2.82, 0.5, 0.19, 1.46, 95, gold, 0.63);
      bloom(2.83, 0.5, 0.19, 60, gold);
      shower(2.53, 138, gold, 0.98);
    }
  }
  function star(x: number, y: number, r: number, c: string) {
    fx.fillStyle = c;
    fx.beginPath();
    fx.moveTo(x, y - r);
    fx.quadraticCurveTo(x + r * 0.08, y - r * 0.11, x + r * 0.76, y);
    fx.quadraticCurveTo(x + r * 0.08, y + r * 0.11, x, y + r);
    fx.quadraticCurveTo(x - r * 0.08, y + r * 0.11, x - r * 0.76, y);
    fx.quadraticCurveTo(x - r * 0.08, y - r * 0.11, x, y - r);
    fx.fill();
  }
  function light(x: number, y: number, r: number, color: string, alpha: number) {
    const fog = fx.createRadialGradient(x, y, 0, x, y, r);
    fog.addColorStop(0, "rgba(" + color + "," + alpha + ")");
    fog.addColorStop(1, "rgba(" + color + ",0)");
    fx.fillStyle = fog;
    fx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function draw(ms: number, W: number, H: number, panel: Bounds) {
    const { left, right, top: cardTop, bottom, artTop, artBottom } = panel;
    const t = ms / 1000,
      fade = clamp((duration - ms) / 270);
    // Keep the copy and actions legible without clipping the particles at the card edge.
    function safeOpacity(x: number, y: number) {
      const sides = clamp((Math.max(left - x, x - right) + 38) / 38);
      const above = clamp((cardTop + 12 - y) / 16),
        below = clamp((y - bottom + 12) / 18);
      const artZone = clamp((y - artTop) / 24) * clamp((artBottom - y) / 22);
      const mid = clamp((Math.abs(x - (left + right) / 2) - 21) / 64);
      return 0.075 + 0.925 * Math.max(sides, above, below, artZone * (0.17 + 0.83 * mid));
    }
    fx.clearRect(0, 0, W, H);
    fx.save();
    for (const d of dust) {
      const x = W * d.x,
        y = H * d.y;
      if (y > cardTop && y < bottom && x > left - 2 && x < right + 2) continue;
      fx.globalAlpha = 0.28 + 0.24 * Math.sin(d.phase + t * 3);
      star(x, y, d.r * 1.45, level === 0 ? theme[2] : "#f8d27e");
    }
    if (fade === 0) {
      fx.restore();
      return;
    }
    fx.lineCap = "round";
    fx.globalCompositeOperation = "lighter";
    for (const e of events) {
      const age = t - e.time,
        X = e.x * W,
        Y = e.y * H;
      if (age < 0) {
        if (!e.launch || age < -e.launch) continue;
        const f = clamp((age + e.launch) / e.launch);
        for (let k = 17; k >= 0; k--) {
          const u = Math.max(0, f - 0.009 * k);
          const x =
            X + (e.side * 0.415 * W + W * 0.5 - X) * (1 - u) + e.side * Math.sin(Math.PI * u) * W * 0.075;
          const y = Y + H * 0.61 * Math.pow(1 - u, 1.47);
          fx.globalAlpha = (1 - k / 18) * safeOpacity(x, y);
          fx.fillStyle = "#ffe099";
          fx.beginPath();
          fx.arc(x, y, 2.3 - k * 0.1, 0, tau);
          fx.fill();
          if (k === 0) light(x, y, 12, e.light, 0.54);
        }
        continue;
      }
      if (age > 1.18) continue;
      if (age < 0.32) {
        fx.globalAlpha = fade * safeOpacity(X, Y) * clamp(1 - age / 0.32);
        light(X, Y, 22 + age * 190, e.light, 0.6);
        star(X, Y, 14 * (1 - age / 0.32), "#fff9ca");
      }
      const spread = Math.min(W, H * 0.86);
      const dist = (spread * (1 - Math.exp(-3.22 * age))) / 3.22;
      const past = Math.max(0, age - (0.025 + 0.065 * clamp(age * 2))),
        prev = (spread * (1 - Math.exp(-3.22 * past))) / 3.22;
      for (const p of e.points) {
        if (age >= p.life) continue;
        const x = X + p.x * dist,
          y = Y + p.y * dist + 82 * age * age;
        const a = fade * Math.pow(1 - age / p.life, 0.85) * safeOpacity(x, y);
        if (a < 0.01) continue;
        fx.globalAlpha = a * 0.8;
        fx.strokeStyle = p.c;
        fx.lineWidth = p.r * 0.82;
        fx.beginPath();
        fx.moveTo(X + p.x * prev, Y + p.y * prev + 82 * past * past);
        fx.lineTo(x, y);
        fx.stroke();
        fx.globalAlpha = a * (0.8 + 0.2 * Math.sin(33 * age + p.blink));
        if (p.blink < 1.6) star(x, y, p.r * 2.75, p.c);
        else {
          fx.fillStyle = p.c;
          fx.beginPath();
          fx.arc(x, y, p.r, 0, tau);
          fx.fill();
        }
      }
    }
    fx.globalCompositeOperation = "source-over";
    // Drag slows the launch. Flutter and rotation change the visible face as the foil falls.
    for (const p of paper) {
      const a = t - p.delay;
      if (a < 0 || a > p.life) continue;
      const travel = (1 - Math.exp(-a * p.drag)) / p.drag;
      const wobble = p.phase + a * p.flutter,
        fall = 1 - Math.exp(-a * 3.1);
      const x =
        p.x * W + p.vx * W * travel + fall * (Math.sin(wobble) * 12 + Math.sin(a * 2.9 + p.phase) * 14);
      const y = H * (p.y + p.vy * travel + (p.gravity * (a - travel)) / p.drag) + Math.cos(wobble) * 4 * fall;
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      const alpha = fade * clamp((p.life - a) / 0.36) * safeOpacity(x, y);
      const twist = Math.cos(p.phase + a * p.spin * 1.56),
        r = p.size;
      fx.save();
      fx.translate(x, y);
      fx.rotate(p.phase + a * p.spin * 0.69 + 0.42 * Math.sin(wobble));
      fx.scale(0.14 + 0.86 * Math.abs(twist), 1);
      fx.globalAlpha = alpha * (twist < 0 ? 0.72 : 1);
      fx.fillStyle = p.c;
      if (p.shape < 0.09) {
        star(0, 0, r * 1.22, p.c);
      } else if (p.shape < 0.28) {
        fx.beginPath();
        fx.ellipse(0, 0, r * 0.53, r * 0.88, 0.14, 0, tau);
        fx.fill();
      } else if (p.shape < 0.88) {
        fx.fillRect(-r * 0.4, -r * 0.86, r * 0.8, r * 1.72);
        fx.globalAlpha = alpha * 0.49;
        fx.fillStyle = "#fffde4";
        fx.fillRect(-r * 0.4, -r * 0.86, r * 0.8, r * 0.29);
      } else {
        fx.strokeStyle = p.c;
        fx.lineWidth = r * 0.48;
        fx.beginPath();
        fx.moveTo(-r * 0.42, -r * 1.53);
        fx.bezierCurveTo(r * 1.2, -r * 0.76, -r * 1.25, r * 0.75, r * 0.42, r * 1.53);
        fx.stroke();
      }
      fx.restore();
    }
    fx.restore();
  }

  makeShow();
  return draw;
}
