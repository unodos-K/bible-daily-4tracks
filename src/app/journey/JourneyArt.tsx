// Fixed seed keeps the approved landscape stable across server and client renders.
function forest() {
  let seed = 36;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const layers = [];
  for (let j = 0; j < 3; j++) {
    let path = "";
    const start = [266, 302, 320][j],
      end = 418,
      count = [66, 36, 16][j];
    for (let i = 0; i < count; i++) {
      const a = i / count,
        x = start + (end - start) * a,
        y = [108, 125, 155][j] - a * [26, 30, 40][j];
      let h = 9 + a * (rand() * 0.68 + 0.32) * [39, 69, 98][j];
      const w = h * 0.17;
      if (j === 2 && i === 10) h = 107;
      path += "M" + x.toFixed(1) + " " + (y - h).toFixed(1);
      for (let k = 1; k <= 6; k++) {
        path +=
          " l" +
          (-w * 0.49).toFixed(1) +
          " " +
          (h * 0.21).toFixed(1) +
          " " +
          (w * 0.39).toFixed(1) +
          " " +
          (-h * 0.058).toFixed(1);
      }
      path +=
        "L" +
        (x - w * 0.7).toFixed(1) +
        " " +
        (y + 3).toFixed(1) +
        " L" +
        (x + w * 0.7).toFixed(1) +
        " " +
        (y + 3).toFixed(1);
      for (let k = 6; k > 0; k--)
        path +=
          "L" +
          (x + w * (k * 0.1 + 0.4)).toFixed(1) +
          " " +
          (y - h + k * 0.152 * h + 0.058 * h).toFixed(1) +
          " " +
          (x + w * (k - 1) * 0.1).toFixed(1) +
          " " +
          (y - h + (k - 1) * 0.152 * h).toFixed(1);
      path += "Z";
    }

    const shore =
      "M" +
      start +
      " " +
      [105, 122, 153][j] +
      "L" +
      start +
      " " +
      [109, 130, 166][j] +
      "L420 170V" +
      [78, 91, 110][j] +
      "Z";
    layers.push(<path key={j} fill="var(--pine)" opacity={[0.29, 0.54, 0.91][j]} d={path + shore} />);
  }
  return layers;
}
const ridges = forest();
export function JourneyArt() {
  return (
    <>
      <svg className="journey-forest" aria-hidden="true" viewBox="0 0 410 166" preserveAspectRatio="none">
        <circle cx="294" cy="60" r="38" fill="var(--sun)" opacity=".12" />
        <circle cx="294" cy="60" r="23" fill="var(--sun)" opacity=".95" />
        <path d="M132 66 Q201 58 231 70T307 79 Q343 60 421 32V110H132Z" fill="var(--pine)" opacity=".13" />
        <path
          d="M141 97 Q185 65 231 84T291 93 Q318 86 350 72T410 61V111H141Z"
          fill="var(--pine)"
          opacity=".2"
        />
        <path d="M120 108H420V175H120Z" fill="var(--pine)" opacity=".11" />
        {ridges}
        <path
          d="M0 102Q170 86 276 111L0 122ZM0 140Q161 105 261 137Q201 137 166 156L79 180H0Z"
          fill="var(--pine)"
          opacity=".28"
        />
        <path d="M0 152Q76 159 150 148T276 157L347 162H420V175H0Z" fill="var(--pine)" opacity=".6" />
        <g stroke="var(--pine)" strokeLinecap="round" strokeWidth="1.6" fill="none">
          <path d="M236 35q5 -1 9 4q3 -6 9 -6 M262 24q4 0 6 3q2 -4 6 -4 M251 51q3 0 5 3q2 -4 5 -4" />
        </g>
      </svg>
      <svg className="journey-study" aria-hidden="true" viewBox="0 0 410 166" preserveAspectRatio="none">
        <g fill="var(--spine)">
          <path d="M230 0h180v153H230z" opacity=".045" />
          <path
            d="M304 0v155h6V0M344 0v155h4V0M385 0v155h4V0M220 35h200v6H220M220 93h200v7H220"
            opacity=".14"
          />
          <g opacity=".27">
            <rect x="240" y="-6.54" width="12.98" height="41.54" rx="1" />
            <rect x="254" y="12.66" width="6.78" height="22.33" rx="1" />
            <rect x="268" y="19.95" width="10.84" height="15.04" rx="1" />
            <rect x="282" y="-6.54" width="7.57" height="41.54" rx="1" />
            <rect x="296" y="-8.01" width="7.53" height="43.01" rx="1" />
            <rect x="310" y="14.74" width="7.10" height="20.25" rx="1" />
            <rect x="324" y="-8.48" width="8.85" height="43.48" rx="1" />
            <rect x="338" y="-6.16" width="8.77" height="41.16" rx="1" />
            <rect x="352" y="-2.57" width="9.57" height="37.57" rx="1" />
            <rect x="366" y="-6.37" width="8.33" height="41.37" rx="1" />
            <rect x="380" y="1.90" width="8.57" height="33.09" rx="1" />
            <rect x="394" y="-3.62" width="10.74" height="38.62" rx="1" />
            <rect x="408" y="4.02" width="7.80" height="30.97" rx="1" />
            <rect x="240" y="66.71" width="10.61" height="26.28" rx="1" />
            <rect x="254" y="52.03" width="11.94" height="40.96" rx="1" />
            <rect x="268" y="77.31" width="10.28" height="15.68" rx="1" />
            <rect x="282" y="77.05" width="6.74" height="15.94" rx="1" />
            <rect x="296" y="75.91" width="11.62" height="17.08" rx="1" />
            <rect x="310" y="78.04" width="9.75" height="14.95" rx="1" />
            <rect x="324" y="73.83" width="9.33" height="19.16" rx="1" />
            <rect x="338" y="73.17" width="7.59" height="19.82" rx="1" />
            <rect x="352" y="65.42" width="12.58" height="27.57" rx="1" />
            <rect x="366" y="50.77" width="7.17" height="42.22" rx="1" />
            <rect x="380" y="52.96" width="8.15" height="40.03" rx="1" />
            <rect x="394" y="74.51" width="11.74" height="18.48" rx="1" />
            <rect x="408" y="64.84" width="12.77" height="28.15" rx="1" />
          </g>
          <path d="M90 145H410V170H90z" opacity=".48" />
          <circle cx="305" cy="90" r="62" fill="var(--sun)" opacity=".2" />
          <path d="M260 77h86l-14-36h-59Z" fill="#c58d47" />
          <path d="M276 42l-6 34h55l-9-34Z" fill="#fed28a" />
          <ellipse cx="303" cy="78" rx="43" ry="5" fill="#ffe9ae" />
          <rect x="300" y="81" width="5" height="61" />
          <path d="M280 145q1-10 22-10t24 10Z" />
          <path d="M328 80v20" stroke="var(--spine)" />
          <circle cx="328" cy="101" r="2" />
          <path d="M345 129q-3 16 7 16h17q8-2 7-28h-32Z" fill="var(--ov-surface)" />
          <circle cx="377" cy="127" r="8" stroke="var(--ov-surface)" fill="none" strokeWidth="4" />
          <ellipse cx="360" cy="118" rx="16" ry="3" fill="#754020" />
          <path d="M361 108q6-3 1-9t1-12" fill="none" stroke="var(--spine)" opacity=".6" />
          <rect x="207" y="133" width="82" height="12" rx="3" />
          <rect x="211" y="135" width="78" height="8" fill="#e3c297" />
          <rect x="218" y="118" width="74" height="15" fill="#587065" rx="2" />
          <rect x="217" y="120" width="70" height="10" fill="#e5d3af" />
          <path d="M238 120v19l4-5 4 5v-19" fill="#ac4b32" />
        </g>
      </svg>
    </>
  );
}
const wreath = [1, -1].map((side) => (
  <g key={side} transform={"translate(40,40) scale(" + side + ",1)"}>
    <path d="M-4 32Q37 24 26-10" stroke="currentColor" strokeWidth="1.25" fill="none" />
    {Array.from({ length: 7 }, (_, i) => {
      const a = 0.23 + i * 0.26;
      return (
        <g
          key={i}
          transform={
            "translate(" +
            (29 * Math.sin(a)).toFixed(2) +
            "," +
            (31 * Math.cos(a)).toFixed(2) +
            ") rotate(" +
            -i * 14 +
            ")"
          }
        >
          <ellipse cx="2" cy="-4" rx="1.8" ry="5" transform="rotate(-32 2 -4)" />
          <ellipse cx="5" cy="3" rx="1.9" ry="5.5" transform="rotate(69 5 3)" />
        </g>
      );
    })}
  </g>
));
export function CompletionSeal() {
  return (
    <svg aria-hidden="true" viewBox="0 0 80 80" className="h-16 w-16 shrink-0 text-gold" fill="currentColor">
      {wreath}
      <path d="m40 4 2.3 6.4 6.8 1.2-5.6 4.1.9 6.5-4.4-3.5-5 3.5 1-6.5-5.3-4.1 6.9-1.2Z" />
      <path
        d="M23 29q8-3 17 3 8-6 17-3v21q-9-2-17 3-9-5-17-3ZM40 32v21"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
