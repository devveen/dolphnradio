create table if not exists club_notes (
  id bigint generated always as identity primary key,
  subject text not null,
  name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists member_articles (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null,
  title text not null,
  kicker text not null,
  dek text not null,
  body text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
