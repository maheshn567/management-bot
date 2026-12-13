// Loads knowledge files. A file in the local (gitignored) folder overrides the committed sample.
// Unknown or unsafe page ids fall back to the homepage guide.
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { PageType } from "./types.ts";

export type KnowledgeDirs = { knowledgeDir: string; localKnowledgeDir: string };

const SAFE_ID = /^[a-z0-9-]{1,80}$/;
const cache = new Map<string, string>();

async function readOne(path: string): Promise<string | undefined> {
  if (cache.has(path)) return cache.get(path);
  try {
    const text = await readFile(path, "utf8");
    cache.set(path, text);
    return text;
  } catch {
    return undefined;
  }
}

/** Reads a knowledge file, preferring the local copy. */
export async function readKnowledge(dirs: KnowledgeDirs, name: string): Promise<string | undefined> {
  return (await readOne(join(dirs.localKnowledgeDir, name))) ?? (await readOne(join(dirs.knowledgeDir, name)));
}

/** Synchronous JSON version, for small data files read once. */
export function readKnowledgeJson<T>(dirs: KnowledgeDirs, name: string): T {
  for (const dir of [dirs.localKnowledgeDir, dirs.knowledgeDir]) {
    try { return JSON.parse(readFileSync(join(dir, name), "utf8")) as T; } catch { /* try the next folder */ }
  }
  throw new Error(`Knowledge file ${name} is missing or not valid JSON.`);
}

export async function loadKnowledge(dirs: KnowledgeDirs, pageType: PageType, pageId: string): Promise<{ page: string; services: string }> {
  const services = (await readKnowledge(dirs, "services.md")) ?? "";
  const home = (await readKnowledge(dirs, "home.md")) ?? "";
  if (pageType !== "article" || !SAFE_ID.test(pageId)) return { page: home, services };
  const article = await readKnowledge(dirs, join("articles", `${pageId}.md`));
  return { page: article ?? home, services };
}
