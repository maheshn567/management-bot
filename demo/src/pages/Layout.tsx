import type { ReactNode } from "react";
import { COMPANY_NAME } from "../company";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <nav className="sticky top-0 z-30 border-b border-line-soft bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <a href="?page=home" className="text-lg font-bold tracking-tight">{COMPANY_NAME}<span className="text-accent">.</span></a>
          <div className="flex gap-6 text-sm text-muted">
            <a href="?page=home" className="hover:text-ink">Home</a>
            <a href="?page=article" className="hover:text-ink">Articles</a>
          </div>
        </div>
      </nav>
      <p className="bg-ink px-6 py-1.5 text-center text-xs text-white/80">Chatbot proof of concept. Demo pages, not the live website.</p>
      {children}
    </div>
  );
}
