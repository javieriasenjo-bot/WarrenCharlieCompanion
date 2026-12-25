export type TalkKind = "meeting" | "speech" | "interview" | "letter" | "partnership" | "essay" | "memo" | "caption";

export type TalkMeta = {
  id: string;
  title: string;
  year: number;
  kind: TalkKind;
  sourceUrl: string;
  watchUrl: string;
};

export type TalkDoc = TalkMeta & {
  text: string;
};

export type TalkHit = TalkMeta & {
  excerpt: string;
};
