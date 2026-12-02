-- Additive platform foundation. Apply after 0001. No existing table is rebuilt.
-- These tables do not enable clinical service, payments or new privileges in the API.

CREATE TABLE IF NOT EXISTS pq_user_roles (
  user_id TEXT NOT NULL REFERENCES pq_users(id),
  role TEXT NOT NULL CHECK (role IN ('patient','doctor','administrator')),
  granted_by TEXT REFERENCES pq_users(id),
  granted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(user_id,role)
);
INSERT OR IGNORE INTO pq_user_roles(user_id,role,granted_at)
SELECT id,role,created_at FROM pq_users;
CREATE TRIGGER IF NOT EXISTS pq_sync_initial_role AFTER INSERT ON pq_users
BEGIN
  INSERT OR IGNORE INTO pq_user_roles(user_id,role,granted_at) VALUES(NEW.id,NEW.role,NEW.created_at);
END;
CREATE TRIGGER IF NOT EXISTS pq_sync_legacy_role AFTER UPDATE OF role ON pq_users
WHEN NEW.role <> OLD.role
BEGIN
  DELETE FROM pq_user_roles WHERE user_id=NEW.id AND role=OLD.role;
  INSERT OR IGNORE INTO pq_user_roles(user_id,role) VALUES(NEW.id,NEW.role);
END;

CREATE TABLE IF NOT EXISTS pq_patient_profiles (
  user_id TEXT PRIMARY KEY REFERENCES pq_users(id),
  full_name TEXT,
  birth_date TEXT CHECK (birth_date IS NULL OR (length(birth_date)=10 AND birth_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
  phone TEXT,
  timezone TEXT NOT NULL DEFAULT 'America/Santiago',
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pq_professional_profiles (
  user_id TEXT PRIMARY KEY REFERENCES pq_users(id),
  full_name TEXT NOT NULL,
  registry_number TEXT,
  specialty TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','suspended')),
  verified_by TEXT REFERENCES pq_users(id),
  verified_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pq_treatments (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT OR IGNORE INTO pq_treatments(id,slug,name,description,created_at,updated_at)
VALUES('herpes','herpes','Herpes','Servicio en preparación. Sin protocolo clínico habilitado.',strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));

CREATE TABLE IF NOT EXISTS pq_questionnaire_versions (
  id TEXT PRIMARY KEY,
  treatment_id TEXT NOT NULL REFERENCES pq_treatments(id),
  questionnaire_key TEXT NOT NULL,
  version TEXT NOT NULL,
  definition_json TEXT NOT NULL CHECK (json_valid(definition_json)),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','retired')),
  is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo IN (0,1)),
  created_by TEXT REFERENCES pq_users(id),
  created_at TEXT NOT NULL,
  UNIQUE(questionnaire_key,version),
  UNIQUE(id,treatment_id)
);
CREATE TRIGGER IF NOT EXISTS pq_freeze_published_questionnaire
BEFORE UPDATE ON pq_questionnaire_versions
WHEN OLD.status IN ('published','retired') AND (
  NEW.definition_json <> OLD.definition_json OR NEW.questionnaire_key <> OLD.questionnaire_key
  OR NEW.version <> OLD.version OR NEW.treatment_id <> OLD.treatment_id OR NEW.is_demo <> OLD.is_demo
  OR NEW.id <> OLD.id OR (OLD.status='retired' AND NEW.status <> 'retired') OR NEW.status='draft'
)
BEGIN SELECT RAISE(ABORT,'Create a new questionnaire version instead of editing a published one'); END;
CREATE TRIGGER IF NOT EXISTS pq_keep_published_questionnaire
BEFORE DELETE ON pq_questionnaire_versions WHEN OLD.status IN ('published','retired')
BEGIN SELECT RAISE(ABORT,'Published questionnaire history must be retained'); END;

CREATE TABLE IF NOT EXISTS pq_case_context (
  case_id TEXT PRIMARY KEY REFERENCES pq_cases(id),
  treatment_id TEXT NOT NULL REFERENCES pq_treatments(id),
  questionnaire_version_id TEXT,
  FOREIGN KEY(questionnaire_version_id,treatment_id) REFERENCES pq_questionnaire_versions(id,treatment_id)
);
CREATE INDEX IF NOT EXISTS pq_cases_by_treatment ON pq_case_context(treatment_id,case_id);
CREATE TRIGGER IF NOT EXISTS pq_case_questionnaire_matches_insert BEFORE INSERT ON pq_case_context
WHEN NEW.questionnaire_version_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM pq_questionnaire_versions q JOIN pq_cases c ON c.id=NEW.case_id
  WHERE q.id=NEW.questionnaire_version_id AND q.questionnaire_key=c.questionnaire_id AND q.version=c.questionnaire_version
)
BEGIN SELECT RAISE(ABORT,'Case context must reference the questionnaire that was submitted'); END;
CREATE TRIGGER IF NOT EXISTS pq_case_questionnaire_matches_update BEFORE UPDATE ON pq_case_context
WHEN NEW.questionnaire_version_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM pq_questionnaire_versions q JOIN pq_cases c ON c.id=NEW.case_id
  WHERE q.id=NEW.questionnaire_version_id AND q.questionnaire_key=c.questionnaire_id AND q.version=c.questionnaire_version
)
BEGIN SELECT RAISE(ABORT,'Case context must reference the questionnaire that was submitted'); END;

CREATE TABLE IF NOT EXISTS pq_legal_documents (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('privacy','terms','telehealth','data_processing')),
  version TEXT NOT NULL,
  text_content TEXT NOT NULL,
  published_at TEXT NOT NULL,
  UNIQUE(kind,version)
);
CREATE TRIGGER IF NOT EXISTS pq_legal_no_update BEFORE UPDATE ON pq_legal_documents
BEGIN SELECT RAISE(ABORT,'Publish a new legal document version instead'); END;
CREATE TRIGGER IF NOT EXISTS pq_legal_no_delete BEFORE DELETE ON pq_legal_documents
BEGIN SELECT RAISE(ABORT,'Published legal document history must be retained'); END;
CREATE TABLE IF NOT EXISTS pq_consents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES pq_users(id),
  legal_document_id TEXT NOT NULL REFERENCES pq_legal_documents(id),
  case_id TEXT REFERENCES pq_cases(id),
  accepted INTEGER NOT NULL CHECK (accepted IN (0,1)),
  recorded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pq_consents_by_user ON pq_consents(user_id,recorded_at);

