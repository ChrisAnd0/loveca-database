import * as cheerio from "cheerio";
import type { CardTypeJp, ExpansionRef, ScrapedCard } from "./types";

// The <select name="title"> filter on /cardlist/ enumerates every expansion —
// this is our list of products to scrape, instead of guessing codes.
export function parseExpansionOptions(html: string): ExpansionRef[] {
  const $ = cheerio.load(html);
  const expansions: ExpansionRef[] = [];
  $('select[name="title"] option').each((_, el) => {
    const code = $(el).attr("value")?.trim();
    const nameJp = $(el).text().trim();
    if (code) {
      expansions.push({ code, nameJp });
    }
  });
  return expansions;
}

// Both the initial searchresults page and the cardsearch_ex pagination fragments
// use the same `[card]` attribute to tag each entry — this covers both.
export function parseCardNumbers(html: string): string[] {
  const $ = cheerio.load(html);
  const numbers: string[] = [];
  $(".cardlist-Result_Item[card]").each((_, el) => {
    const cardNumber = $(el).attr("card");
    if (cardNumber) numbers.push(cardNumber);
  });
  return numbers;
}

// Only present on the initial (non-AJAX) searchresults page, as an inline <script> global.
export function parseMaxPage(html: string): number {
  const match = html.match(/var max_page\s*=\s*(\d+);/);
  return match ? Number(match[1]) : 1;
}

const CARD_TYPE_JP: CardTypeJp[] = ["メンバー", "ライブ", "エネルギー"];

// Rarities confirmed as the "standard" (non-parallel) print for their card type.
// Everything else is treated as a parallel/foil print. This list is expected to grow —
// new rarities should be classified here explicitly rather than left to guess.
const STANDARD_RARITIES = new Set(["SD", "N", "R", "R+", "L"]);
// Rarities confirmed as parallel/foil prints, just for the "have we seen this?" check below.
const KNOWN_PARALLEL_RARITIES = new Set([
  "P",
  "P+",
  "SEC",
  "L+",
  "PE",
  "PE+",
  "SECE",
  "LLE",
  "SEC+",
]);
const warnedRarities = new Set<string>();

function classifyRarity(rarity: string): boolean {
  if (STANDARD_RARITIES.has(rarity)) return false;
  if (!KNOWN_PARALLEL_RARITIES.has(rarity) && !warnedRarities.has(rarity)) {
    warnedRarities.add(rarity);
    console.warn(
      `Unrecognized rarity "${rarity}" — defaulting to parallel=true. ` +
        "Add it to STANDARD_RARITIES or KNOWN_PARALLEL_RARITIES in parse.ts once confirmed.",
    );
  }
  return true;
}

function normalizeText(value: string | undefined | null): string | null {
  const trimmed = value?.replace(/\s+/g, " ").trim();
  return trimmed ? trimmed : null;
}

// Card ability text is a mix of plain Japanese and inline keyword-icon <img alt="...">
// tags (e.g. alt="登場", alt="常時"). The alt text already *is* the readable keyword,
// so we fold each icon down to its alt text in brackets and keep everything else as-is.
function extractTextWithIcons($el: cheerio.Cheerio<any>): string | null {
  if ($el.length === 0) return null;
  const html = $el.html() ?? "";
  const withIconPlaceholders = html
    .replace(/<img[^>]*alt="([^"]*)"[^>]*>/g, "[$1]")
    .replace(/<br\s*\/?>/g, "\n");
  const text = cheerio.load(`<div>${withIconPlaceholders}</div>`)("div").text();
  return normalizeText(text);
}

