import { ChatWidget } from "../widget/ChatWidget";
import { Layout } from "./Layout";
import { COMPANY_NAME } from "../company";
import { Markdown } from "./Markdown";

// Every article in knowledge/articles/, plus any in the local (gitignored) folder, which win on the same name.
const files = {
  ...import.meta.glob<string>("../../../knowledge/articles/*.md", { eager: true, query: "?raw", import: "default" }),
  ...import.meta.glob<string>("../../../knowledge.local/articles/*.md", { eager: true, query: "?raw", import: "default" }),
};
const articles = new Map<string, string>();
for (const [path, source] of Object.entries(files)) articles.set(path.split("/").pop()!.replace(/\.md$/, ""), source);

const DEFAULT_ID = "ai-agents-for-business";
const titleOf = (source: string) => source.match(/^# (.+)$/m)?.[1] ?? "Untitled";

export function Article() {
  const requested = new URLSearchParams(location.search).get("article") ?? DEFAULT_ID;
  const id = articles.has(requested) ? requested : DEFAULT_ID;
  const source = articles.get(id) ?? "";

  return (
    <Layout>
      <main className="mx-auto max-w-2xl px-6 py-16">
        <nav aria-label="Test articles" className="mb-10 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-label">Test article:</span>
          {[...articles.keys()].sort().map((key) => (
            <a
              key={key}
              href={`?page=article&article=${key}`}
              aria-current={key === id ? "page" : undefined}
              className={`rounded-full border px-3 py-1 ${key === id ? "border-accent bg-accent text-white" : "border-line hover:border-accent"}`}
            >
              {titleOf(articles.get(key)!)}
            </a>
          ))}
        </nav>
        <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-accent">Article</p>
        <Markdown source={source} />
      </main>
      {/* key: a new article starts a new conversation */}
      <ChatWidget key={id} pageId={id} pageType="article" companyName={COMPANY_NAME} />
    </Layout>
  );
}
