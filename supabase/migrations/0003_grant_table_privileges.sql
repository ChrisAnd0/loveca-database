-- Standard Supabase projects auto-grant anon/authenticated/service_role SELECT/INSERT/
-- UPDATE/DELETE on public-schema tables, with RLS policies (see 0001) as the actual
-- row-level gate on top. That base grant never got applied here — only `postgres` had
-- it (confirmed via information_schema.role_table_grants), which is why service_role
-- writes were failing with a plain "permission denied for table" error, independent of
-- RLS. This grants what should already have been there and makes it automatic for any
-- table created from here on.
grant select, insert, update, delete on expansions, cards, decks, deck_cards
  to anon, authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated, service_role;