export function parseCardDetail(
  html: string,
  expansion: ExpansionRef,
): ScrapedCard {
  const $ = cheerio.load(html);
  const info = $(".cardlist-Info").first();

  const nameJp = normalizeText(info.find(".info-Heading").first().text()) ?? "";
  const imagePath = info.find(".info-Image img").attr("src") ?? "";
  const imageUrl = imagePath.startsWith("http")
    ? imagePath
    : `https://llofficial-cardgame.com${imagePath}`;

  // A label can repeat (e.g. crossover cards have multiple 作品名 rows), so collect
  // every <dd> per label rather than keeping only the last one seen.
  const fields = new Map<string, cheerio.Cheerio<any>[]>();
  info.find(".dl-Item").each((_, el) => {
    const label = normalizeText($(el).find("dt").text());
    if (!label) return;
    const dd = $(el).find("dd");
    fields.set(label, [...(fields.get(label) ?? []), dd]);
  });
  const field = (label: string) => fields.get(label)?.[0];

  const cardTypeText = normalizeText(field("カードタイプ")?.text());
  const cardTypeJp = CARD_TYPE_JP.find((t) => t === cardTypeText);
  if (!cardTypeJp) {
    throw new Error(`Unrecognized card type "${cardTypeText}" for card in ${expansion.code}`);
  }

  const costText = normalizeText(field("コスト")?.text());
  const scoreText = normalizeText(field("スコア")?.text());
  const bladeText = normalizeText(field("ブレード")?.text());

  // 基本ハート (Member cards) and 必要ハート (Live cards) are the same "heart" shape,
  // just under a different label depending on card type.
  const heartsDd = field("基本ハート") ?? field("必要ハート");
  let hearts: Record<string, number> | null = null;
  if (heartsDd) {
    hearts = {};
    heartsDd.find(".icon").each((_, el) => {
      const heartClass = $(el)
        .attr("class")
        ?.split(/\s+/)
        .find((c) => c.startsWith("heart"));
      const count = Number(normalizeText($(el).text()));
      if (heartClass && Number.isFinite(count)) {
        hearts![heartClass] = (hearts![heartClass] ?? 0) + count;
      }
    });
    if (Object.keys(hearts).length === 0) hearts = null;
  }

  // 特殊ハート — Yell-icon triggers (Score+1, Draw, ...), rendered as bare <img> icons
  // rather than the numbered .icon spans hearts use. Count occurrences per icon file.
  const specialHeartsDd = field("特殊ハート");
  let specialHearts: Record<string, number> | null = null;
  if (specialHeartsDd) {
    specialHearts = {};
    specialHeartsDd.find("img").each((_, el) => {
      const src = $(el).attr("src") ?? "";
      const key = src.split("/").pop()?.replace(/\.[a-z0-9]+$/i, "");
      if (key) {
        specialHearts![key] = (specialHearts![key] ?? 0) + 1;
      }
    });
    if (Object.keys(specialHearts).length === 0) specialHearts = null;
  }

  // ブレードハート — a single when-revealed icon, absent entirely on older cards where
  // the site never backfilled it. Usually a colored heart (<span class="icon b_heartXX">),
  // but special variants (e.g. "ALL", any color) render as a bare <img> icon instead —
  // same fallback pattern as 特殊ハート above.
  const bladeheartDd = field("ブレードハート");
  const bladeheartSpanClass = bladeheartDd
    ?.find(".icon")
    .first()
    .attr("class")
    ?.split(/\s+/)
    .find((c) => c.startsWith("b_heart"));
  const bladeheartImgSrc = bladeheartDd?.find("img").first().attr("src");
  const bladeheart = bladeheartSpanClass
    ? bladeheartSpanClass.replace(/^b_/, "")
    : (bladeheartImgSrc?.split("/").pop()?.replace(/\.[a-z0-9]+$/i, "") ?? null);

  const cardNumber = normalizeText(field("カード番号")?.text()) ?? "";
  const textEl = info.find(".info-Text").first();

  // Crossover cards can belong to more than one 作品名 (group) — the site renders these
  // as multiple names joined by <br/> within a single <dd>, not as repeated dl-Items.
  // 参加ユニット (unit) is observed single-valued today but a card can have zero of either.
  const groupsJp = (fields.get("作品名") ?? [])
    .flatMap((dd) => (dd.html() ?? "").split(/<br\s*\/?>/i))
    .map((fragment) => normalizeText(cheerio.load(`<div>${fragment}</div>`)("div").text()))
    .filter((v): v is string => v !== null);

  const rarity = normalizeText(field("レアリティ")?.text());

  return {
    cardNumber,
    nameJp,
    cardTypeJp,
    expansionCode: expansion.code,
    expansionNameJp: expansion.nameJp,
    rarity,
    isParallel: rarity ? classifyRarity(rarity) : false,
    cost: costText ? Number(costText) : null,
    score: scoreText ? Number(scoreText) : null,
    blade: bladeText ? Number(bladeText) : null,
    bladeheart,
    hearts,
    specialHearts,
    groupsJp: groupsJp.length > 0 ? groupsJp : null,
    unitJp: normalizeText(field("参加ユニット")?.text()),
    textJp: extractTextWithIcons(textEl),
    imageUrl,
  };
}
