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

export function SimpleMarkdown({ text, renderText = (value) => value }: { text: string; renderText?: RenderText }) {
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
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    blocks.push(
      heading
        ? <h3 key={`h${blocks.length}`} className="mt-2 text-lg font-semibold text-white">{inline(heading[1], renderText)}</h3>
        : <p key={`p${blocks.length}`}>{inline(line, renderText)}</p>,
    );
  }
  flush();
  return <div className="space-y-3 leading-relaxed text-gray-200">{blocks}</div>;
}
