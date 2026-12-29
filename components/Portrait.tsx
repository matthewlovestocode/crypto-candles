/** Falling candlesticks: x, top, body height, and whether the candle is dimmed. */
const CANDLES = [
  [18, 30, 46, 0], [18, 128, 22, 1], [18, 196, 60, 1], [46, 74, 28, 1], [46, 150, 54, 0],
  [74, 18, 34, 1], [74, 96, 20, 0], [102, 40, 24, 1], [218, 34, 30, 0], [246, 14, 24, 1],
  [246, 88, 48, 0], [274, 48, 30, 1], [274, 132, 26, 0], [302, 22, 56, 0], [302, 120, 24, 1],
  [302, 190, 50, 1],
];

/** Mr. Anderson: an original character, in a dark suit and sunglasses. */
export default function Portrait({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 320 340" role="img" aria-label="Mr. Anderson, in a dark suit and sunglasses">
      <rect width="320" height="340" fill="#060a08" />
      {CANDLES.map(([x, y, height, dim]) => (
        <g key={`${x}-${y}`} fill="#54e08a" opacity={dim ? 0.16 : 0.42}>
          <rect x={x - 0.75} y={y - 12} width="1.5" height={height + 24} />
          <rect x={x - 5} y={y} width="10" height={height} />
        </g>
      ))}

      {/* Suit, shirt and tie */}
      <path d="M22 340c3-52 28-72 74-86l38-14h52l38 14c46 14 71 34 74 86z" fill="#141a17" />
      <path d="M22 340c3-52 28-72 74-86l4-1c-34 18-56 40-60 87zM298 340c-3-52-28-72-74-86l-4-1c34 18 56 40 60 87z" fill="#54e08a" opacity=".3" />
      <path d="M124 240l36 100 36-100-14-10h-44z" fill="#e4efe8" />
      <path d="M150 262h20l-4 16 8 62h-28l8-62z" fill="#0b100d" />
      <path d="M124 238l-22 14 8 34-10 8 46 46h14zM196 238l22 14-8 34 10 8-46 46h-14z" fill="#1f2823" />

      {/* Neck */}
      <path d="M132 192h56v44c-6 14-18 24-28 28-10-4-22-14-28-28z" fill="#7a4d31" />
      <path d="M132 206c16 18 40 18 56 0v14c-14 18-42 18-56 0z" fill="#5c3823" />
      <path d="M132 232l28 32-20 16-18-40zM188 232l-28 32 20 16 18-40z" fill="#f4faf6" />

      {/* Ears, head and jaw */}
      <path d="M106 128c-10-5-14 4-11 17 2 11 8 19 15 17zM214 128c10-5 14 4 11 17-2 11-8 19-15 17z" fill="#8a5838" />
      <path d="M106 108c0-36 22-56 54-56s54 20 54 56v36c0 22-8 38-20 51-11 12-22 19-34 19s-23-7-34-19c-12-13-20-29-20-51z" fill="#9c6643" />
      <path d="M214 108v36c0 22-8 38-20 51-11 12-22 19-34 19 20-12 34-34 36-62 1-18 2-34 18-44z" fill="#7f5135" />

      {/* Close-cropped hair with a clean hairline */}
      <path d="M103 124c-5-52 18-84 57-84s62 32 57 84l-6-2c0-14-2-24-6-34-14-5-30-7-51-7s-37 2-51 7c-4 10-6 20-6 34z" fill="#0d0f0e" />
      <path d="M104 100c4-38 24-59 56-59s52 21 56 59" fill="none" stroke="#54e08a" strokeWidth="1.5" opacity=".45" />

      {/* Brows and sunglasses */}
      <path d="M116 111c9-5 22-6 33-2M204 111c-9-5-22-6-33-2" fill="none" stroke="#14100d" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M104 122l11-2M216 122l-11-2" stroke="#050706" strokeWidth="4" />
      <path d="M113 118h41c2 0 3 1 3 3-1 15-8 23-21 23-14 0-22-8-24-23 0-2 0-3 1-3zM207 118h-41c-2 0-3 1-3 3 1 15 8 23 21 23 14 0 22-8 24-23 0-2 0-3-1-3z" fill="#050706" />
      <path d="M154 122c4-3 8-3 12 0" fill="none" stroke="#050706" strokeWidth="3.5" />
      <path d="M119 123h16l-10 13c-4-3-6-7-6-13zM169 123h16l-10 13c-4-3-6-7-6-13z" fill="#54e08a" opacity=".55" />

      {/* Nose, mouth and jaw shading */}
      <path d="M155 146c-2 9-9 15-7 20 3 5 8 2 12 4 4-2 9 1 12-4 2-5-5-11-7-20" fill="#8a5838" />
      <path d="M148 166c3 5 8 2 12 4 4-2 9 1 12-4" fill="none" stroke="#5c3823" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M139 184c8-5 15-6 21-3 6-3 13-2 21 3-7 9-14 11-21 11s-14-2-21-11z" fill="#7c4638" />
      <path d="M139 184c9 2 33 2 42 0" fill="none" stroke="#4a261d" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M150 203c6 3 14 3 20 0" fill="none" stroke="#7f5135" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
