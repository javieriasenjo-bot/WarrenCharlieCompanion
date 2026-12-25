/** Passages checked against Berkshire's own pages. Quotes are copied, not recalled. */

export type PassageKind = "letter" | "manual";

export type Passage = {
  id: string;
  kind: PassageKind;
  year: number | null;
  title: string;
  source: string;
  url: string;
  note: string;
  quotes: string[];
};

export type BusinessTest = {
  id: string;
  title: string;
  sourceId: string;
  printedIn: string;
  criterion: string;
};

export const lettersIndexUrl = "https://www.berkshirehathaway.com/letters/letters.html";

export function letterUrl(year: number): string {
  if (year >= 2004) return `https://www.berkshirehathaway.com/letters/${year}ltr.pdf`;
  return `https://www.berkshirehathaway.com/letters/${year}.html`;
}

export const letterYears: number[] = Array.from({ length: 2024 - 1977 + 1 }, (_, i) => 1977 + i);

export const notices = [
  {
    id: "berkshire-statement-2026",
    title: "December 2026 — not a letter",
    body: "Berkshire Hathaway announced on December 1, 2026 that Warren E. Buffett, its chairman emeritus, had died at 96. Greg Abel was chief executive. Howard G. Buffett was chairman. That is from Berkshire's statement as carried in the press. It is not a shareholder letter, and this companion does not treat it as something Buffett wrote.",
    links: [
      {
        label: "Berkshire's statement, as published by Bloomberg",
        href: "https://finance.yahoo.com/markets/stocks/articles/read-berkshire-statement-greg-abel-013603860.html",
      },
      {
        label: "Reuters report",
        href: "https://www.reuters.com/legal/transactional/greg-abel-his-own-berkshire-following-warren-buffetts-death-2026-12-02/",
      },
    ],
  },
] as const;

