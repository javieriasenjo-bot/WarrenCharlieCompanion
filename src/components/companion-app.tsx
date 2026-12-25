import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowUpRight, BookOpen, Scale, Search } from "lucide-react";
import {
  businessTests,
  letterUrl,
  letterYears,
  lettersIndexUrl,
  matchingPassages,
  notices,
  passageById,
  passages,
  type Passage,
} from "@/data/record";
import type { CompanionAnswer, TestAnswer, Verdict } from "@/lib/answer-types";
import { askCompanion } from "@/lib/ask-companion";
import { searchTalks } from "@/lib/search-talks";
import catalog from "@/data/talks/catalog.json";
import type { TalkHit, TalkKind, TalkMeta } from "@/data/talks/types";

type View = "ask" | "business" | "shelf";

type HistoryItem = {
  id: string;
  title: string;
  mode: "market" | "business";
  question: string;
  company: string;
  ticker: string;
  userFacts: string;
  passages: string[];
  answer: CompanionAnswer;
  hits?: TalkHit[];
};

const HISTORY_KEY = "warren-companion-history-v1";
const TALK_CATALOG = catalog as TalkMeta[];

function countKind(kind: TalkKind): number {
  return TALK_CATALOG.reduce((n, talk) => n + (talk.kind === kind ? 1 : 0), 0);
}

const MARKET_PROMPTS = [
  {
    label: "A falling quote",
    text: "A stock I own fell hard, and the business reports look unchanged. What do the letters say about the quote?",
  },
  {
    label: "An excited market",
    text: "Prices look far above the businesses, and the mood is excited. Which checked letter speaks to that?",
  },
  {
    label: "Derivatives",
    text: "How do the letters say an investor should treat derivatives?",
  },
];

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryItem[];
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

function verdictLabel(verdict: Verdict): string {
  if (verdict === "meets") return "Supported";
  if (verdict === "does-not-meet") return "Cuts against";
  return "Not established";
}

function verdictClass(verdict: Verdict): string {
  if (verdict === "meets") return "bg-pine-soft text-pine";
  if (verdict === "does-not-meet") return "bg-paper text-warn";
  return "bg-paper text-mute";
}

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

function TalkList({ hits }: { hits: TalkHit[] }) {
  if (hits.length === 0) return null;
  return (
    <div className="space-y-3">
      {hits.map((hit) => (
        <article key={`${hit.id}-${hit.excerpt.slice(0, 24)}`} className="shadow-sheet rounded-3xl bg-sheet p-4">
          <p className="text-sm text-mute">
            {kindLabel(hit.kind)} · {hit.year || "undated"}
          </p>
          <h3 className="mt-1 font-serif text-lg font-medium leading-snug">{hit.title}</h3>
          <blockquote className="mt-3 font-serif leading-relaxed">{hit.excerpt}</blockquote>
          {hit.kind === "caption" ? (
            <p className="mt-2 text-sm text-mute">Automatic YouTube caption. A word may be misheard.</p>
          ) : null}
          <TalkLinks watchUrl={hit.watchUrl} sourceUrl={hit.sourceUrl} />
        </article>
      ))}
    </div>
  );
}

function tally(tests: TestAnswer[]): string {
  const supported = tests.filter((t) => t.verdict === "meets").length;
  const against = tests.filter((t) => t.verdict === "does-not-meet").length;
  const open = tests.length - supported - against;
  return `${supported} of ${tests.length} checked tests are supported by a sentence we opened. ${against} cut against the test. ${open} are not established. A blank is not a yes. This is not a recommendation to buy or sell.`;
}

function PassageBlock({ passage }: { passage: Passage }) {
  return (
    <article className="shadow-sheet rounded-3xl bg-sheet p-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-medium leading-snug">{passage.title}</h3>
          <p className="mt-1 text-sm text-mute">{passage.source}</p>
        </div>
        <a
          className="inline-flex h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm text-pine"
          href={passage.url}
          target="_blank"
          rel="noreferrer"
        >
          Original
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </header>
      <p className="mt-3 text-sm leading-relaxed text-ink">{passage.note}</p>
      <ul className="mt-4 space-y-3">
        {passage.quotes.map((quote) => (
          <li key={quote.slice(0, 48)} className="border-l-2 border-rule pl-3">
            <blockquote className="font-serif text-base leading-relaxed">{quote}</blockquote>
          </li>
        ))}
      </ul>
    </article>
  );
}

