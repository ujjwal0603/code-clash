alter table attempts add column language text check (language in ('python3','cpp','java'));
update attempts set language='python3' where type in ('sample','final');
alter table attempts add constraint attempt_language_required check ((type='patch') = (language is null));
alter table provider_health add column languages text[] not null default '{}';
alter table matches add column hunt_language text not null default 'python3' check (hunt_language in ('python3','cpp','java'));
create index on rating_events(player_id,match_id);
create index on players(rating desc,ranked_games desc,id) where ranked_games>0;
