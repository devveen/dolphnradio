/**
 * Preview stand-in for @/lib/db: an in-memory store, saved in localStorage,
 * that answers exactly the SQL the club's server functions send. Any query it
 * does not recognise throws, so a changed query cannot pass silently.
 * Timestamps come back the way Postgres prints `timestamptz::text`.
 */
type Row = Record<string, any>;
type Db = {
  seq: number;
  club_members: Row[];
  track_shares: Row[];
  club_notes: Row[];
  member_articles: Row[];
  articles: Row[];
};

const KEY = "harness-db";

function empty(): Db {
  return { seq: 0, club_members: [], track_shares: [], club_notes: [], member_articles: [], articles: [] };
}

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty(), ...JSON.parse(raw) } : empty();
  } catch {
    return empty();
  }
}

function save(db: Db) {
  localStorage.setItem(KEY, JSON.stringify(db));
}

/** Postgres `now()::text` in a UTC session: "2026-11-30 05:43:12.123456+00". */
export function pgNow(date = new Date()) {
  const iso = date.toISOString(); // 2026-11-30T05:43:12.123Z
  return `${iso.slice(0, 10)} ${iso.slice(11, 23)}456+00`;
}

const pick = (row: Row, cols: string[]) => Object.fromEntries(cols.map((c) => [c, row[c]]));

export type Sql = <T = Row>(strings: TemplateStringsArray, ...values: unknown[]) => Promise<T[]>;

function run(text: string, v: unknown[]): Row[] {
  const db = load();
  const q = text.replace(/\s+/g, " ").trim().toLowerCase();
  const id = () => ++db.seq;
  const done = (rows: Row[] = []) => {
    save(db);
    return rows;
  };

  if (q.startsWith("insert into club_members")) {
    const [name, email, note] = v as string[];
    const hit = db.club_members.find((m) => m.email === email);
    if (hit) {
      if (!q.includes("do nothing")) Object.assign(hit, { name, note });
    } else db.club_members.push({ id: id(), name, email, note, created_at: pgNow() });
    return done();
  }
  if (q.startsWith("insert into track_shares")) {
    const [name, email, link, what, why, credits] = v as string[];
    db.track_shares.push({ id: id(), name, email, link, what, why, credits, status: "pending", created_at: pgNow() });
    return done();
  }
  if (q.startsWith("select id::int as id, name, body, created_at::text as at from club_notes")) {
    return db.club_notes
      .filter((n) => n.subject === v[0] && !n.hidden)
      .sort((a, b) => a.id - b.id)
      .map((n) => ({ id: n.id, name: n.name, body: n.body, at: n.created_at }));
  }
  if (q.startsWith("select id::int as id from club_notes where subject =")) {
    const since = Date.now() - 10 * 60000;
    const parse = (t: string) => new Date(t.replace(" ", "T").replace(/\+00$/, "Z").replace(/(\.\d{3})\d+/, "$1")).getTime();
    return db.club_notes
      .filter((n) => n.subject === v[0] && n.name === v[1] && n.body === v[2] && parse(n.created_at) > since)
      .slice(0, 1)
      .map((n) => ({ id: n.id }));
  }
  if (q.startsWith("insert into club_notes")) {
    const [subject, name, body] = v as string[];
    db.club_notes.push({ id: id(), subject, name, body, hidden: false, created_at: pgNow() });
    return done();
  }
  if (q.startsWith("update club_notes set hidden = true where id =")) {
    const note = db.club_notes.find((n) => n.id === v[0]);
    if (note) note.hidden = true;
    return done();
  }
  if (q.startsWith("select id::int as id, name, email, title, kicker, dek, body from member_articles")) {
    const cols = ["id", "name", "email", "title", "kicker", "dek", "body"];
    const rows = db.member_articles.filter((m) => m.status === "pending");
    if (q.includes("where id =")) return rows.filter((m) => m.id === v[0]).map((m) => pick(m, cols));
    return rows.sort((a, b) => a.id - b.id).map((m) => pick(m, cols));
  }
  if (q.startsWith("insert into member_articles")) {
    const [name, email, title, kicker, dek, body] = v as string[];
    db.member_articles.push({ id: id(), name, email, title, kicker, dek, body, status: "pending", created_at: pgNow() });
    return done();
  }
  if (q.startsWith("update member_articles set status = 'declined' where id =")) {
    const m = db.member_articles.find((row) => row.id === v[0] && row.status === "pending");
    if (m) m.status = "declined";
    return done();
  }
  if (q.startsWith("update member_articles set status = 'published' where id =")) {
    const m = db.member_articles.find((row) => row.id === v[0]);
    if (m) m.status = "published";
    return done();
  }
  if (q === "select slug from articles") return db.articles.map((a) => ({ slug: a.slug }));
  if (q.startsWith("select slug, title, kicker, published_on as date, dek, body, hidden from articles")) {
    return db.articles.map((a) => pick(a, ["slug", "title", "kicker", "date", "dek", "body", "hidden"]));
  }
  if (q.startsWith("insert into articles")) {
    const [slug, title, kicker, date, dek, body] = v as string[];
    const hiddenNew = q.includes(", true, now())");
    const existing = db.articles.find((a) => a.slug === slug);
    if (existing) {
      if (!q.includes("on conflict")) throw new Error(`duplicate key value violates unique constraint "articles_pkey"`);
      if (q.includes("do update set hidden = true")) Object.assign(existing, { hidden: true });
      else Object.assign(existing, { title, kicker, date, dek, body, hidden: false });
    } else {
      db.articles.push({ slug, title, kicker, date, dek, body, hidden: hiddenNew });
    }
    return done();
  }
  if (q.startsWith("delete from articles where slug =")) {
    db.articles = db.articles.filter((a) => a.slug !== v[0]);
    return done();
  }
  if (q.startsWith("update articles set hidden = false")) {
    const a = db.articles.find((row) => row.slug === v[0]);
    if (a) a.hidden = false;
    return done();
  }
  if (q.startsWith("select id::int as id, name, link, what, why, credits from track_shares")) {
    return db.track_shares
      .filter((t) => t.status === "accepted")
      .sort((a, b) => b.id - a.id)
      .slice(0, 24)
      .map((t) => pick(t, ["id", "name", "link", "what", "why", "credits"]));
  }
  if (q.startsWith("select id::int as id, name, email, link, what, why, credits, created_at::text as at from track_shares")) {
    return db.track_shares
      .filter((t) => t.status === "pending")
      .sort((a, b) => a.id - b.id)
      .map((t) => ({ ...pick(t, ["id", "name", "email", "link", "what", "why", "credits"]), at: t.created_at }));
  }
  if (q.startsWith("select id::int as id, name, email, note, created_at::text as at from club_members")) {
    return [...db.club_members].sort((a, b) => b.id - a.id).map((m) => ({ ...pick(m, ["id", "name", "email", "note"]), at: m.created_at }));
  }
  if (q.startsWith("update track_shares set status =")) {
    const t = db.track_shares.find((row) => row.id === v[1]);
    if (t) t.status = v[0];
    return done();
  }
  throw new Error(`Preview database does not know this query: ${q}`);
}

const sql: Sql = async (strings, ...values) => {
  if (localStorage.getItem("harness-db-down") === "1") throw new Error("connect ECONNREFUSED");
  return run(strings.join("?"), values) as any;
};

export async function getSql(): Promise<Sql> {
  return sql;
}

export const harnessDb = { load, save, empty, KEY };
