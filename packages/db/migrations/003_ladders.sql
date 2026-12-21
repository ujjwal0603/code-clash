alter table players add column blitz_rating int not null default 1200, add column blitz_games int not null default 0;
alter table matches add column pace text not null default 'rapid' check (pace in ('blitz','rapid'));
alter table player_slots add column pace text not null default 'rapid' check (pace in ('blitz','rapid'));
create index on players(blitz_rating desc,blitz_games desc,id) where blitz_games>0;
create table sign_in_challenges (
  key_hash text primary key, kind text not null, challenge text not null, nickname text,
  expires_at timestamptz not null default now()+interval '5 minutes'
);
create index on sign_in_challenges(expires_at);
create table passkeys (
  id text primary key, public_key bytea not null, counter bigint not null, nickname text not null
);