-- Metadata is stored here. File bytes belong in a private R2 bucket.
CREATE UNIQUE INDEX IF NOT EXISTS pq_case_patient_pair ON pq_cases(id,patient_id);
CREATE TABLE IF NOT EXISTS pq_files (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES pq_users(id),
  uploaded_by TEXT NOT NULL REFERENCES pq_users(id),
  case_id TEXT,
  object_key TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER CHECK (size_bytes IS NULL OR size_bytes >= 0),
  sha256 TEXT CHECK (sha256 IS NULL OR length(sha256)=64),
  category TEXT NOT NULL CHECK (category IN ('exam_order','exam_result','prescription','attachment','professional_credential')),
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','available','rejected','archived')),
  created_at TEXT NOT NULL,
  FOREIGN KEY(case_id,owner_user_id) REFERENCES pq_cases(id,patient_id),
  UNIQUE(id,case_id)
);
CREATE INDEX IF NOT EXISTS pq_files_by_owner ON pq_files(owner_user_id,created_at);
CREATE INDEX IF NOT EXISTS pq_files_by_case ON pq_files(case_id,created_at);

CREATE TABLE IF NOT EXISTS pq_reviews (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES pq_cases(id),
  professional_id TEXT NOT NULL REFERENCES pq_users(id),
  version INTEGER NOT NULL CHECK (version > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','signed','superseded')),
  private_notes TEXT NOT NULL DEFAULT '',
  patient_summary TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  signed_at TEXT,
  CHECK ((status='draft' AND signed_at IS NULL) OR (status IN ('signed','superseded') AND signed_at IS NOT NULL)),
  UNIQUE(case_id,version)
);
CREATE TRIGGER IF NOT EXISTS pq_preserve_signed_review BEFORE UPDATE ON pq_reviews
WHEN OLD.status IN ('signed','superseded') AND (
  NEW.private_notes<>OLD.private_notes OR NEW.patient_summary<>OLD.patient_summary
  OR NEW.case_id<>OLD.case_id OR NEW.professional_id<>OLD.professional_id OR NEW.version<>OLD.version
  OR NEW.signed_at IS NOT OLD.signed_at OR NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at
  OR NEW.status='draft' OR (OLD.status='superseded' AND NEW.status<>'superseded')
)
BEGIN SELECT RAISE(ABORT,'Signed reviews require a new version for corrections'); END;
CREATE TRIGGER IF NOT EXISTS pq_keep_signed_review BEFORE DELETE ON pq_reviews
WHEN OLD.status IN ('signed','superseded')
BEGIN SELECT RAISE(ABORT,'Signed review history must be retained'); END;

CREATE TABLE IF NOT EXISTS pq_exam_catalog (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE,
  name TEXT NOT NULL,
  sample_type TEXT,
  active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0,1))
);
CREATE TABLE IF NOT EXISTS pq_case_exams (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES pq_cases(id),
  exam_id TEXT NOT NULL REFERENCES pq_exam_catalog(id),
  ordered_by TEXT NOT NULL REFERENCES pq_users(id),
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','result_uploaded','reviewed','cancelled')),
  result_file_id TEXT,
  reviewed_by TEXT REFERENCES pq_users(id),
  requested_at TEXT NOT NULL,
  reviewed_at TEXT,
  FOREIGN KEY(result_file_id,case_id) REFERENCES pq_files(id,case_id)
);
CREATE INDEX IF NOT EXISTS pq_exams_by_case ON pq_case_exams(case_id,status);

