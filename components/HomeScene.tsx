import type { ReactNode } from "react";
import type { HomeId } from "@/lib/life";

const GREEN = "#54e08a";

/** A city skyline made of candlesticks. */
function Skyline({ x, base, width, scale = 1 }: { x: number; base: number; width: number; scale?: number }) {
  const heights = [34, 58, 42, 76, 50, 88, 62, 40, 70, 96, 54, 80, 46, 66, 38];
  const step = 16 * scale;
  return (
    <g fill={GREEN}>
      {Array.from({ length: Math.floor(width / step) }, (_, i) => {
        const height = heights[i % heights.length] * scale;
        const left = x + i * step + step * 0.15;
        return (
          <g key={i} opacity={i % 3 === 0 ? 0.5 : 0.24}>
            <rect x={left} y={base - height} width={step * 0.7} height={height} />
            <rect x={left + step * 0.31} y={base - height - 12 * scale} width={step * 0.08} height={12 * scale} />
          </g>
        );
      })}
    </g>
  );
}

function Palm({ x, y, flip }: { x: number; y: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`} fill="none" strokeLinecap="round">
      <path d="M0 0c2-28 6-52 16-74" stroke="#5a4632" strokeWidth="6" />
      <path
        d="M16-74c-12-12-28-12-38 0M16-74c-8-18-22-24-36-20M16-74c4-16 16-24 30-20M16-74c14-8 30-4 36 10M16-74c12 0 22 10 24 24"
        stroke="#2f8f5b"
        strokeWidth="6"
      />
    </g>
  );
}

const SCENES: Record<HomeId, { label: string; art: ReactNode }> = {
  couch: {
    label: "A friend’s living room at night, with a blanket and pillow on the couch",
    art: (
      <>
        <rect width="480" height="180" fill="#121a16" />
        <rect y="180" width="480" height="60" fill="#0b100d" />
        <rect x="44" y="28" width="110" height="84" fill="#060a08" stroke="#2f3d35" strokeWidth="5" />
        <Skyline x={48} base={109} width={104} scale={0.75} />
        <path d="M99 28v84" stroke="#2f3d35" strokeWidth="4" />
        <path d="M414 200V84" stroke="#3a4a41" strokeWidth="5" />
        <path d="M394 86l10-30h20l10 30z" fill="#e8d9a0" />
        <path d="M394 86h40l26 114h-92z" fill="#e8d9a0" opacity=".08" />
        <rect x="134" y="106" width="226" height="64" rx="14" fill="#2c4a3a" />
        <rect x="118" y="126" width="34" height="72" rx="12" fill="#355a47" />
        <rect x="342" y="126" width="34" height="72" rx="12" fill="#355a47" />
        <rect x="146" y="152" width="202" height="40" rx="8" fill="#3d6852" />
        <path d="M130 198v10M364 198v10" stroke="#5a4632" strokeWidth="8" />
        <rect x="150" y="132" width="52" height="26" rx="11" fill="#e4efe8" transform="rotate(-9 176 145)" />
        <path d="M216 146h118c8 0 12 6 12 14v34c-14 8-22-2-36 4s-26-4-40 2-26-4-40 0-18-2-20-8z" fill="#8b9c91" />
        <path d="M228 162h100M226 178h110" stroke="#6d7d73" strokeWidth="3" />
        <path d="M54 212c-6-34 2-50 20-50s26 16 20 50z" fill="#1f2823" />
        <rect x="62" y="186" width="24" height="18" rx="4" fill="#2f3d35" />
      </>
    ),
  },
  room: {
    label: "A small rented room with a single bed, a desk and a lamp",
    art: (
      <>
        <rect width="480" height="184" fill="#16201b" />
        <rect y="184" width="480" height="56" fill="#0d130f" />
        <rect x="206" y="30" width="72" height="72" fill="#060a08" stroke="#33433a" strokeWidth="5" />
        <Skyline x={210} base={100} width={66} scale={0.6} />
        <rect x="70" y="36" width="54" height="66" fill="#22302a" />
        <path d="M82 88V64M97 88V52M112 88V70" stroke={GREEN} strokeWidth="7" opacity=".6" />
        <rect x="36" y="116" width="10" height="94" fill="#5a4632" />
        <rect x="44" y="154" width="186" height="34" rx="6" fill="#dfe9e3" />
        <path d="M104 150h118c6 0 8 4 8 8v32H104z" fill="#3d6852" />
        <rect x="50" y="138" width="50" height="22" rx="9" fill="#f4faf6" />
        <path d="M44 190h186v8H44zM222 196v14" stroke="#5a4632" strokeWidth="6" fill="#5a4632" />
        <path d="M304 142h142" stroke="#6b5238" strokeWidth="8" />
        <path d="M314 146v64M436 146v64" stroke="#5a4632" strokeWidth="7" />
        <rect x="344" y="96" width="62" height="38" rx="3" fill="#060a08" stroke="#3a4a41" strokeWidth="3" />
        <path d="M354 124l12-10 10 6 18-16" fill="none" stroke={GREEN} strokeWidth="3" />
        <path d="M375 134v6" stroke="#3a4a41" strokeWidth="8" />
        <path d="M428 138v-24l-12-12" fill="none" stroke="#3a4a41" strokeWidth="4" />
        <path d="M404 104l14-12 8 10z" fill="#e8d9a0" />
        <path d="M352 210v-34h46v34M356 176v-20h38v20" fill="none" stroke="#33433a" strokeWidth="7" />
      </>
    ),
  },
  apartment: {
    label: "An apartment with a wide city view, a sofa, a plant and a big screen",
    art: (
      <>
        <rect width="480" height="190" fill="#1a2620" />
        <rect y="190" width="480" height="50" fill="#241c14" />
        <rect x="28" y="22" width="270" height="118" fill="#060a08" />
        <Skyline x={30} base={140} width={266} />
        <path d="M28 22h270v118H28zM118 22v118M208 22v118" fill="none" stroke="#3a4a41" strokeWidth="5" />
        <ellipse cx="180" cy="212" rx="150" ry="14" fill="#2c4a3a" />
        <rect x="76" y="124" width="190" height="52" rx="12" fill="#5c6f64" />
        <rect x="64" y="142" width="28" height="56" rx="10" fill="#6d8276" />
        <rect x="250" y="142" width="28" height="56" rx="10" fill="#6d8276" />
        <rect x="88" y="160" width="166" height="34" rx="7" fill="#7f958a" />
        <rect x="100" y="134" width="34" height="32" rx="7" fill={GREEN} opacity=".7" />
        <rect x="334" y="52" width="122" height="70" rx="4" fill="#060a08" stroke="#0b100d" strokeWidth="4" />
        <path d="M350 104l20-18 16 10 22-28 14 10 20-14" fill="none" stroke={GREEN} strokeWidth="4" />
        <rect x="326" y="156" width="138" height="34" rx="3" fill="#6b5238" />
        <path d="M372 156v34M418 156v34" stroke="#4c3a27" strokeWidth="3" />
        <path d="M296 204l4-30h26l4 30z" fill="#c9d6ce" />
        <path d="M313 176c-4-28-16-36-26-40 0 20 10 34 26 40zM313 176c0-34 6-46 14-56 6 22 2 42-14 56zM313 176c8-20 18-26 28-26-2 16-12 26-28 26z" fill="#2f8f5b" />
      </>
    ),
  },
  house: {
    label: "A house with lit windows, a garden path and trees, under the moon",
    art: (
      <>
        <rect width="480" height="190" fill="#0a120e" />
        <circle cx="404" cy="44" r="20" fill="#dfe9e3" />
        <Skyline x={0} base={190} width={480} scale={0.55} />
        <path d="M0 186c120-14 360-14 480 0v54H0z" fill="#17301f" />
        <path d="M128 100h216v96H128z" fill="#c9d6ce" />
        <path d="M108 104l84-60h100l74 60z" fill="#26322b" />
        <path d="M290 34h22v40h-22z" fill="#5a4632" />
        <path d="M168 104l44-40 44 40z" fill="#dfe9e3" />
        <circle cx="212" cy="88" r="8" fill="#f2d98a" />
        <g fill="#f2d98a" stroke="#26322b" strokeWidth="4">
          <rect x="146" y="124" width="42" height="36" />
          <rect x="262" y="124" width="62" height="36" />
          <path d="M167 124v36M293 124v36" />
        </g>
        <rect x="208" y="130" width="34" height="66" fill="#2c6a48" />
        <circle cx="235" cy="164" r="2.5" fill="#f2d98a" />
        <path d="M206 196h38l38 44H168z" fill="#7d8c83" />
        <path d="M70 200v-44M414 204v-50" stroke="#5a4632" strokeWidth="9" />
        <circle cx="70" cy="130" r="34" fill="#245a3c" />
        <circle cx="414" cy="126" r="38" fill="#245a3c" />
        <path d="M128 192c14-14 26-14 40 0zM296 192c14-14 34-14 48 0z" fill="#2f7a50" />
      </>
    ),
  },
  penthouse: {
    label: "A penthouse high above the city, with glass walls, a lounge chair and a bar",
    art: (
      <>
        <rect width="480" height="196" fill="#050907" />
        <circle cx="96" cy="46" r="17" fill="#dfe9e3" />
        <Skyline x={0} base={196} width={480} scale={1.15} />
        <path d="M0 14h480M120 14v182M240 14v182M360 14v182" stroke="#3a4a41" strokeWidth="4" />
        <rect width="480" height="16" fill="#1a2620" />
        <rect y="194" width="480" height="46" fill="#dfe9e3" />
        <path d="M0 206h480M80 194l-24 46M200 194l-8 46M320 194l12 46M430 194l30 46" stroke="#b9c7be" strokeWidth="1.5" />
        <path d="M200 16v34" stroke="#c8a95a" strokeWidth="2" />
        <path d="M182 50h36l-8 16h-20z" fill="#e8c872" />
        <path d="M182 66h36l40 130H142z" fill="#e8c872" opacity=".07" />
        <path d="M118 128c12-6 24 0 28 12l12 34h60c10 0 12 16 0 16h-68c-8 0-12-4-14-10l-22-40c-2-6 0-10 4-12z" fill="#1f2823" />
        <path d="M152 190l-10 20M212 190l10 20" stroke="#c8a95a" strokeWidth="4" />
        <rect x="324" y="142" width="132" height="66" rx="3" fill="#141a17" />
        <rect x="316" y="134" width="148" height="10" rx="2" fill="#c8a95a" />
        <path d="M344 134v-24h10v24zM362 134v-32h9v32z" fill="#2f8f5b" />
        <path d="M392 112h18l-9 12zM401 124v10M394 134h14" fill="none" stroke="#e4efe8" strokeWidth="2.5" />
        <path d="M428 134l3-18h16l3 18z" fill="#e4efe8" />
      </>
    ),
  },
  island: {
    label: "A private island with a villa, palm trees and a jetty, under a full moon",
    art: (
      <>
        <rect width="480" height="150" fill="#08140f" />
        <circle cx="96" cy="50" r="28" fill="#eef6f1" />
        <Skyline x={352} base={150} width={128} scale={0.3} />
        <rect y="150" width="480" height="90" fill="#0f3a2c" />
        <path d="M70 162h54M58 176h78M76 190h44M20 212h50M380 180h60M400 204h54" stroke="#bfe8d2" strokeWidth="3" strokeLinecap="round" opacity=".45" />
        <path d="M120 200c30-50 90-62 150-62s110 18 146 62c-60 18-236 18-296 0z" fill="#e3d2a0" />
        <path d="M150 184c26-32 72-42 120-42s86 12 114 40c-60-12-172-12-234 2z" fill="#2c6a48" />
        <path d="M204 104h136v60H204z" fill="#eef6f1" />
        <path d="M194 98h156v9H194z" fill="#5a4632" />
        <path d="M232 70h80v30h-80z" fill="#dfe9e3" />
        <path d="M224 64h96v8h-96z" fill="#5a4632" />
        <path d="M242 78h60v16h-60zM214 116h40v32h-40zM290 116h40v32h-40z" fill="#f2d98a" />
        <path d="M262 114h20v50h-20z" fill="#2c4a3a" />
        <path d="M226 170h94l10 12H214z" fill="#58c9b4" />
        <Palm x={176} y={176} flip />
        <Palm x={366} y={180} />
        <path d="M262 206h20v34h-20z" fill="#8a6a45" />
        <path d="M262 216h20M262 228h20" stroke="#5a4632" strokeWidth="2.5" />
      </>
    ),
  },
};

/** Where Mr. Anderson lives now. */
export default function HomeScene({ home }: { home: HomeId }) {
  const { label, art } = SCENES[home];
  return (
    <svg className="scene" viewBox="0 0 480 240" role="img" aria-label={label}>
      {art}
    </svg>
  );
}
