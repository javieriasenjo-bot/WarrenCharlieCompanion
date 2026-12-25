export type Verdict = "meets" | "does-not-meet" | "not-established";

export type CheckedClaim = {
  reading: string | null;
  evidenceQuote: string | null;
  evidenceUrl: string | null;
  fromUser: boolean;
};

export type TestAnswer = CheckedClaim & {
  id: string;
  verdict: Verdict;
};

export type CompanionAnswer = {
  ok: true;
  mode: "market" | "business";
  tests: TestAnswer[];
  caseNotes: CheckedClaim[];
  pagesOpened: string[];
};

export type CompanionFailure = { ok: false; error: string };

export type CompanionResult = CompanionAnswer | CompanionFailure;
