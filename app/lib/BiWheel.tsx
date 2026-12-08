// Synastry bi-wheel: chart A on the inner ring (with its houses), chart B on the outer ring,
// and lines in the centre for the aspects between them. Same orientation as the rest of the app
// (0° Aries at the left, counter-clockwise).

import { aspectKey, aspectLabel, chartPoints, type SynastryChart, type WheelAspect } from "./synastryAspects";

// \uFE0E asks for the plain text glyph instead of an emoji tile.
const SIGNS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((g) => g + "\uFE0E");
const ELEMENT = ["#ef4444", "#10b981", "#f59e0b", "#8b5cf6"]; // fire, earth, air, water (Aries = fire)
const GLYPH: Record<string, string> = {
  Ascendant: "ASC", Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂", Jupiter: "♃", Saturn: "♄",
  Uranus: "♅", Neptune: "♆", Pluto: "♇", "North Node": "☊", "South Node": "☋", Chiron: "⚷",
};
export const COLOR_A = "#a5b4fc";
export const COLOR_B = "#f9a8d4";

const SIZE = 640;
const C = SIZE / 2;
const R_OUT = 304;
const R_ZODIAC = 268;
const R_B = 228;
const R_A = 186;
const R_CORE = 150;

function point(lon: number, r: number) {
  const rad = ((180 + lon) * Math.PI) / 180;
  return { x: C + r * Math.cos(rad), y: C - r * Math.sin(rad) };
}

// Spreads glyphs that sit within `gap` degrees of each other so they don't overlap.
function spread(items: { name: string; lon: number }[], gap = 7) {
  const sorted = [...items].sort((a, b) => a.lon - b.lon).map((x) => ({ ...x, shown: x.lon }));
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 1; i < sorted.length; i++) {
      const diff = sorted[i].shown - sorted[i - 1].shown;
      if (diff < gap) {
        const push = (gap - diff) / 2;
        sorted[i - 1].shown -= push;
        sorted[i].shown += push;
      }
    }
  }
  return sorted;
}

function PlanetRing({ chart, r, color, owner, highlighted }: {
  chart: SynastryChart; r: number; color: string; owner: string; highlighted?: string;
}) {
  const planets = chartPoints(chart);
  return (
    <g>
      {spread(planets).map((p) => {
        const tickIn = point(p.lon, r - 20);
        const tickOut = point(p.lon, r - 14);
        const at = point(p.shown, r);
        const retro = planets.find((x) => x.name === p.name)?.retro;
        return (
          <g key={p.name} opacity={highlighted && highlighted !== p.name ? 0.48 : 1}>
            {highlighted === p.name && <circle cx={at.x} cy={at.y} r="15" fill="#111827" stroke={color} strokeWidth="2" />}
            <title>{`${owner}: ${p.name} ${Math.floor(p.lon % 30)}° ${["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"][Math.floor(p.lon / 30) % 12]}${retro ? " (retrograde)" : ""}`}</title>
            <line x1={tickIn.x} y1={tickIn.y} x2={tickOut.x} y2={tickOut.y} stroke={color} strokeWidth="2" />
            <text x={at.x} y={at.y} fill={color} fontSize={p.name === "Ascendant" ? 11 : 19} textAnchor="middle" dominantBaseline="central">
              {GLYPH[p.name] ? GLYPH[p.name] + "\uFE0E" : p.name.slice(0, 2)}
            </text>
            {retro && <text x={at.x + 10} y={at.y + 9} fill={color} fontSize="9" textAnchor="middle">℞</text>}
          </g>
        );
      })}
    </g>
  );
}

