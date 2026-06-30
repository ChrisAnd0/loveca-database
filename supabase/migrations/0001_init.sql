-- Loveca initial schema
-- Card database + deckbuilder for the Love Live! Series Official Card Game

create type card_type as enum ('member', 'live', 'energy');
create type translation_status as enum ('untranslated', 'draft', 'reviewed');
create type deck_section as enum ('main', 'energy');

create table expansions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ja text not null,
  name_en text,
  release_date date,
  product_type text,
  created_at timestamptz not null default now()
);

create table cards (
  id uuid primary key default gen_random_uuid(),
  card_number text not null unique,
  card_type card_type not null,
  name_ja text not null,
  name_en text,
  text_ja text,
  text_en text,
  expansion_id uuid references expansions (id),
  rarity text,
  cost integer,
  score integer,
  hearts jsonb,
  "group" text[],
  unit text[],
  image_url text,
  is_parallel boolean not null default false,
  translation_status translation_status not null default 'untranslated',
  created_at timestamptz not null default now()
);

create index cards_expansion_id_idx on cards (expansion_id);
create index cards_card_type_idx on cards (card_type);
create index cards_group_idx on cards using gin ("group");
create index cards_unit_idx on cards using gin (unit);

create table decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  is_public boolean not null default false,
  share_slug text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index decks_user_id_idx on decks (user_id);

create table deck_cards (
  deck_id uuid not null references decks (id) on delete cascade,
  card_id uuid not null references cards (id),
  quantity integer not null check (quantity > 0),
  deck_section deck_section not null,
  primary key (deck_id, card_id, deck_section)
);

alter table decks enable row level security;
alter table deck_cards enable row level security;

create policy "Decks are viewable by owner or if public"
  on decks for select
  using (auth.uid() = user_id or is_public);

create policy "Decks are insertable by owner"
  on decks for insert
  with check (auth.uid() = user_id);

create policy "Decks are updatable by owner"
  on decks for update
  using (auth.uid() = user_id);

create policy "Decks are deletable by owner"
  on decks for delete
  using (auth.uid() = user_id);

create policy "Deck cards are viewable if parent deck is viewable"
  on deck_cards for select
  using (
    exists (
      select 1 from decks
      where decks.id = deck_cards.deck_id
        and (decks.user_id = auth.uid() or decks.is_public)
    )
  );

create policy "Deck cards are writable by parent deck owner"
  on deck_cards for all
  using (
    exists (
      select 1 from decks
      where decks.id = deck_cards.deck_id
        and decks.user_id = auth.uid()
    )
  );

-- cards and expansions are public read-only data
alter table cards enable row level security;
alter table expansions enable row level security;

create policy "Cards are publicly readable"
  on cards for select
  using (true);

create policy "Expansions are publicly readable"
  on expansions for select
  using (true);
