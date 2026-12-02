PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS pq_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'patient' CHECK (role IN ('patient','doctor')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pq_challenges (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('patient','doctor')),
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  consumed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS pq_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES pq_users(id),
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pq_sessions_user ON pq_sessions(user_id);
CREATE TABLE IF NOT EXISTS pq_rate_limits (
  key TEXT PRIMARY KEY,
  window INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS pq_cases (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES pq_users(id),
  submission_id TEXT NOT NULL,
  questionnaire_id TEXT NOT NULL,
  questionnaire_version TEXT NOT NULL,
  answers_json TEXT NOT NULL,
  consent_json TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo = 1),
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment','in_review','needs_information','document_ready','referred')),
  assigned_doctor_id TEXT REFERENCES pq_users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  last_operation TEXT,
  UNIQUE(patient_id, submission_id)
);
CREATE INDEX IF NOT EXISTS pq_cases_patient ON pq_cases(patient_id, created_at);
CREATE INDEX IF NOT EXISTS pq_cases_doctor ON pq_cases(assigned_doctor_id, created_at);
CREATE TABLE IF NOT EXISTS pq_events (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES pq_cases(id),
  actor_id TEXT NOT NULL REFERENCES pq_users(id),
  label TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pq_messages (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES pq_cases(id),
  author_id TEXT NOT NULL REFERENCES pq_users(id),
  author_role TEXT NOT NULL CHECK (author_role IN ('patient','doctor')),
  text TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pq_documents (
  case_id TEXT PRIMARY KEY REFERENCES pq_cases(id),
  object_key TEXT NOT NULL UNIQUE,
  author_id TEXT NOT NULL REFERENCES pq_users(id),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pq_outbox (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES pq_cases(id),
  recipient_id TEXT NOT NULL REFERENCES pq_users(id),
  delivered_at TEXT,
  created_at TEXT NOT NULL
);
