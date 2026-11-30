create table if not exists articles (
  slug text primary key,
  title text not null,
  kicker text not null,
  published_on date not null,
  dek text not null,
  body text not null,
  hidden boolean not null default false,
  updated_at timestamptz not null default now()
);
