import { useState, type FormEvent } from "react";
import type { ContactDetails } from "./api";

const TIMELINES = [
  { value: "", label: "When would you like to start? (optional)" },
  { value: "this_month", label: "This month" },
  { value: "this_quarter", label: "This quarter" },
  { value: "this_year", label: "This year" },
  { value: "exploring", label: "Just exploring" },
];

const field = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none";

export function ContactForm({ onSubmit, error, busy, companyName }: { onSubmit: (d: ContactDetails) => void; error?: string; busy: boolean; companyName: string }) {
  const [d, setD] = useState<ContactDetails>({ name: "", email: "", company: "", timeline: "", consent: false });
  const set = <K extends keyof ContactDetails>(k: K, v: ContactDetails[K]) => setD((prev) => ({ ...prev, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ ...d, company: d.company || undefined, timeline: d.timeline || undefined });
  };
  return (
    <form onSubmit={submit} className="mt-2 space-y-2 rounded-2xl border border-line bg-surface p-3 shadow-card">
      <input className={field} placeholder="Your name" autoComplete="name" required value={d.name} onChange={(e) => set("name", e.target.value)} aria-label="Your name" />
      <input className={field} placeholder="Work email" type="email" autoComplete="email" required value={d.email} onChange={(e) => set("email", e.target.value)} aria-label="Work email" />
      <input className={field} placeholder="Company (optional)" autoComplete="organization" value={d.company} onChange={(e) => set("company", e.target.value)} aria-label="Company" />
      <select className={field} value={d.timeline} onChange={(e) => set("timeline", e.target.value)} aria-label="Timeline">
        {TIMELINES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      <label className="flex items-start gap-2 text-xs text-muted">
        <input type="checkbox" className="mt-0.5 accent-accent" checked={d.consent} onChange={(e) => set("consent", e.target.checked)} required />
        <span>I agree that {companyName} can use these details to contact me about this conversation.</span>
      </label>
      {error && <p className="text-xs text-error" role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="w-full rounded-xl bg-flame px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
