// Synastry bi-wheel: chart A on the inner ring (with its houses), chart B on the outer ring,
// and lines in the centre for the aspects between them. Same orientation as the rest of the app
// (0° Aries at the left, counter-clockwise).

type Position = { longitude: number; speed?: number };
type Chart = { positions?: Record<string, Position>; houses?: { cusps?: number[]; ascendant?: number } | null };

// \uFE0E asks for the plain text glyph instead of an emoji tile.
const SIGNS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((g) => g + "\uFE0E");
const ELEMENT = ["#ef4444", "#10b981", "#f59e0b", "#8b5cf6"]; // fire, earth, air, water (Aries = fire)
const GLYPH: Record<string, string> = {
  Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂", Jupiter: "♃", Saturn: "♄",
  Uranus: "♅", Neptune: "♆", Pluto: "♇", "North Node": "☊", "South Node": "☋", Chiron: "⚷",
};
const POINTS = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto", "North Node", "Chiron"];
const ASPECTS = [
  { name: "conjunction", angle: 0, orb: 8, color: "#cbd5e1" },
  { name: "opposition", angle: 180, orb: 8, color: "#f87171" },
  { name: "trine", angle: 120, orb: 7, color: "#4ade80" },
  { name: "square", angle: 90, orb: 7, color: "#f87171" },
  { name: "sextile", angle: 60, orb: 5, color: "#60a5fa" },
];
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

function planetsOf(chart: Chart) {
  return POINTS.filter((n) => typeof chart.positions?.[n]?.longitude === "number")
    .map((n) => ({ name: n, lon: chart.positions![n].longitude, retro: (chart.positions![n].speed ?? 0) < 0 }));
}

export function interAspects(a: Chart, b: Chart) {
  const pa = planetsOf(a), pb = planetsOf(b);
  const found: { a: string; b: string; lonA: number; lonB: number; aspect: (typeof ASPECTS)[number]; orb: number }[] = [];
  for (const x of pa) for (const y of pb) {
    let sep = Math.abs(x.lon - y.lon) % 360;
    if (sep > 180) sep = 360 - sep;
    const asp = ASPECTS.find((t) => Math.abs(sep - t.angle) <= t.orb);
    if (asp) found.push({ a: x.name, b: y.name, lonA: x.lon, lonB: y.lon, aspect: asp, orb: Math.abs(sep - asp.angle) });
  }
  return found.sort((m, n) => m.orb - n.orb);
}

function PlanetRing({ chart, r, color, owner }: { chart: Chart; r: number; color: string; owner: string }) {
  return (
    <g>
      {spread(planetsOf(chart)).map((p) => {
        const tickIn = point(p.lon, r - 20);
        const tickOut = point(p.lon, r - 14);
        const at = point(p.shown, r);
        const retro = planetsOf(chart).find((x) => x.name === p.name)?.retro;
        return (
          <g key={p.name}>
            <title>{`${owner}: ${p.name} ${Math.floor(p.lon % 30)}° ${["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"][Math.floor(p.lon / 30) % 12]}${retro ? " (retrograde)" : ""}`}</title>
            <line x1={tickIn.x} y1={tickIn.y} x2={tickOut.x} y2={tickOut.y} stroke={color} strokeWidth="2" />
            <text x={at.x} y={at.y} fill={color} fontSize="19" textAnchor="middle" dominantBaseline="central">
              {GLYPH[p.name] ? GLYPH[p.name] + "\uFE0E" : p.name.slice(0, 2)}
            </text>
            {retro && <text x={at.x + 10} y={at.y + 9} fill={color} fontSize="9" textAnchor="middle">℞</text>}
          </g>
        );
      })}
    </g>
  );
}

export function BiWheel({ chartA, chartB, labelA, labelB }: { chartA: Chart; chartB: Chart; labelA: string; labelB: string }) {
  const aspects = interAspects(chartA, chartB).slice(0, 18);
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
        {aspects.map((x, i) => {
          const p1 = point(x.lonA, R_CORE - 4), p2 = point(x.lonB, R_CORE - 4);
          return (
            <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={x.aspect.color}
              strokeWidth={x.orb < 2 ? 2 : 1.2} strokeOpacity={x.orb < 2 ? 0.9 : 0.55}>
              <title>{`${labelA}'s ${x.a} ${x.aspect.name} ${labelB}'s ${x.b} (orb ${x.orb.toFixed(1)}°)`}</title>
            </line>
          );
        })}
        <PlanetRing chart={chartA} r={R_A} color={COLOR_A} owner={labelA} />
        <PlanetRing chart={chartB} r={R_B} color={COLOR_B} owner={labelB} />
      </svg>
      <figcaption className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-gray-300">
        <span><span style={{ color: COLOR_A }}>●</span> {labelA} (inner{cusps ? ", with houses" : ""})</span>
        <span><span style={{ color: COLOR_B }}>●</span> {labelB} (outer)</span>
        <span className="text-gray-400">Lines: <span className="text-green-400">trine</span> · <span className="text-blue-400">sextile</span> · <span className="text-red-400">square/opposition</span> · <span className="text-slate-300">conjunction</span></span>
      </figcaption>
    </figure>
  );
}
