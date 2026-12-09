type Position = { longitude: number; speed?: number };
export type SynastryChart = {
  positions?: Record<string, Position>;
  houses?: { cusps?: number[]; ascendant?: number | null; system?: string | null } | null;
  meta?: { inputs?: { time?: string } };
};

// Houses need a real birth time. Charts saved at 12:00 (the unknown-time default) get none.
// Shared snapshots carry no birth time; the server already removed their houses when unknown.
export function knownHouses(chart: SynastryChart) {
  const time = chart.meta?.inputs?.time?.trim();
  if (time !== undefined && (!time || /^12:00(:00)?$/.test(time))) return null;
  const cusps = chart.houses?.cusps;
  if (!Array.isArray(cusps) || cusps.length < 12 || !cusps.slice(0, 12).every(Number.isFinite)) return null;
  const twelve = cusps.slice(0, 12);
  // Whole Sign cusps start at 0° of the rising sign, so the 1st cusp isn't the Ascendant there.
  const saved = chart.houses?.ascendant;
  const ascendant = typeof saved === "number" && Number.isFinite(saved) ? saved : chart.houses?.system === "W" ? undefined : twelve[0];
  return { cusps: twelve, ascendant };
}

const PLANETS = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto", "North Node", "Chiron"];
const POINTS = [...PLANETS, "Ascendant"];
const ASPECTS = [
  { name: "conjunction", angle: 0, orb: 8, color: "#cbd5e1" },
  { name: "opposition", angle: 180, orb: 8, color: "#f87171" },
  { name: "trine", angle: 120, orb: 7, color: "#4ade80" },
  { name: "square", angle: 90, orb: 7, color: "#f87171" },
  { name: "sextile", angle: 60, orb: 5, color: "#60a5fa" },
];
export type AspectReference = { a: string; b: string; aspect: string; orb: number };
export type WheelAspect = AspectReference & { lonA: number; lonB: number; color: string };

export function chartPoints(chart: SynastryChart) {
  return POINTS.flatMap((name) => {
    const position = name === "Ascendant" ? { longitude: knownHouses(chart)?.ascendant } : chart.positions?.[name];
    const lon = position?.longitude;
    if (typeof lon !== "number" || !Number.isFinite(lon)) return [];
    return [{ name, lon: ((lon % 360) + 360) % 360, retro: (chart.positions?.[name]?.speed ?? 0) < 0 }];
  });
}

export function interAspects(a: SynastryChart, b: SynastryChart): WheelAspect[] {
  const found: WheelAspect[] = [];
  const second = chartPoints(b);
  for (const x of chartPoints(a)) for (const y of second) {
    const distance = Math.abs(x.lon - y.lon);
    const separation = Math.min(distance, 360 - distance);
    const match = ASPECTS.find(({ angle, orb }) => Math.abs(separation - angle) <= orb);
    if (match) found.push({
      a: x.name, b: y.name, lonA: x.lon, lonB: y.lon,
      aspect: match.name, color: match.color, orb: Math.round(Math.abs(separation - match.angle) * 10) / 10,
    });
  }
  return found.sort((x, y) => x.orb - y.orb);
}

export const aspectKey = ({ a, b, aspect }: AspectReference) => [a, aspect, b].join(":");
export const aspectLabel = (aspect: AspectReference, labelA: string, labelB: string) =>
  `${labelA}’s ${aspect.a} ${aspect.aspect} ${labelB}’s ${aspect.b} · ${aspect.orb.toFixed(1)}° orb`;

const planet = POINTS.join("|");
const names: Record<string, string> = {
  conjunct: "conjunction", conjunction: "conjunction", conjoins: "conjunction",
  opposite: "opposition", opposition: "opposition", opposes: "opposition",
  trine: "trine", trines: "trine", square: "square", squares: "square",
  sextile: "sextile", sextiles: "sextile",
};
const pointName = (name: string) => POINTS.find((point) => point.toLowerCase() === name.toLowerCase());
const quoted = (text: string) => text.replace(/['’]/g, "'").toLowerCase();
const escape = (text: string) => text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");

export function legacyAspectMentions(text: string, aspects: WheelAspect[], labelA: string, labelB: string) {
  const people = [labelA, labelB].map((label) => escape(quoted(label))).filter(Boolean).join("|");
  const owner = people ? String.raw`(?:((?:${people}))['’]s\s+)?` : "()";
  const pattern = new RegExp(
    String.raw`\b${owner}(${planet})\s+(?:(?:is|in|forms)\s+(?:a\s+)?)?(${Object.keys(names).join("|")})(?:\s+(?:to|with))?\s+${owner}(${planet})\b`,
    "gi",
  );
  const side = (name?: string) => {
    if (!name || quoted(labelA) === quoted(labelB)) return undefined;
    if (quoted(name) === quoted(labelA)) return "a";
    if (quoted(name) === quoted(labelB)) return "b";
  };
  return Array.from(text.replace(/’/g, "'").matchAll(pattern)).flatMap((match) => {
    const [, firstOwner, first, kind, secondOwner, second] = match;
    const ownerA = side(firstOwner);
    const ownerB = side(secondOwner);
    if (ownerA && ownerA === ownerB) return [];
    const direct = ownerA !== "b" && ownerB !== "a";
    const reverse = ownerA !== "a" && ownerB !== "b";
    const candidates = aspects.filter((x) => x.aspect === names[kind.toLowerCase()] && (
      (direct && x.a === pointName(first) && x.b === pointName(second)) ||
      (reverse && x.b === pointName(first) && x.a === pointName(second))
    ));
    return candidates.length === 1 ? [{ index: match.index, length: match[0].length, aspect: candidates[0] }] : [];
  });
}
