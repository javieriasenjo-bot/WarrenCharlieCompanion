import { useState, type FormEvent } from "react";
import { answerQuestion } from "@/lib/answer-question";
import { searchTalks } from "@/lib/search-talks";
import type { TalkHit, TalkKind } from "@/data/talks/types";

const WAITING = [
  "Asking Warren and Charlie through my medium powers…",
  "Assessing Warren and Charlie's thoughts…",
  "Holding a séance in the shareholder letters…",
  "Waiting for Charlie to finish the longer answer…",
  "Shuffling the letters until one of them speaks…",
  "Knocking on the table. Two knocks for yes…",
];

function kindLabel(kind: TalkKind): string {
  if (kind === "meeting") return "Meeting";
  if (kind === "speech") return "Speech";
  if (kind === "interview") return "Interview";
  if (kind === "letter") return "Berkshire letter";
  if (kind === "partnership") return "Partnership letter";
  if (kind === "essay") return "Essay";
  if (kind === "caption") return "YouTube caption";
  return "Memo";
}

function sameLink(a: string, b: string): boolean {
  return a.replace(/\/$/, "") === b.replace(/\/$/, "");
}

function TalkLinks({ watchUrl, sourceUrl }: { watchUrl: string; sourceUrl: string }) {
  const watch = watchUrl || (/youtube\.com|youtu\.be/.test(sourceUrl) ? sourceUrl : "");
  const source = sourceUrl && !sameLink(sourceUrl, watch) ? sourceUrl : "";
  if (!watch && !source) return null;
  const sourceName = source.includes("buffett.cnbc.com") ? "CNBC archive" : "Source";
  return (
    <p className="mt-2 flex flex-wrap gap-3 text-sm">
      {watch ? (
        <a className="text-pine" href={watch} target="_blank" rel="noreferrer">
          Watch
        </a>
      ) : null}
      {source ? (
        <a className="text-pine" href={source} target="_blank" rel="noreferrer">
          {sourceName}
        </a>
      ) : null}
    </p>
  );
}

export function CompanionApp() {
  const [query, setQuery] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [hits, setHits] = useState<TalkHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(WAITING[0]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const topic = query.trim().replace(/^[,\s]+|[?.!\s]+$/g, "");
    if (topic.length < 2 || busy) return;
    const q = `What would Warren and Charlie say of ${topic}?`;
    setBusy(true);
    setError(null);
    setAnswer(null);
    setHits(null);
    setAsked(q);
    setWaiting(WAITING[Math.floor(Math.random() * WAITING.length)]);
    try {
      const found = await searchTalks({ data: { query: q, limit: 8 } });
      if (!found.ok) {
        setError(found.error);
        return;
      }
      setHits(found.hits);
      if (found.hits.length === 0) {
        setAnswer("I looked through the files we have and could not find a sentence of theirs on this. I would rather say that than guess.");
        return;
      }
      const res = await answerQuestion({ data: { question: q, hits: found.hits } });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setAnswer(res.answer);
    } catch {
      setError("The reading did not finish. If any sentences are below, those are still theirs.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="border-b border-rule bg-paper">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
          <div className="flex shrink-0 -space-x-3">
            <img src="/favicon.svg" alt="Warren Buffett" className="size-14 rounded-full ring-2 ring-paper" />
            <img src="/charlie.svg" alt="Charlie Munger" className="size-14 rounded-full ring-2 ring-paper" />
          </div>
          <div>
            <p className="font-serif text-lg leading-tight font-medium md:text-xl">Warren and Charlie Companion</p>
            <p className="mt-1 text-sm text-mute">Their words, on business and on life.</p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="font-serif text-3xl font-medium leading-tight">
          Seek the wisdom of Warren Buffett and Charlie Munger
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink">
          Type the subject. The question is already written. The answer is in their words, and the passages sit
          underneath.
        </p>
        <form className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-stretch" onSubmit={onSubmit}>
          <label className="flex min-h-12 min-w-0 flex-1 flex-wrap items-center gap-x-2 rounded-lg border border-rule bg-sheet px-3 py-2" htmlFor="q">
            <span className="font-serif text-base leading-snug">What would Warren and Charlie say of</span>
            <input
              id="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="bitcoin"
              className="h-9 min-w-32 flex-1 bg-transparent text-base outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={busy || query.trim().length < 2}
            className="h-12 shrink-0 rounded-lg bg-pine px-4 text-sm font-medium text-pine-ink disabled:opacity-50"
          >
            {busy ? "Reading…" : "Ask"}
          </button>
        </form>

        {error ? <p className="mt-4 text-sm text-warn">{error}</p> : null}

        {busy ? <p className="mt-6 text-sm text-mute">{waiting}</p> : null}

        {answer ? (
          <article className="mt-8">
            {asked ? <p className="text-sm text-mute">{asked}</p> : null}
            {answer.split(/\n{2,}/).map((paragraph) => (
              <p key={paragraph.slice(0, 48)} className="mt-4 font-serif text-lg leading-relaxed">
                {paragraph}
              </p>
            ))}
            <p className="mt-4 text-sm text-mute">Their record, not advice.</p>
          </article>
        ) : null}

        {hits && hits.length > 0 ? (
          <section className="mt-8 space-y-3">
            <h2 className="font-serif text-lg font-medium">Where this comes from</h2>
            {hits.map((hit) => (
              <article key={hit.id} className="shadow-sheet rounded-3xl bg-sheet p-4">
                <p className="text-sm text-mute">
                  {kindLabel(hit.kind)} · {hit.year || "undated"}
                </p>
                <h3 className="mt-1 font-serif text-lg font-medium leading-snug">{hit.title}</h3>
                <blockquote className="mt-3 font-serif leading-relaxed">{hit.excerpt}</blockquote>
                {hit.kind === "caption" ? (
                  <p className="mt-2 text-sm text-mute">Automatic transcript. A word may be misheard.</p>
                ) : null}
                <TalkLinks watchUrl={hit.watchUrl} sourceUrl={hit.sourceUrl} />
              </article>
            ))}
          </section>
        ) : null}
      </main>

      <footer className="mt-8 border-t-2 border-warn bg-warn/10">
        <p className="mx-auto max-w-3xl px-4 py-4 text-sm leading-snug font-medium text-ink">
          <span className="text-warn">This site owns no copyright.</span> The words and the thinking belong to Warren
          Buffett and Charlie Munger. Where a publisher or an estate holds the legal right, that right stays with
          them. Nothing here is a claim of ownership. Write to{" "}
          <a className="underline" href="mailto:info@warrenandcharlie.ai">
            info@warrenandcharlie.ai
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
