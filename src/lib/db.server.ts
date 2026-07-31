import pg from 'pg'

let pool: pg.Pool | undefined
let schemaReady: Promise<void> | undefined

function getPool() {
  if (!pool) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
  }
  return pool
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS terms (
  id SERIAL PRIMARY KEY,
  term TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  active_date DATE UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hints (
  id SERIAL PRIMARY KEY,
  term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  hint_order SMALLINT NOT NULL CHECK (hint_order BETWEEN 1 AND 5),
  hint_text TEXT NOT NULL,
  UNIQUE (term_id, hint_order)
);

CREATE TABLE IF NOT EXISTS player_games (
  term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  player_id UUID NOT NULL,
  guesses_used SMALLINT NOT NULL DEFAULT 0,
  solved BOOLEAN NOT NULL DEFAULT false,
  solved_at_guess SMALLINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (term_id, player_id)
);

CREATE TABLE IF NOT EXISTS guesses (
  id SERIAL PRIMARY KEY,
  term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  player_id UUID NOT NULL,
  guess_number SMALLINT NOT NULL,
  guess_text TEXT NOT NULL,
  overlap_count INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (term_id, player_id, guess_number)
);
`

export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = getPool()
      .query(SCHEMA_SQL)
      .then(() => undefined)
  }
  return schemaReady
}

export async function query<T extends pg.QueryResultRow = any>(
  text: string,
  params?: unknown[],
) {
  await ensureSchema()
  return getPool().query<T>(text, params)
}
