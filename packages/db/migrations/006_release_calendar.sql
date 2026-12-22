-- The launch date belongs to this installation, not to a single process or deploy.
create table release_calendar (
  name text primary key,
  launched date not null default (now() at time zone 'Asia/Kolkata')::date
);
insert into release_calendar(name) values ('library-v1');

create view library_day as
select (t::date - launched) as elapsed, t::date::text as today,
  ceil(extract(epoch from (date_trunc('day',t)+interval '1 day'-t))*1000)::int as remaining_ms
from release_calendar, (select now() at time zone 'Asia/Kolkata' t) clock
where name='library-v1';

-- Imported rows are links and public metadata only, never executable tests.
create table cf_feed (
  code text primary key,
  info jsonb not null,
  imported_on date not null default (now() at time zone 'Asia/Kolkata')::date
);
alter table release_calendar add column cf_synced date, add column retry_after timestamptz;