export function BiWheel({ chartA, chartB, labelA, labelB, aspects, selected }: {
  chartA: SynastryChart; chartB: SynastryChart; labelA: string; labelB: string;
  aspects: WheelAspect[]; selected?: WheelAspect;
}) {
  const background = aspects.slice(0, 18).filter((aspect) => !selected || aspectKey(aspect) !== aspectKey(selected));
  const cusps = chartA.houses?.cusps?.length === 12 ? chartA.houses.cusps : null;

  return (
    <figure className="flex flex-col items-center gap-3">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-auto w-full max-w-[640px]" role="img"
        aria-label={`Synastry chart: ${labelA} on the inner ring, ${labelB} on the outer ring`}>
        <circle cx={C} cy={C} r={R_OUT} fill="#111827" stroke="#4b5563" strokeWidth="2" />
        {/* Zodiac band */}
        {SIGNS.map((glyph, i) => {
          const edge1 = point(i * 30, R_OUT), edge2 = point(i * 30, R_ZODIAC);
          const mid = point(i * 30 + 15, (R_OUT + R_ZODIAC) / 2);
          return (
            <g key={i}>
              <line x1={edge1.x} y1={edge1.y} x2={edge2.x} y2={edge2.y} stroke="#4b5563" />
              <text x={mid.x} y={mid.y} fill={ELEMENT[i % 4]} fontSize="20" textAnchor="middle" dominantBaseline="central">{glyph}</text>
            </g>
          );
        })}
        <circle cx={C} cy={C} r={R_ZODIAC} fill="#1f2937" stroke="#4b5563" strokeWidth="1.5" />
        {/* Band separators */}
        <circle cx={C} cy={C} r={(R_B + R_A) / 2 + 2} fill="none" stroke="#374151" strokeDasharray="3 4" />
        <circle cx={C} cy={C} r={R_CORE} fill="#111827" stroke="#4b5563" strokeWidth="1.5" />
        {/* Houses of chart A */}
        {cusps && cusps.map((lon, i) => {
          const p1 = point(lon, R_CORE), p2 = point(lon, R_ZODIAC);
          const label = point(lon + (((cusps[(i + 1) % 12] - lon + 360) % 360) / 2), R_CORE + 12);
          const angle = i === 0 || i === 3 || i === 6 || i === 9;
          return (
            <g key={i}>
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={angle ? "#9ca3af" : "#374151"} strokeWidth={angle ? 1.5 : 1} />
              <text x={label.x} y={label.y} fill="#6b7280" fontSize="10" textAnchor="middle" dominantBaseline="central">{i + 1}</text>
            </g>
          );
        })}
        {/* Aspects between the two charts */}
        {background.map((x) => {
          const p1 = point(x.lonA, R_CORE - 4), p2 = point(x.lonB, R_CORE - 4);
          return (
            <line key={aspectKey(x)} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={x.color}
              strokeWidth={x.orb < 2 ? 2 : 1.2} strokeOpacity={selected ? 0.2 : x.orb < 2 ? 0.9 : 0.55}>
              <title>{aspectLabel(x, labelA, labelB)}</title>
            </line>
          );
        })}
        {selected && (() => {
          const a = point(selected.lonA, R_CORE - 4), b = point(selected.lonB, R_CORE - 4);
          const inner = point(selected.lonA, R_A - 15), outer = point(selected.lonB, R_B - 15);
          return <g aria-label={aspectLabel(selected, labelA, labelB)} data-selected-aspect={aspectKey(selected)}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={selected.color} strokeWidth="4" />
            <line x1={a.x} y1={a.y} x2={inner.x} y2={inner.y} stroke={COLOR_A} strokeWidth="2" />
            <line x1={b.x} y1={b.y} x2={outer.x} y2={outer.y} stroke={COLOR_B} strokeWidth="2" strokeDasharray="4 3" />
            <circle cx={a.x} cy={a.y} r="4" fill={COLOR_A} />
            <circle cx={b.x} cy={b.y} r="6" fill="none" stroke={COLOR_B} strokeWidth="2" />
          </g>;
        })()}
        <PlanetRing chart={chartA} r={R_A} color={COLOR_A} owner={labelA} highlighted={selected?.a} />
        <PlanetRing chart={chartB} r={R_B} color={COLOR_B} owner={labelB} highlighted={selected?.b} />
      </svg>
      <figcaption className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-gray-300">
        <span><span style={{ color: COLOR_A }}>●</span> {labelA} (inner{cusps ? ", with houses" : ""})</span>
        <span><span style={{ color: COLOR_B }}>●</span> {labelB} (outer)</span>
        <span className="text-gray-400">Lines: <span className="text-green-400">trine</span> · <span className="text-blue-400">sextile</span> · <span className="text-red-400">square/opposition</span> · <span className="text-slate-300">conjunction</span></span>
      </figcaption>
    </figure>
  );
}
