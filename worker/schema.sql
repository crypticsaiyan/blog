CREATE TABLE IF NOT EXISTS reads (
  slug   TEXT NOT NULL,
  reader TEXT NOT NULL,
  at     INTEGER NOT NULL,
  PRIMARY KEY (slug, reader)
);
