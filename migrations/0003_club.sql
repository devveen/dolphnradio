create table if not exists club_members (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists track_shares (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null,
  link text not null,
  what text not null,
  why text not null,
  credits text not null,
  created_at timestamptz not null default now()
);
