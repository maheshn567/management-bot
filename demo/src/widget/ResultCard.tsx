import type { Result } from "./api";

export function ResultCard({ result, companyName }: { result: Result; companyName: string }) {
  const { level } = result;
  return (
    <div className="mt-2 rounded-2xl border border-line bg-surface p-4 shadow-card">
      <p className="text-xs font-semibold uppercase tracking-wide text-label">Your AI readiness · quick estimate</p>
      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-flame text-lg font-bold text-white" aria-hidden>
          {level.id}
        </div>
        <div>
          <p className="font-semibold leading-tight">Level {level.id} of 5: {level.name}</p>
          <p className="text-sm text-muted">{level.description}</p>
        </div>
      </div>
      <div className="mt-2 flex gap-1" aria-label={`Level ${level.id} of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= level.id ? "bg-accent" : "bg-track"}`} />
        ))}
      </div>
      {level.provisional && <p className="mt-2 text-xs text-muted">Rough estimate: a few questions were skipped.</p>}

      <p className="mt-4 text-sm font-semibold">What you need</p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
        {result.needs.map((n) => <li key={n}>{n}</li>)}
      </ul>

      <p className="mt-4 text-sm font-semibold">How {companyName} can help</p>
      <div className="mt-2 space-y-2">
        {result.services.map((s) => (
          <div key={s.key} className="rounded-xl border border-line-soft bg-paper p-3">
            <p className="text-sm font-semibold">{s.title}</p>
            <p className="mt-1 text-sm text-ink">{s.reason}</p>
            <p className="mt-1 text-xs text-muted">{s.description}</p>
          </div>
        ))}
      </div>

      <a href={result.fullAssessmentUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-semibold text-accent underline-offset-2 hover:underline">
        Take the full AI readiness assessment →
      </a>
    </div>
  );
}
