import "dotenv/config";
import { config as loadEnvLocal } from "dotenv";
loadEnvLocal({ path: ".env.local", override: true });

import { getCardDetailHtml, getHtml } from "./http";
import { parseCardDetail, parseCardNumbers, parseExpansionOptions, parseMaxPage } from "./parse";
import { getParallelOverrides, upsertCards, upsertExpansion } from "./supabase";
import type { ExpansionRef, ScrapedCard } from "./types";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const onlyExpansion = args.find((a) => a.startsWith("--expansion="))?.split("=")[1];

async function scrapeExpansion(expansion: ExpansionRef): Promise<ScrapedCard[]> {
  const listPath = `/cardlist/searchresults/?title=${expansion.code}&view=text&sort=new`;
  const firstPageHtml = await getHtml(listPath);
  const maxPage = parseMaxPage(firstPageHtml);
  const cardNumbers = new Set(parseCardNumbers(firstPageHtml));

  for (let page = 2; page <= maxPage; page++) {
    const fragment = await getHtml(
      `/cardlist/cardsearch_ex?title=${expansion.code}&view=text&page=${page}&t=${Date.now()}`,
    );
    for (const cardNumber of parseCardNumbers(fragment)) cardNumbers.add(cardNumber);
  }

  console.log(`  ${expansion.code} (${expansion.nameJp}): ${cardNumbers.size} cards`);

  const cards: ScrapedCard[] = [];
  for (const cardNumber of cardNumbers) {
    const detailHtml = await getCardDetailHtml(cardNumber, listPath);
    cards.push(parseCardDetail(detailHtml, expansion));
  }
  return cards;
}

async function main() {
  console.log("Fetching expansion list...");
  const cardlistHtml = await getHtml("/cardlist/");
  let expansions = parseExpansionOptions(cardlistHtml);
  if (onlyExpansion) {
    expansions = expansions.filter((e) => e.code === onlyExpansion);
    if (expansions.length === 0) {
      throw new Error(`No expansion found with code ${onlyExpansion}`);
    }
  }
  console.log(`Found ${expansions.length} expansion(s) to scrape.${dryRun ? " (dry run)" : ""}`);

  const parallelOverrides = dryRun ? new Map<string, boolean>() : await getParallelOverrides();

  for (const expansion of expansions) {
    const cards = await scrapeExpansion(expansion);

    if (dryRun) {
      console.log(JSON.stringify(cards.slice(0, 3), null, 2));
      console.log(`  (dry run — showing first 3 of ${cards.length}, not writing to Supabase)`);
      continue;
    }

    const expansionId = await upsertExpansion(expansion.code, expansion.nameJp);
    await upsertCards(cards, expansionId, parallelOverrides);
    console.log(`  wrote ${cards.length} cards for ${expansion.code}`);
  }

  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
