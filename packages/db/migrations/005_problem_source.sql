alter table player_slots add column track text not null default 'Mixed'
  check (track in ('Mixed', 'LeetCode', 'Codeforces'));
