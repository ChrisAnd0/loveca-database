-- Rarity-based is_parallel classification (see scripts/scrape/parse.ts) is right for
-- almost everything, but PR is inconsistent — some PR cards are a unique print, others
-- are a parallel reprint of an existing card, and that can't be derived from the rarity
-- code alone. This table lets specific card numbers be corrected by hand (via Table
-- Editor) without touching scraper code; the scraper checks it before every write and
-- an override here always wins over the automatic guess.
create table card_parallel_overrides (
  card_number text primary key,
  is_parallel boolean not null,
  note text
);

-- Internal tooling input only — no public policies, so only service_role (the scraper)
-- and the dashboard can read/write it.
alter table card_parallel_overrides enable row level security;
