-- score (スコア) and blade (ブレード) are distinct stats: score is a Live card's point
-- value, blade is a Member card's stat. 0001 only had one `score` column for both.
alter table cards add column blade integer;

-- special_hearts (特殊ハート) are Yell/cheer-icon triggers distinct from the normal
-- 6 heart colors (基本ハート / 必要ハート, still in `hearts`) — e.g. a Score+1 icon or
-- a Draw icon revealed during Yell. Kept as its own column rather than folded into
-- `hearts` so card search can filter on them separately.
alter table cards add column special_hearts jsonb;

-- bladeheart (ブレードハート) — a Member card's single top-left heart-color icon: what
-- gets added to the revealer's heart total when this exact card is flipped face-up
-- during a Yell reveal. Distinct from `hearts` (基本ハート), which is the on-stage total
-- this member itself contributes toward live success and can span multiple colors.
-- Nullable: the site doesn't expose this field on cards from the earliest sets (e.g. PLSD01).
alter table cards add column bladeheart text;