function ClaimList({
  items,
}: {
  items: { reading: string | null; evidenceQuote: string | null; evidenceUrl: string | null; fromUser: boolean }[];
}) {
  if (items.length === 0) {
    return (
      <p className="text-sm leading-relaxed text-mute">
        Nothing about this case was confirmed on a page we opened. What stands is the checked letter, not a guess.
      </p>
    );
  }
  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li key={`${item.evidenceQuote}-${item.evidenceUrl}`} className="border-t border-rule pt-4 first:border-t-0 first:pt-0">
          {item.reading ? <p className="leading-relaxed">{item.reading}</p> : null}
          {item.evidenceQuote ? (
            <blockquote className="mt-2 font-serif leading-relaxed text-ink">{item.evidenceQuote}</blockquote>
          ) : null}
          <p className="mt-2 text-sm text-mute">
            {item.fromUser ? (
              "Taken from the facts you pasted. Not checked against a filing."
            ) : item.evidenceUrl ? (
              <a className="underline decoration-rule underline-offset-4" href={item.evidenceUrl} target="_blank" rel="noreferrer">
                {item.evidenceUrl.replace(/^https:\/\//, "")}
              </a>
            ) : null}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function CompanionApp() {
  const [view, setView] = useState<View>("ask");
  const [question, setQuestion] = useState(MARKET_PROMPTS[0].text);
  const [company, setCompany] = useState("");
  const [ticker, setTicker] = useState("");
  const [marketFacts, setMarketFacts] = useState("");
  const [businessFacts, setBusinessFacts] = useState("");
  const [bizQuestion, setBizQuestion] = useState("");
  const [shelfQuery, setShelfQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [liveTalks, setLiveTalks] = useState<TalkHit[]>([]);
  const [liveMode, setLiveMode] = useState<"market" | "business" | null>(null);
  const [talkKind, setTalkKind] = useState<"all" | TalkKind>("all");
  const [shelfHits, setShelfHits] = useState<TalkHit[] | null>(null);
  const [shelfSearchError, setShelfSearchError] = useState<string | null>(null);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  useEffect(() => {
    if (view !== "shelf") return;
    const q = shelfQuery.trim();
    if (q.length < 3) {
      setShelfHits(null);
      setShelfSearchError(null);
      return;
    }
    let cancel = false;
    const timer = setTimeout(() => {
      searchTalks({ data: { query: q, limit: 8 } })
        .then((res) => {
          if (cancel) return;
          if (!res.ok) {
            setShelfSearchError(res.error);
            setShelfHits([]);
            return;
          }
          setShelfSearchError(null);
          setShelfHits(res.hits);
        })
        .catch(() => {
          if (!cancel) {
            setShelfSearchError("The file search did not finish.");
            setShelfHits([]);
          }
        });
    }, 280);
    return () => {
      cancel = true;
      clearTimeout(timer);
    };
  }, [shelfQuery, view]);

  const active = history.find((item) => item.id === activeId) ?? null;
  const askMatch = useMemo(() => matchingPassages(question), [question]);

  function remember(item: HistoryItem) {
    const next = [item, ...history.filter((h) => h.id !== item.id)].slice(0, 8);
    setHistory(next);
    setActiveId(item.id);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  }

  async function onAsk(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    setLiveMode("market");
    setLiveTalks([]);
    const passagesNow = matchingPassages(question).map((p) => p.id);
    const q = question.trim();
    const talkPromise = searchTalks({ data: { query: q, limit: 4 } })
      .then((talks) => {
        const hits = talks.ok ? talks.hits : [];
        setLiveTalks(hits);
        return hits;
      })
      .catch(() => [] as TalkHit[]);
    try {
      const result = await askCompanion({
        data: { mode: "market", question, company: "", ticker: "", userFacts: marketFacts },
      });
      const hits = await talkPromise;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      remember({
        id: crypto.randomUUID(),
        title: question,
        mode: "market",
        question,
        company: "",
        ticker: "",
        userFacts: marketFacts,
        passages: passagesNow,
        answer: result,
        hits,
      });
    } catch {
      setError("The check did not finish. Nothing was filled in.");
    } finally {
      setBusy(false);
    }
  }

  async function onBusiness(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    setLiveMode("business");
    setLiveTalks([]);
    const q = [company, ticker, bizQuestion].filter(Boolean).join(" ");
    const passagesNow = matchingPassages(`${q} business debt management price earnings`).map((p) => p.id);
    const talkPromise = searchTalks({ data: { query: q, limit: 4 } })
      .then((talks) => {
        const hits = talks.ok ? talks.hits : [];
        setLiveTalks(hits);
        return hits;
      })
      .catch(() => [] as TalkHit[]);
    try {
      const result = await askCompanion({
        data: { mode: "business", question: bizQuestion, company, ticker, userFacts: businessFacts },
      });
      const hits = await talkPromise;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      remember({
        id: crypto.randomUUID(),
        title: ticker ? `${company} (${ticker})` : company,
        mode: "business",
        question: bizQuestion,
        company,
        ticker,
        userFacts: businessFacts,
        passages: passagesNow,
        answer: result,
        hits,
      });
    } catch {
      setError("The check did not finish. Nothing was filled in.");
    } finally {
      setBusy(false);
    }
  }

  const shelfPassages = passages.filter((p) => {
    const q = shelfQuery.trim().toLowerCase();
    if (!q) return true;
    return `${p.title} ${p.note} ${p.quotes.join(" ")}`.toLowerCase().includes(q);
  });
  const shelfYears = letterYears.filter((year) => (shelfQuery.trim() ? String(year).includes(shelfQuery.trim()) : true));
  const visibleTalks = useMemo(() => {
    const q = shelfQuery.trim().toLowerCase();
    return TALK_CATALOG.filter((talk) => {
      if (talkKind !== "all" && talk.kind !== talkKind) return false;
      if (!q) return true;
      return `${talk.year} ${talk.title}`.toLowerCase().includes(q);
    });
  }, [shelfQuery, talkKind]);

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="sticky top-0 z-10 border-b border-rule bg-paper">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-4 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex shrink-0 -space-x-3">
              <img src="/favicon.svg" alt="Warren Buffett" className="size-14 rounded-full ring-2 ring-paper" />
              <img src="/charlie.svg" alt="Charlie Munger" className="size-14 rounded-full ring-2 ring-paper" />
            </div>
            <div>
              <p className="font-serif text-lg leading-tight font-medium md:text-xl">Warren and Charlie Companion</p>
              <p className="mt-1 max-w-md text-sm text-mute">
                An AI way to seek the wisdom of two of the greatest investors.
              </p>
            </div>
          </div>
          <nav className="grid grid-cols-3 gap-2 md:flex" aria-label="Sections">
            {(
              [
                ["ask", "Ask"],
                ["business", "A business"],
                ["shelf", "The shelf"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={
                  view === id
                    ? "h-11 rounded-lg bg-pine px-3 text-sm font-medium text-pine-ink"
                    : "h-11 rounded-lg px-3 text-sm font-medium text-ink"
                }
                aria-current={view === id ? "page" : undefined}
                onClick={() => {
                  setView(id);
                  setError(null);
                }}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {view === "ask" ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <section>
              <h1 className="font-serif text-2xl font-medium md:text-3xl">
                Seek the wisdom of Warren Buffett and Charlie Munger
              </h1>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-ink">
                An AI companion for two of the greatest investors in the history of the world. Ask a question. It
                searches the letters, meetings, and talks they actually gave, and it leaves a fact blank unless that
                sentence was opened.
              </p>
              <form className="mt-5 space-y-3" onSubmit={onAsk}>
                <label className="block text-sm font-medium" htmlFor="question">
                  Question
                </label>
                <textarea
                  id="question"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  rows={5}
                  className="shadow-sheet w-full rounded-3xl bg-sheet p-4 leading-relaxed outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  {MARKET_PROMPTS.map((prompt) => (
                    <button
                      key={prompt.label}
                      type="button"
                      className="h-11 rounded-lg border border-rule px-3 text-sm"
                      onClick={() => setQuestion(prompt.text)}
                    >
                      {prompt.label}
                    </button>
                  ))}
                </div>
                <label className="block text-sm font-medium" htmlFor="facts">
                  Facts you already trust, optional
                </label>
                <textarea
                  id="facts"
                  value={marketFacts}
                  onChange={(e) => setMarketFacts(e.target.value)}
                  rows={3}
                  placeholder="Paste only what you want used. Numbers you do not paste will not be invented."
                  className="w-full rounded-3xl border border-rule bg-sheet p-4 text-sm leading-relaxed outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || question.trim().length < 8}
                  className="h-11 rounded-lg bg-pine px-4 text-sm font-medium text-pine-ink disabled:opacity-50"
                >
                  {busy ? "Opening sources…" : "Check it against the record"}
                </button>
              </form>
              {error && view === "ask" ? <p className="mt-4 text-sm text-warn">{error}</p> : null}
            </section>
            <section aria-live="polite" className="space-y-4">
              <h2 className="font-serif text-lg font-medium">From the checked letters</h2>
              {(active?.mode === "market" ? active.passages.map((id) => passageById(id)).filter(Boolean) : askMatch).map(
                (passage) => (
                  <PassageBlock key={passage!.id} passage={passage!} />
                ),
              )}
              {active?.mode === "market" ? (
                <div className="rise shadow-sheet rounded-3xl bg-sheet p-4">
                  <h2 className="font-serif text-lg font-medium">Confirmed about this case</h2>
                  <div className="mt-3">
                    <ClaimList items={active.answer.caseNotes} />
                  </div>
                </div>
              ) : (
                <p className="text-sm text-mute">
                  A live check, if you run one, is added under these letters. It does not replace them.
                </p>
              )}
              {liveMode === "market" ? (
                <div className="space-y-3">
                  <h2 className="font-serif text-lg font-medium">From the talks</h2>
                  <p className="text-sm leading-relaxed text-mute">
                    Exact windows from the stored files. A YouTube caption, when one is shown, is marked and can mishear a word.
                  </p>
                  {liveTalks.length > 0 ? (
                    <TalkList hits={liveTalks} />
                  ) : (
                    <p className="text-sm text-mute">
                      {busy ? "Searching the files…" : "No matching line in the stored files."}
                    </p>
                  )}
                </div>
              ) : null}
            </section>
          </div>
        ) : null}

        {view === "business" ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <section>
              <div className="flex items-center gap-2 text-pine">
                <Scale className="size-5" aria-hidden="true" />
                <h1 className="font-serif text-2xl font-medium text-ink">Is this the kind of business he described?</h1>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-mute">
                Five tests, copied from the 1989 and 1986 letters. A test is marked only when a sentence on an opened
                page, or in facts you paste, settles it. If a stored file mentions the company, the exact window
                is shown under the tests. Berkshire’s own size hurdle is not scored.
              </p>
              <form className="mt-5 space-y-3" onSubmit={onBusiness}>
                <label className="block text-sm font-medium" htmlFor="company">
                  Company
                </label>
                <input
                  id="company"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="shadow-sheet h-11 w-full rounded-lg bg-sheet px-3 outline-none"
                  placeholder="The Coca-Cola Company"
                />
                <label className="block text-sm font-medium" htmlFor="ticker">
                  Ticker, optional
                </label>
                <input
                  id="ticker"
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value.toUpperCase())}
                  className="h-11 w-full rounded-lg border border-rule bg-sheet px-3 outline-none"
                  placeholder="KO"
                  maxLength={8}
                />
                <label className="block text-sm font-medium" htmlFor="bizq">
                  Anything specific, optional
                </label>
                <textarea
                  id="bizq"
                  value={bizQuestion}
                  onChange={(e) => setBizQuestion(e.target.value)}
                  rows={3}
                  className="w-full rounded-3xl border border-rule bg-sheet p-4 text-sm leading-relaxed outline-none"
                  placeholder="Leave blank to run all five tests."
                />
                <label className="block text-sm font-medium" htmlFor="bfacts">
                  Figures you want used, optional
                </label>
                <textarea
                  id="bfacts"
                  value={businessFacts}
                  onChange={(e) => setBusinessFacts(e.target.value)}
                  rows={4}
                  className="w-full rounded-3xl border border-rule bg-sheet p-4 text-sm leading-relaxed outline-none"
                  placeholder="Price, earnings, debt, returns. If you leave this empty, only a page we can open can fill a test."
                />
                <button
                  type="submit"
                  disabled={busy || company.trim().length < 2}
                  className="h-11 rounded-lg bg-pine px-4 text-sm font-medium text-pine-ink disabled:opacity-50"
                >
                  {busy ? "Opening sources…" : "Run the five tests"}
                </button>
              </form>
              {error ? <p className="mt-4 text-sm text-warn">{error}</p> : null}
              <div className="mt-6 space-y-3">
                <h2 className="font-serif text-lg font-medium">Printed beside the score</h2>
                <PassageBlock passage={passageById("letter-1987")!} />
                <PassageBlock passage={passageById("letter-1988")!} />
              </div>
            </section>
            <section aria-live="polite" className="space-y-3">
              {active?.mode === "business" ? (
                <div className="rise shadow-sheet rounded-3xl bg-sheet p-4">
                  <h2 className="font-serif text-lg font-medium">{active.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed">{tally(active.answer.tests)}</p>
                </div>
              ) : (
                <p className="text-sm text-mute">No company has been checked in this sitting.</p>
              )}
              {businessTests.map((test) => {
                const result = active?.mode === "business" ? active.answer.tests.find((t) => t.id === test.id) : undefined;
                const verdict = result?.verdict ?? "not-established";
                return (
                  <article key={test.id} className="shadow-sheet rounded-3xl bg-sheet p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-serif text-lg font-medium leading-snug">{test.title}</h3>
                      <span className={`shrink-0 rounded-lg px-2 py-1 text-sm ${result ? verdictClass(verdict) : "text-mute"}`}>
                        {result ? verdictLabel(verdict) : "Not run"}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-mute">{test.printedIn}</p>
                    <blockquote className="mt-3 border-l-2 border-rule pl-3 font-serif leading-relaxed">
                      {test.criterion}
                    </blockquote>
                    {test.id === "price" ? (
                      <p className="mt-3 text-sm leading-relaxed text-mute">
                        The 1989 letter also says it is far better to buy a wonderful company at a fair price than a fair
                        company at a wonderful price. That line is not a sixth score.
                      </p>
                    ) : null}
                    {result && result.verdict !== "not-established" ? (
                      <div className="mt-4">
                        <ClaimList items={[result]} />
                      </div>
                    ) : result ? (
                      <p className="mt-4 text-sm text-mute">Not established from a sentence we could open.</p>
                    ) : null}
                  </article>
                );
              })}
              {active?.mode === "business" && active.answer.caseNotes.length > 0 ? (
                <div className="shadow-sheet rounded-3xl bg-sheet p-4">
                  <h2 className="font-serif text-lg font-medium">Other confirmed sentences</h2>
                  <div className="mt-3">
                    <ClaimList items={active.answer.caseNotes} />
                  </div>
                </div>
              ) : null}
              {liveMode === "business" ? (
                <div className="space-y-3">
                  <h2 className="font-serif text-lg font-medium">From the talks</h2>
                  <p className="text-sm leading-relaxed text-mute">
                    Exact windows from the stored files. A blank test is still not a yes.
                  </p>
                  {liveTalks.length > 0 ? (
                    <TalkList hits={liveTalks} />
                  ) : (
                    <p className="text-sm text-mute">
                      {busy ? "Searching the files…" : "No matching line in the stored files."}
                    </p>
                  )}
                </div>
              ) : null}
            </section>
          </div>
        ) : null}

        {view === "shelf" ? (
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="size-5 text-pine" aria-hidden="true" />
              <h1 className="font-serif text-2xl font-medium">The shelf</h1>
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">
              {TALK_CATALOG.length} files are stored: every recorded Berkshire meeting from 1994 through 2026 (
              {countKind("meeting")}), speeches and testimony ({countKind("speech")}), interviews (
              {countKind("interview")}), Berkshire shareholder letters from 1965 through 2024 and Charlie
              Munger’s Wesco Financial letters for 1997 through 2009 ({countKind("letter")}),
              partnership letters from 1956 through 1970 ({countKind("partnership")}), special letters and memos (
              {countKind("memo")}), and essays and newspaper pieces ({countKind("essay")}). The meetings, speeches, and interviews are published transcripts. {countKind("caption")}{" "}
              more videos are stored only as the YouTube caption track, which is automatic and can mishear a word. A
              search shows an exact window from the file. Some older essays are the reprint named on the file. CNBC’s
              clip player stays on{" "}
              <a className="text-pine" href="https://buffett.cnbc.com/warren-buffett-archive/" target="_blank" rel="noreferrer">
                CNBC’s archive
              </a>
              . Not every upload on YouTube has a file here. This is not him, and it is not advice.
            </p>
            <label className="mt-5 flex h-11 items-center gap-2 rounded-lg border border-rule bg-sheet px-3" htmlFor="shelf">
              <Search className="size-4 text-mute" aria-hidden="true" />
              <input
                id="shelf"
                value={shelfQuery}
                onChange={(e) => setShelfQuery(e.target.value)}
                placeholder="Search a year, a title, or a phrase"
                className="h-11 w-full bg-transparent outline-none"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Kind of talk">
              {(
                [
                  ["all", `All ${TALK_CATALOG.length}`],
                  ["meeting", `Meetings ${countKind("meeting")}`],
                  ["speech", `Speeches ${countKind("speech")}`],
                  ["interview", `Interviews ${countKind("interview")}`],
                  ["letter", `Berkshire letters ${countKind("letter")}`],
                  ["partnership", `Partnership ${countKind("partnership")}`],
                  ["essay", `Essays ${countKind("essay")}`],
                  ["memo", `Memos ${countKind("memo")}`],
                  ["caption", `YouTube captions ${countKind("caption")}`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={
                    talkKind === id
                      ? "h-11 rounded-lg bg-pine px-3 text-sm font-medium text-pine-ink"
                      : "h-11 rounded-lg border border-rule px-3 text-sm"
                  }
                  aria-pressed={talkKind === id}
                  onClick={() => setTalkKind(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {shelfSearchError ? <p className="mt-4 text-sm text-warn">{shelfSearchError}</p> : null}
            {shelfHits ? (
              <div className="mt-6 space-y-3">
                <h2 className="font-serif text-lg font-medium">Lines from the files</h2>
                {shelfHits.length > 0 ? (
                  <TalkList hits={shelfHits} />
                ) : (
                  <p className="text-sm text-mute">No matching line in the stored files.</p>
                )}
              </div>
            ) : null}
            <div className="mt-8">
              <h2 className="font-serif text-lg font-medium">Every stored file</h2>
              <p className="mt-1 text-sm text-mute">
                {visibleTalks.length} shown. Watch is a known video. Source is the page named in the file.
              </p>
              <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-3xl border border-rule bg-sheet">
                {visibleTalks.map((talk) => (
                  <li key={talk.id} className="px-4 py-3">
                    <p className="text-sm text-mute">
                      {kindLabel(talk.kind)} · {talk.year}
                    </p>
                    <p className="font-serif leading-snug">{talk.title}</p>
                    <TalkLinks watchUrl={talk.watchUrl} sourceUrl={talk.sourceUrl} />
                  </li>
                ))}
              </ul>
              {visibleTalks.length === 0 ? (
                <p className="mt-3 text-sm text-mute">No title matches that. A phrase from the file may still be under “Lines from the files.”</p>
              ) : null}
            </div>
            <div className="mt-8 space-y-3">
              <h2 className="font-serif text-lg font-medium">Checked letters</h2>
              <p className="text-sm leading-relaxed text-mute">
                These few passages were checked word for word on Berkshire’s site. The full letters, from the partnership
                years through 2024, are in the files above and can be searched. The year links below open Berkshire’s own
                copies from 1977 through 2024.
              </p>
              {notices.map((notice) => (
                <aside key={notice.id} className="rounded-3xl border border-rule p-4">
                  <h2 className="font-serif text-lg font-medium">{notice.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed">{notice.body}</p>
                  <ul className="mt-3 space-y-2">
                    {notice.links.map((link) => (
                      <li key={link.href}>
                        <a className="inline-flex items-center gap-1 text-sm text-pine" href={link.href} target="_blank" rel="noreferrer">
                          {link.label}
                          <ArrowUpRight className="size-4" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </aside>
              ))}
              {shelfPassages.map((passage) => (
                <PassageBlock key={passage.id} passage={passage} />
              ))}
            </div>
            <div className="mt-8">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-serif text-lg font-medium">Originals, not summarized</h2>
                <a className="text-sm text-pine" href={lettersIndexUrl} target="_blank" rel="noreferrer">
                  Berkshire’s index
                </a>
              </div>
              <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {shelfYears.map((year) => (
                  <li key={year}>
                    <a
                      className="flex h-11 items-center justify-center rounded-lg border border-rule text-sm tabular-nums"
                      href={letterUrl(year)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {year}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        {history.length > 0 && view !== "shelf" ? (
          <section className="mt-10">
            <h2 className="font-serif text-lg font-medium">Earlier checks on this browser</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {history
                .filter((item) => (view === "business" ? item.mode === "business" : item.mode === "market"))
                .map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="h-11 max-w-full truncate rounded-lg px-2 text-left text-sm underline decoration-rule underline-offset-4"
                      onClick={() => {
                        setActiveId(item.id);
                        setLiveMode(item.mode);
                        setLiveTalks(item.hits ?? []);
                      }}
                    >
                      {item.title}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ) : null}
      </main>
      <footer className="mt-8 border-t-2 border-warn bg-warn/10">
        <p className="mx-auto max-w-5xl px-4 py-4 text-sm leading-snug font-medium text-ink">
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
