-- Moderation for the club's public inputs.
-- Shared tracks wait for the desk; accepted ones go on the members' shelf.
alter table track_shares add column if not exists status text not null default 'pending';
-- Notes the desk takes down stay in the table but leave the thread.
alter table club_notes add column if not exists hidden boolean not null default false;
create index if not exists club_notes_subject_idx on club_notes (subject, id);
create index if not exists track_shares_status_idx on track_shares (status, id);
