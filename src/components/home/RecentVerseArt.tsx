// Deterministic silhouettes keep the ridge still when the dashboard refreshes.
function ridge(count: number, seed: number, height: number) {
  const points = ["0,100"];
  const branches = [
    [-1, 1],
    [-0.47, 0.72],
    [-0.82, 0.78],
    [-0.32, 0.43],
    [-0.57, 0.48],
    [0, 0],
    [0.57, 0.48],
    [0.32, 0.43],
    [0.82, 0.78],
    [0.47, 0.72],
    [1, 1],
  ];
  for (let i = 0; i < count; i++) {
    seed = (seed * 16807) % 2147483647;
    const x = ((i + 0.5) * 100) / count;
    const base =
      100 -
      height *
        (0.12 + 0.66 * (x / 100) ** 2 + 0.12 * Math.sin((i / count) * 9 + 1.5));
    const tip =
      base - (0.12 + (seed / 2147483647) * 0.57) * height * (0.25 + x / 130);
    for (const [dx, dy] of branches) {
      points.push(
        `${(x + (50 / count) * dx).toFixed(2)},${(tip + (base - tip) * dy).toFixed(2)}`,
      );
    }
  }
  return points.join(" ") + " 100,100";
}

const forest = [ridge(55, 108, 71), ridge(34, 96, 51), ridge(21, 12, 34)];

export default function RecentVerseArt() {
  return (
    <span className="verse-art" aria-hidden="true">
      <span className="forest-scene">
        <span className="sun" />
        <span className="hills" />
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          width="100%"
          height="100%"
          fill="var(--wood)"
        >
          {forest.map((points, i) => (
            <polygon key={i} points={points} opacity={[0.15, 0.25, 0.45][i]} />
          ))}
        </svg>
      </span>
      <span className="study-scene">
        <span className="shelf" />
        <span className="lamplight" />
        <span className="lamp" />
        <span className="chain" />
        <span className="shade" />
        <span className="volume v1" />
        <span className="volume v2" />
        <span className="volume v3" />
        <span className="cup" />
      </span>
    </span>
  );
}
