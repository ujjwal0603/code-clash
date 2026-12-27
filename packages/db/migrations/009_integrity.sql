-- Keep pre-existing records. With inconsistent legacy data, migration fails atomically
-- so an operator can investigate it before retrying, instead of deleting game history.
alter table players add constraint nonnegative_game_counts check (ranked_games >= 0 and blitz_games >= 0);
alter table rating_events add constraint valid_rating_change check (before::bigint + delta = after);
alter table budgets add constraint nonnegative_used check (used >= 0);
alter table passkeys add constraint nonnegative_counter check (counter >= 0);
alter table attempts add constraint valid_attempt_kind check ((type = 'patch') = (patch_id is not null));
alter table judge_jobs add constraint valid_job_status check (status in ('queued','running','done'));
alter table player_slots add constraint slot_owns_seat foreign key (match_id, player_id)
  references seats (match_id, player_id);
alter table matches
  add constraint ranked_code_only check (not ranked or kind = 'code'),
  add constraint finished_timestamp check ((finished_at is not null) = (state in ('FINISHED','CANCELLED','VOID'))),
  add constraint winner_only_on_finish check (winner_id is null or state = 'FINISHED'),
  add constraint reserved_budget_owner check (reserved = 0 or (kind = 'code' and budget_day is not null and finished_at is null)),
  add constraint different_successor check (successor <> id),
  -- Recovery inserts matches before their seats and rematch links. Only that
  -- transaction defers these checks until the complete graph is in place.
  add constraint winner_in_match foreign key (id, winner_id) references seats (match_id, player_id)
    deferrable initially immediate,
  alter constraint matches_successor_fkey deferrable initially immediate;

-- Bound work to recent failures and eligible dispatches for frequent judge probes.
create index attempts_recent_judge_errors on attempts(received_at desc)
  where verdict = 'error' and type in ('sample','final');
create index judge_jobs_inflight on judge_jobs(dispatched_at)
  where status <> 'done' or last_error_class = 'uncertain';
create index queue_by_clock_source on player_slots(pace,track,queued_at,player_id)
  where state = 'queued';
create index slots_by_match on player_slots(match_id,player_id) where match_id is not null;
create index invites_by_match on invites(match_id);
create index invites_by_expiry on invites(expires_at);
create index events_by_expiry on pilot_events(at);