export const passages: Passage[] = [
  {
    id: "letter-1986",
    kind: "letter",
    year: 1986,
    title: "1986 letter — owner earnings, fear and greed",
    source: "Berkshire Hathaway, Chairman's Letter for 1986",
    url: "https://www.berkshirehathaway.com/letters/1986.html",
    note: "Checked on the letter as posted by Berkshire. Owner earnings are defined there as reported earnings, plus depreciation, depletion, amortization and certain other non-cash charges, minus the capital spending required to keep the business's competitive position and unit volume. The letter says the owner-earnings figure, not the GAAP figure, is the relevant item for valuation, both for investors buying stocks and for managers buying entire businesses. It also says the maintenance-spending term must be a guess.",
    quotes: [
      "Our owner-earnings equation does not yield the deceptively precise figures provided by GAAP, since ( c ) must be a guess - and one sometimes very difficult to make. Despite this problem, we consider the owner earnings figure, not the GAAP figure, to be the relevant item for valuation purposes - both for investors in buying stocks and for managers in buying entire businesses.",
      "What we do know, however, is that occasional outbreaks of those two super-contagious diseases, fear and greed, will forever occur in the investment community. The timing of these epidemics will be unpredictable. And the market aberrations produced by them will be equally unpredictable, both as to duration and degree. Therefore, we never try to anticipate the arrival or departure of either disease. Our goal is more modest: we simply attempt to be fearful when others are greedy and to be greedy only when others are fearful.",
      "Unfortunately, however, stocks can't outperform businesses indefinitely.",
    ],
  },
  {
    id: "letter-1987",
    kind: "letter",
    year: 1987,
    title: "1987 letter — Mr. Market",
    source: "Berkshire Hathaway, Chairman's Letter for 1987",
    url: "https://www.berkshirehathaway.com/letters/1987.html",
    note: "Checked on the letter as posted by Berkshire. The passage retells Ben Graham's Mr. Market. It is about how to treat a quoted price, not about how to forecast one.",
    quotes: [
      "Ben Graham, my friend and teacher, long ago described the mental attitude toward market fluctuations that I believe to be most conducive to investment success. He said that you should imagine market quotations as coming from a remarkably accommodating fellow named Mr. Market who is your partner in a private business. Without fail, Mr. Market appears daily and names a price at which he will either buy your interest or sell you his.",
      "Mr. Market has another endearing characteristic: He doesn't mind being ignored. If his quotation is uninteresting to you today, he will be back with a new one tomorrow. Transactions are strictly at your option. Under these conditions, the more manic-depressive his behavior, the better for you.",
      "But, like Cinderella at the ball, you must heed one warning or everything will turn into pumpkins and mice: Mr. Market is there to serve you, not to guide you. It is his pocketbook, not his wisdom, that you will find useful.",
    ],
  },
  {
    id: "letter-1988",
    kind: "letter",
    year: 1988,
    title: "1988 letter — holding period",
    source: "Berkshire Hathaway, Chairman's Letter for 1988",
    url: "https://www.berkshirehathaway.com/letters/1988.html",
    note: "Checked on the letter as posted by Berkshire. The letter discusses Coca-Cola among marketable securities. This library does not add a reason for that holding beyond the sentence below.",
    quotes: [
      "In fact, when we own portions of outstanding businesses with outstanding managements, our favorite holding period is forever.",
    ],
  },
  {
    id: "letter-1989",
    kind: "letter",
    year: 1989,
    title: "1989 letter — wonderful businesses, and what Berkshire would buy",
    source: "Berkshire Hathaway, Chairman's Letter for 1989",
    url: "https://www.berkshirehathaway.com/letters/1989.html",
    note: "Checked on the letter as posted by Berkshire. The acquisition list is what the letter says Berkshire was looking for. The size hurdle in that list was for Berkshire's own purchases and is not scored for a reader's public company. The other operating items are scored, together with the 1986 valuation test.",
    quotes: [
      "Time is the friend of the wonderful business, the enemy of the mediocre.",
      "It's far better to buy a wonderful company at a fair price than a fair company at a wonderful price.",
      "Large purchases (at least $10 million of after-tax earnings)",
      'demonstrated consistent earning power (future projections are of little interest to us, nor are "turnaround" situations)',
      "businesses earning good returns on equity while employing little or no debt",
      "management in place (we can't supply it)",
      "simple businesses (if there's lots of technology, we won't understand it)",
      "an offering price (we don't want to waste our time or that of the seller by talking, even preliminarily, about a transaction when price is unknown)",
    ],
  },
  {
    id: "letter-2002",
    kind: "letter",
    year: 2002,
    title: "2002 letter — derivatives",
    source: "Berkshire Hathaway, Chairman's Letter for 2002",
    url: "https://www.berkshirehathaway.com/letters/2002pdf.pdf",
    note: "Checked on the PDF posted by Berkshire. One sentence is kept. Nothing else from that letter is claimed here.",
    quotes: [
      "In our view, however, derivatives are financial weapons of mass destruction, carrying dangers that, while now latent, are potentially lethal.",
    ],
  },
  {
    id: "owners-manual",
    kind: "manual",
    year: null,
    title: "An Owner's Manual",
    source: "Berkshire Hathaway, An Owner's Manual",
    url: "https://www.berkshirehathaway.com/ownman.pdf",
    note: "First sentences checked on the PDF posted by Berkshire. One item was cut off in the copy we read, so it is left out rather than finished from memory. These lines describe how Berkshire says it is run. They are not a checklist for an unrelated company.",
    quotes: [
      "Although our form is corporate, our attitude is partnership.",
      "In line with Berkshire's owner-orientation, most of our directors have a significant portion of their net worth invested in the company.",
      "Our long-term economic goal (subject to some qualifications mentioned later) is to maximize Berkshire's average annual rate of gain in intrinsic business value on a per-share basis.",
      "Our preference would be to reach our goal by directly owning a diversified group of businesses that generate cash and consistently earn above-average returns on capital.",
      "Because of our two-pronged approach to business ownership and because of the limitations of conventional accounting, consolidated reported earnings may reveal relatively little about our true economic performance.",
      "Accounting consequences do not influence our operating or capital-allocation decisions.",
      "We use debt sparingly.",
      'A managerial "wish list" will not be filled at shareholder expense.',
      "We feel noble intentions should be checked periodically against results.",
      "We will issue common stock only when we receive as much in business value as we give.",
      "We will be candid in our reporting to you, emphasizing the pluses and minuses important in appraising business value.",
      "Despite our policy of candor, we will discuss our activities in marketable securities only to the extent legally required.",
      "To the extent possible, we would like each Berkshire shareholder to record a gain or loss in market value during his period of ownership that is proportional to the gain or loss in per-share intrinsic value recorded by the company during that holding period.",
      "We regularly compare the gain in Berkshire's per-share book value to the performance of the S&P 500.",
    ],
  },
];

