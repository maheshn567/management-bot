import { ChatWidget } from "../widget/ChatWidget";
import { Layout } from "./Layout";
import { COMPANY_NAME } from "../company";

export function Home() {
  return (
    <Layout>
      <main className="mx-auto max-w-6xl px-6 py-24">
        <p className="text-sm font-semibold uppercase tracking-widest text-accent">AI for your business</p>
        <h1 className="mt-4 max-w-3xl text-5xl font-semibold tracking-tight md:text-6xl">
          Put AI to work, with a team that runs it with you.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted">
          Advisory, engineering and managed services, plus ready-made AI products for support, training and research.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            ["Get a plan", "Senior advisors map where AI helps most and what to do first."],
            ["Build it", "Engineers join your team and ship AI on your own data."],
            ["Run it", "We keep your AI accurate, safe and cost-controlled."],
          ].map(([title, text]) => (
            <div key={title} className="rounded-3xl border border-line bg-surface p-6 shadow-card">
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="mt-2 text-muted">{text}</p>
            </div>
          ))}
        </div>
        <p className="mt-16 text-muted">Questions? Ask the assistant in the corner. It can also check your AI readiness in about a minute.</p>
      </main>
      <ChatWidget pageId="home" pageType="home" companyName={COMPANY_NAME} />
    </Layout>
  );
}
