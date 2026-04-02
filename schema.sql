-- Pesquisa de Probabilidade - D1 Schema
-- Run: wrangler d1 execute prob-survey --file schema.sql

-- ============================================================
-- Tables
-- ============================================================

CREATE TABLE IF NOT EXISTS respondents (
    id                TEXT PRIMARY KEY,       -- uuid4().hex[:16], generated server-side
    age               TEXT,                   -- age range, e.g. "25-34"
    gender            TEXT,
    state             TEXT,                   -- Brazilian state, e.g. "MG", "SP"
    native_speaker    TEXT,                   -- "Sim" / "Não"
    education         TEXT,                   -- education level
    field             TEXT,                   -- field of work/study
    stats_familiarity TEXT,                   -- familiarity with probability/statistics
    ip_hash           TEXT NOT NULL,          -- SHA-256(IP + salt)
    created_at        TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expressions (
    id          INTEGER PRIMARY KEY,
    expression  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS answers (
    respondent_id  TEXT    NOT NULL REFERENCES respondents(id),
    expression_id  INTEGER NOT NULL REFERENCES expressions(id),
    value          INTEGER NOT NULL CHECK (value BETWEEN 0 AND 100),
    PRIMARY KEY (respondent_id, expression_id)
);

-- ============================================================
-- Indexes
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_ip   ON respondents(ip_hash, created_at);
CREATE INDEX IF NOT EXISTS idx_expr ON answers(expression_id);

-- ============================================================
-- Seed: 28 Brazilian Portuguese probability expressions
-- ============================================================

INSERT OR IGNORE INTO expressions (id, expression) VALUES
    (1,  'Com certeza'),
    (2,  'É batata'),
    (3,  'Pode apostar'),
    (4,  'Sem sombra de dúvida'),
    (5,  'Tá garantido'),
    (6,  'Muito provavelmente'),
    (7,  'Quase certo'),
    (8,  'Tudo indica que sim'),
    (9,  'Grandes chances'),
    (10, 'Provavelmente'),
    (11, 'É provável'),
    (12, 'Deve ser'),
    (13, 'Acho que sim'),
    (14, 'Capaz'),
    (15, 'Vai saber'),
    (16, 'Pode ser que sim, pode ser que não'),
    (17, 'Vai que...'),
    (18, 'Acho difícil'),
    (19, 'Duvido'),
    (20, 'Sei não, hein'),
    (21, 'Dificilmente'),
    (22, 'Duvido muito'),
    (23, 'Só um milagre'),
    (24, 'Impossível'),
    (25, 'Nem a pau'),
    (26, 'De jeito nenhum'),
    (27, 'Nem que a vaca tussa'),
    (28, 'Pode tirar o cavalinho da chuva');