export const businessTests: BusinessTest[] = [
  {
    id: "simple",
    title: "Simple enough to understand",
    sourceId: "letter-1989",
    printedIn: "1989 letter, acquisition criteria",
    criterion: "simple businesses (if there's lots of technology, we won't understand it)",
  },
  {
    id: "earning-power",
    title: "Demonstrated earning power",
    sourceId: "letter-1989",
    printedIn: "1989 letter, acquisition criteria",
    criterion:
      'demonstrated consistent earning power (future projections are of little interest to us, nor are "turnaround" situations)',
  },
  {
    id: "returns-debt",
    title: "Good returns, little debt",
    sourceId: "letter-1989",
    printedIn: "1989 letter, acquisition criteria",
    criterion: "businesses earning good returns on equity while employing little or no debt",
  },
  {
    id: "management",
    title: "Management already in place",
    sourceId: "letter-1989",
    printedIn: "1989 letter, acquisition criteria",
    criterion: "management in place (we can't supply it)",
  },
  {
    id: "price",
    title: "Price against owner earnings",
    sourceId: "letter-1986",
    printedIn: "1986 letter, on valuation",
    criterion:
      "the owner earnings figure, not the GAAP figure, to be the relevant item for valuation purposes",
  },
];

export function passageById(id: string): Passage | undefined {
  return passages.find((p) => p.id === id);
}

const FLOOR = ["letter-1987", "letter-1986", "letter-1989"];

const KEYS: { id: string; keys: string[] }[] = [
  {
    id: "letter-1986",
    keys: [
      "fear",
      "greed",
      "greedy",
      "panic",
      "crash",
      "selloff",
      "owner",
      "earnings",
      "valuation",
      "expensive",
      "cheap",
      "multiple",
      "gaap",
      "overpriced",
      "bubble",
    ],
  },
  {
    id: "letter-1987",
    keys: ["market", "quote", "quoted", "volatility", "mr", "price", "prices", "crash", "panic", "drop", "fell", "down"],
  },
  {
    id: "letter-1988",
    keys: ["hold", "holding", "forever", "sell", "coca", "coke", "cola"],
  },
  {
    id: "letter-1989",
    keys: [
      "business",
      "company",
      "debt",
      "management",
      "manager",
      "return",
      "returns",
      "equity",
      "simple",
      "technology",
      "tech",
      "turnaround",
      "understand",
      "wonderful",
      "moat",
      "advantage",
      "acquire",
    ],
  },
  {
    id: "letter-2002",
    keys: ["derivative", "derivatives", "option", "options", "swap", "swaps", "leverage"],
  },
  {
    id: "owners-manual",
    keys: ["berkshire", "manual", "debt", "accounting", "candor", "shareholders", "book value", "partnership"],
  },
];

export function matchingPassages(text: string, limit = 5): Passage[] {
  const hay = text.toLowerCase();
  const scores = new Map<string, number>();
  for (const id of FLOOR) scores.set(id, 1);
  for (const row of KEYS) {
    let n = 0;
    for (const key of row.keys) {
      if (hay.includes(key)) n += 1;
    }
    if (n > 0) scores.set(row.id, (scores.get(row.id) ?? 0) + n * 2);
  }
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([id]) => passageById(id))
    .filter((p): p is Passage => Boolean(p));
}
