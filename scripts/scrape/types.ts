export type ExpansionRef = {
  code: string;
  nameJp: string;
};

export type CardTypeJp = "メンバー" | "ライブ" | "エネルギー";

export type ScrapedCard = {
  cardNumber: string;
  nameJp: string;
  cardTypeJp: CardTypeJp;
  expansionCode: string;
  expansionNameJp: string;
  rarity: string | null;
  isParallel: boolean;
  cost: number | null;
  // スコア — a Live card's point value.
  score: number | null;
  // ブレード — a Member card's stat. Distinct from score, see 0002 migration.
  blade: number | null;
  // ブレードハート — a Member card's single when-revealed-via-Yell heart color.
  // Member-only; not present on cards from the earliest sets. See 0002 migration.
  bladeheart: string | null;
  // 基本ハート (Member) or 必要ハート (Live) — same shape, different label by card type.
  hearts: Record<string, number> | null;
  // 特殊ハート — Yell/cheer-icon triggers (Score+1, Draw, ...), kept separate from hearts.
  specialHearts: Record<string, number> | null;
  groupsJp: string[] | null;
  unitJp: string | null;
  textJp: string | null;
  imageUrl: string;
};
