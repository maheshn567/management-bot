import source from "../../../knowledge/articles/ai-agents-for-business.md?raw";
import { ChatWidget } from "../widget/ChatWidget";
import { Layout } from "./Layout";
import { COMPANY_NAME } from "../company";
import { Markdown } from "./Markdown";

export function Article() {
  return (
    <Layout>
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-accent">Article</p>
        <Markdown source={source} />
      </main>
      <ChatWidget pageId="ai-agents-for-business" pageType="article" companyName={COMPANY_NAME} />
    </Layout>
  );
}
