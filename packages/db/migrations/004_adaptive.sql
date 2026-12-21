-- Old matches continue to use their pinned puzzle version.
alter table matches add column variant jsonb;
alter table matches add column bot_ms int check (bot_ms is null or
  (not ranked and kind='code' and bot_ms between 1000 and 599999));
-- This non-login seat is shared across independent time trials and has no queue slot.
insert into players(id,nickname) values('00000000-0000-4000-8000-000000000004','Tempo Bot');