CREATE TABLE IF NOT EXISTS pq_payments (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES pq_cases(id),
  provider TEXT NOT NULL,
  external_order_id TEXT,
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  currency TEXT NOT NULL DEFAULT 'CLP' CHECK (currency IN ('CLP','USD')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','cancelled','partially_refunded','refunded')),
  refunded_minor INTEGER NOT NULL DEFAULT 0 CHECK (refunded_minor >= 0 AND refunded_minor <= amount_minor),
  is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo IN (0,1)),
  created_at TEXT NOT NULL,
  paid_at TEXT,
  UNIQUE(provider,external_order_id)
);
CREATE INDEX IF NOT EXISTS pq_payments_by_case ON pq_payments(case_id,created_at);
CREATE TABLE IF NOT EXISTS pq_payment_events (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES pq_payments(id),
  external_event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL CHECK (length(payload_sha256)=64),
  received_at TEXT NOT NULL,
  processed_at TEXT,
  UNIQUE(payment_id,external_event_id)
);

CREATE TABLE IF NOT EXISTS pq_notifications (
  id TEXT PRIMARY KEY,
  recipient_id TEXT NOT NULL REFERENCES pq_users(id),
  case_id TEXT REFERENCES pq_cases(id),
  channel TEXT NOT NULL CHECK (channel IN ('email','in_app')),
  template_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed','read')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  created_at TEXT NOT NULL,
  sent_at TEXT,
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS pq_notifications_by_recipient ON pq_notifications(recipient_id,status,created_at);
CREATE TABLE IF NOT EXISTS pq_audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES pq_users(id),
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(metadata_json)),
  occurred_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pq_audit_by_resource ON pq_audit_log(resource_type,resource_id,occurred_at);
CREATE TRIGGER IF NOT EXISTS pq_audit_no_update BEFORE UPDATE ON pq_audit_log
BEGIN SELECT RAISE(ABORT,'Audit events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS pq_audit_no_delete BEFORE DELETE ON pq_audit_log
BEGIN SELECT RAISE(ABORT,'Audit events are append-only'); END;
