# Loveca Notes

An English-language card database and deckbuilder for the **Love Live! Series
Official Card Game** (Bushiroad). The game is currently Japan-only with no
widespread English translation — this project scrapes the official card list,
adds English translations, and provides a database/deckbuilder for the
English-speaking player community.

Unofficial fan project, not affiliated with Bushiroad.

## Tech Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- Supabase (Postgres + Auth + Storage)

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Database

Schema lives in `supabase/migrations/`. Apply with the Supabase CLI or paste
into the SQL editor on a new Supabase project.

## Status

Early scaffold — see project plan for phased roadmap (data pipeline, card
database/browser, deckbuilder, accounts, sharing/export).
