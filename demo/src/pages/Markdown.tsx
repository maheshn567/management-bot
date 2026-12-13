// A tiny renderer for the sample article (headings, lists, paragraphs, bold, italics).
import type { ReactNode } from "react";

const inline = (t: string): ReactNode[] =>
  t.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((p, i) =>
    p.startsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p.startsWith("*") && p.length > 1 ? <em key={i}>{p.slice(1, -1)}</em> : p);

export function Markdown({ source }: { source: string }) {
  const out: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{inline(it)}</li>);
    out.push(list.ordered ? <ol key={out.length} className="my-4 list-decimal space-y-2 pl-6">{items}</ol> : <ul key={out.length} className="my-4 list-disc space-y-2 pl-6">{items}</ul>);
    list = null;
  };
  for (const line of source.split("\n")) {
    const ul = line.match(/^- (.*)/);
    const ol = line.match(/^\d+\. (.*)/);
    if (ul || ol) {
      const ordered = !!ol;
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; }
      list.items.push((ul ?? ol)![1]);
      continue;
    }
    flush();
    if (line.startsWith("# ")) out.push(<h1 key={out.length} className="text-4xl font-semibold tracking-tight md:text-5xl">{line.slice(2)}</h1>);
    else if (line.startsWith("## ")) out.push(<h2 key={out.length} className="mt-10 text-2xl font-semibold tracking-tight">{line.slice(3)}</h2>);
    else if (line.trim()) out.push(<p key={out.length} className="my-4 text-lg leading-relaxed text-muted">{inline(line)}</p>);
  }
  flush();
  return <>{out}</>;
}
