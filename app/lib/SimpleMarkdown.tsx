import { Fragment, type ReactNode } from "react";

// Renders the small Markdown subset the AI returns (paragraphs, **bold**, *italic*, "- " bullets)
// as React elements, without injecting HTML.
type RenderText = (text: string) => ReactNode;

function inline(text: string, renderText: RenderText): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={i}>{renderText(part.slice(2, -2))}</strong>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={i}>{renderText(part.slice(1, -1))}</em>;
    return <Fragment key={i}>{renderText(part)}</Fragment>;
  });
}

const anchor = (title: string) => `read-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

// Scrolls there itself: a plain #link goes through the router, which puts the page back where it was.
const jump = (e: { preventDefault: () => void; currentTarget: HTMLAnchorElement }) => {
  const target = document.getElementById(e.currentTarget.hash.slice(1));
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView();
  target.focus({ preventScroll: true });
};

/** Links to every section of a long report, and to its months if it has them. */
function Contents({ text }: { text: string }) {
  const titles = (pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m[1].replace(/\*/g, "").trim());
  const sections = titles(/^##\s+(.+)$/gm), months = titles(/^###\s+((?:January|February|March|April|May|June|July|August|September|October|November|December)\b(?!\s+\d).*)$/gm); // not "January 12, …"
  if (sections.length < 4) return null;
  const link = "flex min-h-11 items-center rounded-lg bg-gray-900 px-3 text-sm text-indigo-200 hover:bg-gray-700 hover:text-white";
  return (
    <nav id="read-contents" tabIndex={-1} aria-label="Contents" className="scroll-mt-4 space-y-4 rounded-lg border border-gray-600 p-4 outline-none">
      <p className="font-semibold text-white">Jump to</p>
      <ul className="flex flex-wrap gap-2">{sections.map((t) => <li key={t}><a href={`#${anchor(t)}`} onClick={jump} className={link}>{t}</a></li>)}</ul>
      {months.length === 12 && (
        <ul aria-label="Months" className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {months.map((t) => <li key={t}><a href={`#${anchor(t)}`} onClick={jump} aria-label={t.split(/\W/)[0]} className={`${link} justify-center`}>{t.slice(0, 3)}</a></li>)}
        </ul>
      )}
    </nav>
  );
}

// `contents` puts jump links above the text. `sections` sets "## " headings apart from the "### " ones inside them, for long reports.
export function SimpleMarkdown({ text, renderText = (value) => value, sections = false, contents = false }: { text: string; renderText?: RenderText; sections?: boolean; contents?: boolean }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (!bullets.length) return;
    blocks.push(
      <ul key={`ul${blocks.length}`} className="list-disc space-y-1 pl-6">
        {bullets.map((b, i) => <li key={i}>{inline(b, renderText)}</li>)}
      </ul>,
    );
    bullets = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (/^[-*•]\s+/.test(line)) { bullets.push(line.replace(/^[-*•]\s+/, "")); continue; }
    flush();
    if (!line) continue;
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const target = heading && contents ? { id: anchor(heading[2].replace(/\*/g, "").trim()), tabIndex: -1 } : {};
    blocks.push(
      heading
        ? sections && heading[1].length < 3
          ? <div key={`h${blocks.length}`} className="!mt-10 flex items-baseline justify-between gap-4 border-t border-gray-600 pt-6 first:!mt-0 first:border-0 first:pt-0">
              <h3 {...target} className="scroll-mt-4 font-serif text-2xl font-bold text-white outline-none">{inline(heading[2], renderText)}</h3>
              {contents && blocks.length > 0 && <a href="#read-contents" onClick={jump} aria-label="Back to contents" className="shrink-0 py-2 text-sm text-indigo-300 hover:text-white">↑ Contents</a>}
            </div>
          : sections
            ? <h4 key={`h${blocks.length}`} {...target} className="!mt-8 scroll-mt-4 outline-none text-lg font-semibold text-indigo-200">{inline(heading[2], renderText)}</h4>
            : <h3 key={`h${blocks.length}`} className="mt-2 text-lg font-semibold text-white">{inline(heading[2], renderText)}</h3>
        : <p key={`p${blocks.length}`}>{inline(line, renderText)}</p>,
    );
  }
  flush();
  const body = <div className="space-y-3 leading-relaxed text-gray-200">{blocks}</div>;
  return contents ? <><Contents text={text} />{body}</> : body;
}
