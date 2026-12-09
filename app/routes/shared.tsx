import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAspectLinks } from "../lib/AspectLinks";
import type { AspectReference, SynastryChart } from "../lib/synastryAspects";
import { MatchHeader, RELATIONSHIPS } from "../lib/MatchHeader";
import { SimpleMarkdown } from "../lib/SimpleMarkdown";

export function meta() {
  return [{ title: "Synastry comparison · Pythia" }];
}

type Shared = {
  labelA: string; labelB: string;
  photoA: string | null; photoB: string | null;
  chartA: SynastryChart | null; chartB: SynastryChart | null;
  aspects?: AspectReference[];
  readingSource?: "library" | "ai";
  pros: string[]; cons: string[];
  relationship: string; summary: string; createdAt: string;
};

// Public page for a shared comparison. No sign-in.
export default function SharedComparison() {
  const { token } = useParams();
  const [data, setData] = useState<Shared | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URI}/shared/${encodeURIComponent(token || "")}`)
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error || "This comparison couldn't be loaded.");
        setData(json);
        document.title = `${json.labelA} ✦ ${json.labelB} · Pythia`;
      })
      .catch((e) => setError(e instanceof Error ? e.message : "This comparison couldn't be loaded."));
  }, [token]);

  const aspectLinks = useAspectLinks({
    chartA: data?.chartA, chartB: data?.chartB,
    labelA: data?.labelA || "", labelB: data?.labelB || "",
    references: data?.aspects, context: token || "",
  });

  return (
    <main className="min-h-screen bg-gray-900 p-4 font-sans text-white sm:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <nav className="flex items-center justify-between">
          <Link to="/home" className="font-serif text-2xl font-bold tracking-wider">Pythia</Link>
          <Link to="/home" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-700">Compare your own charts</Link>
        </nav>

        {error && <p role="alert" className="rounded-xl bg-gray-800 p-6 text-center text-gray-200">{error}</p>}
        {!data && !error && <p role="status" className="p-6 text-center text-gray-400">Loading…</p>}

        {data && (
          <>
            <MatchHeader
              left={{ label: data.labelA, photo: data.photoA }}
              right={{ label: data.labelB, photo: data.photoB }}
              pros={data.pros || []} cons={data.cons || []} state="done" renderText={aspectLinks.renderText}
            />
            {data.readingSource === "library" && (
              <p role="note" className="rounded-lg border border-indigo-800 bg-indigo-950/60 px-4 py-3 text-sm text-indigo-100">
  No AI was used to create this comparison chart or its descriptions. They are built from Pythia’s interpretation library and the calculated aspects between the two charts.
</p>
            )}
            <article className="space-y-3 rounded-xl bg-gray-800 p-6 shadow-2xl shadow-indigo-900/50 sm:p-8">
              <h1 className="font-serif text-3xl font-bold">{data.labelA} ✦ {data.labelB}</h1>
              <p className="text-sm text-indigo-300">
                {RELATIONSHIPS[data.relationship] || data.relationship} · {new Date(data.createdAt).toLocaleDateString()}
              </p>
              <SimpleMarkdown text={data.summary} renderText={aspectLinks.renderText} />
              <p className="pt-2 text-xs text-gray-500">{data.readingSource === "library" ? "An astrology reading from Pythia’s interpretation library, for entertainment." : "An AI-written astrology reading for entertainment. Made with Pythia."}</p>
            </article>
            {aspectLinks.wheel}
          </>
        )}
      </div>
    </main>
  );
}
