/**
 * Database schema, as an ordered list of migrations.
 *
 * Each entry runs exactly once, inside a transaction, and its index is stored
 * in `PRAGMA user_version`. Never edit a migration that has shipped: append a
 * new one instead.
 */
export const migrations: readonly string[] = [
  /* 1 — initial schema */ `
  CREATE TABLE users (
    id            INTEGER PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name          TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('admin','editor','author')),
    bio           TEXT NOT NULL DEFAULT '',
    avatar_id     INTEGER REFERENCES media(id) ON DELETE SET NULL,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    last_login_at TEXT
  );

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    expires_at TEXT NOT NULL,
    ip_hash    TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX sessions_user ON sessions(user_id);

  CREATE TABLE settings (
    key    TEXT NOT NULL,
    locale TEXT NOT NULL DEFAULT '',
    value  TEXT NOT NULL,
    PRIMARY KEY (key, locale)
  );

  CREATE TABLE media (
    id            INTEGER PRIMARY KEY,
    filename      TEXT NOT NULL UNIQUE,
    original_name TEXT NOT NULL,
    mime          TEXT NOT NULL,
    size          INTEGER NOT NULL,
    width         INTEGER,
    height        INTEGER,
    alt           TEXT NOT NULL DEFAULT '',
    title         TEXT NOT NULL DEFAULT '',
    uploaded_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );

  CREATE TABLE posts (
    id                INTEGER PRIMARY KEY,
    type              TEXT NOT NULL CHECK (type IN ('post','page')),
    locale            TEXT NOT NULL CHECK (locale IN ('fa','en')),
    slug              TEXT NOT NULL,
    title             TEXT NOT NULL,
    excerpt           TEXT NOT NULL DEFAULT '',
    content           TEXT NOT NULL DEFAULT '',
    content_text      TEXT NOT NULL DEFAULT '',
    status            TEXT NOT NULL CHECK (status IN ('draft','pending','published','trash')),
    author_id         INTEGER REFERENCES users(id) ON DELETE SET NULL,
    featured_media_id INTEGER REFERENCES media(id) ON DELETE SET NULL,
    template          TEXT NOT NULL DEFAULT 'default',
    menu_order        INTEGER NOT NULL DEFAULT 0,
    comments_open     INTEGER NOT NULL DEFAULT 1,
    pinned            INTEGER NOT NULL DEFAULT 0,
    meta_title        TEXT NOT NULL DEFAULT '',
    meta_description  TEXT NOT NULL DEFAULT '',
    views             INTEGER NOT NULL DEFAULT 0,
    published_at      TEXT,
    created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (type, locale, slug)
  );
  CREATE INDEX posts_listing ON posts(type, locale, status, published_at DESC);

  CREATE TABLE terms (
    id          INTEGER PRIMARY KEY,
    taxonomy    TEXT NOT NULL CHECK (taxonomy IN ('category','tag')),
    locale      TEXT NOT NULL CHECK (locale IN ('fa','en')),
    name        TEXT NOT NULL,
    slug        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    UNIQUE (taxonomy, locale, slug)
  );

  CREATE TABLE post_terms (
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
    PRIMARY KEY (post_id, term_id)
  );
  CREATE INDEX post_terms_term ON post_terms(term_id);

  CREATE TABLE revisions (
    id         INTEGER PRIMARY KEY,
    post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    excerpt    TEXT NOT NULL,
    content    TEXT NOT NULL,
    author_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX revisions_post ON revisions(post_id, id DESC);

  CREATE TABLE comments (
    id           INTEGER PRIMARY KEY,
    post_id      INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    parent_id    INTEGER REFERENCES comments(id) ON DELETE CASCADE,
    user_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
    author_name  TEXT NOT NULL,
    author_email TEXT NOT NULL,
    content      TEXT NOT NULL,
    status       TEXT NOT NULL CHECK (status IN ('pending','approved','spam','trash')),
    ip_hash      TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX comments_post ON comments(post_id, status);

  CREATE TABLE projects (
    id             INTEGER PRIMARY KEY,
    locale         TEXT NOT NULL CHECK (locale IN ('fa','en')),
    slug           TEXT NOT NULL,
    title          TEXT NOT NULL,
    category       TEXT NOT NULL DEFAULT '',
    year           TEXT NOT NULL DEFAULT '',
    role           TEXT NOT NULL DEFAULT '',
    summary        TEXT NOT NULL DEFAULT '',
    content        TEXT NOT NULL DEFAULT '',
    stack          TEXT NOT NULL DEFAULT '[]',
    cover_media_id INTEGER REFERENCES media(id) ON DELETE SET NULL,
    live_url       TEXT NOT NULL DEFAULT '',
    source_url     TEXT NOT NULL DEFAULT '',
    featured       INTEGER NOT NULL DEFAULT 0,
    status         TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft','published')),
    sort           INTEGER NOT NULL DEFAULT 0,
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (locale, slug)
  );

  CREATE TABLE experiences (
    id          INTEGER PRIMARY KEY,
    locale      TEXT NOT NULL CHECK (locale IN ('fa','en')),
    kind        TEXT NOT NULL DEFAULT 'work' CHECK (kind IN ('work','education')),
    organization TEXT NOT NULL,
    title       TEXT NOT NULL,
    period      TEXT NOT NULL DEFAULT '',
    location    TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    stack       TEXT NOT NULL DEFAULT '[]',
    current     INTEGER NOT NULL DEFAULT 0,
    sort        INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE skills (
    id        INTEGER PRIMARY KEY,
    name      TEXT NOT NULL,
    group_key TEXT NOT NULL DEFAULT 'frontend' CHECK (group_key IN ('frontend','backend','mobile','tools','design')),
    level     INTEGER NOT NULL DEFAULT 80 CHECK (level BETWEEN 0 AND 100),
    sort      INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE services (
    id          INTEGER PRIMARY KEY,
    locale      TEXT NOT NULL CHECK (locale IN ('fa','en')),
    title       TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    icon        TEXT NOT NULL DEFAULT 'code',
    sort        INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE testimonials (
    id        INTEGER PRIMARY KEY,
    locale    TEXT NOT NULL CHECK (locale IN ('fa','en')),
    quote     TEXT NOT NULL,
    author    TEXT NOT NULL,
    role      TEXT NOT NULL DEFAULT '',
    published INTEGER NOT NULL DEFAULT 1,
    sort      INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE menu_items (
    id       INTEGER PRIMARY KEY,
    locale   TEXT NOT NULL CHECK (locale IN ('fa','en')),
    location TEXT NOT NULL DEFAULT 'header' CHECK (location IN ('header','footer')),
    label    TEXT NOT NULL,
    href     TEXT NOT NULL,
    new_tab  INTEGER NOT NULL DEFAULT 0,
    sort     INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE messages (
    id         INTEGER PRIMARY KEY,
    name       TEXT NOT NULL,
    email      TEXT NOT NULL,
    subject    TEXT NOT NULL DEFAULT '',
    body       TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','archived')),
    starred    INTEGER NOT NULL DEFAULT 0,
    locale     TEXT NOT NULL DEFAULT 'fa',
    ip_hash    TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX messages_status ON messages(status, created_at DESC);

  CREATE TABLE audit_log (
    id         INTEGER PRIMARY KEY,
    user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action     TEXT NOT NULL,
    target     TEXT NOT NULL DEFAULT '',
    meta       TEXT NOT NULL DEFAULT '',
    ip_hash    TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX audit_created ON audit_log(created_at DESC);

  CREATE TABLE page_views (
    day   TEXT NOT NULL,
    path  TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, path)
  );
  `,
  // 2: remember the status a post had before it was trashed, so restoring puts it back.
  `ALTER TABLE posts ADD COLUMN trashed_from TEXT;`,
  // 3: persistent fixed-window rate limits shared across processes and restarts.
  `
  CREATE TABLE rate_limits (
    key      TEXT PRIMARY KEY,
    count    INTEGER NOT NULL,
    reset_at INTEGER NOT NULL
  );
  CREATE INDEX rate_limits_reset ON rate_limits(reset_at);
  `,
];
