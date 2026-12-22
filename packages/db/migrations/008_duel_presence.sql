-- Deadlines belong to this duel. Another browser tab for the same player keeps the seat online.
alter table seats add column reconnect_by timestamptz;
alter table matches add column bot_rating integer check (bot_rating is null or bot_ms is not null);
