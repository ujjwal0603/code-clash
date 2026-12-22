-- Keep personal history lookups bounded by this player's successful attempts.
create index attempts_player_solved on attempts(player_id,match_id)
  include (received_at,language) where verdict='pass' and type in ('patch','final');
create index daily_player_solved on daily_attempts(player_id,day) where correct;
