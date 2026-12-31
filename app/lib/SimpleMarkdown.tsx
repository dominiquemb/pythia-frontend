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

// `sections` sets "## " headings apart from the "### " ones inside them, for long reports.
export function SimpleMarkdown({ text, renderText = (value) => value, sections = false }: { text: string; renderText?: RenderText; sections?: boolean }) {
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
    blocks.push(
      heading
        ? sections && heading[1].length < 3
          ? <h3 key={`h${blocks.length}`} className="!mt-10 border-t border-gray-600 pt-6 font-serif text-2xl font-bold text-white first:!mt-0 first:border-0 first:pt-0">{inline(heading[2], renderText)}</h3>
          : sections
            ? <h4 key={`h${blocks.length}`} className="!mt-8 text-lg font-semibold text-indigo-200">{inline(heading[2], renderText)}</h4>
            : <h3 key={`h${blocks.length}`} className="mt-2 text-lg font-semibold text-white">{inline(heading[2], renderText)}</h3>
        : <p key={`p${blocks.length}`}>{inline(line, renderText)}</p>,
    );
  }
  flush();
  return <div className="space-y-3 leading-relaxed text-gray-200">{blocks}</div>;
}
