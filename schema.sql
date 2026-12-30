PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS persons (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    geni_id          TEXT UNIQUE,
    gedcom_id        TEXT UNIQUE,
    given_name       TEXT NOT NULL DEFAULT '',
    surname          TEXT NOT NULL DEFAULT '',
    married_name     TEXT NOT NULL DEFAULT '',
    nickname         TEXT NOT NULL DEFAULT '',
    suffix           TEXT NOT NULL DEFAULT '',
    display_name     TEXT NOT NULL DEFAULT '',
    sex              TEXT NOT NULL DEFAULT 'U' CHECK (sex IN ('M', 'F', 'X', 'U')),
    is_living        INTEGER NOT NULL DEFAULT 0 CHECK (is_living IN (0, 1)),

    birth_date       TEXT NOT NULL DEFAULT '',
    birth_year       INTEGER,
    birth_place      TEXT NOT NULL DEFAULT '',
    death_date       TEXT NOT NULL DEFAULT '',
    death_year       INTEGER,
    death_place      TEXT NOT NULL DEFAULT '',
    burial_date      TEXT NOT NULL DEFAULT '',
    burial_place     TEXT NOT NULL DEFAULT '',

    occupation       TEXT NOT NULL DEFAULT '',
    email            TEXT NOT NULL DEFAULT '',
    profile_media_id INTEGER REFERENCES media(id) ON DELETE SET NULL,
    notes            TEXT NOT NULL DEFAULT '',
    geni_url         TEXT NOT NULL DEFAULT '',
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS person_names (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id        INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
    name_type        TEXT NOT NULL DEFAULT 'aka',
    full_name        TEXT NOT NULL,
    given_name       TEXT NOT NULL DEFAULT '',
    surname          TEXT NOT NULL DEFAULT '',
    UNIQUE(person_id, name_type, full_name)
);

CREATE TABLE IF NOT EXISTS families (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    geni_id          TEXT UNIQUE,
    gedcom_id        TEXT UNIQUE,
    partner1_id      INTEGER REFERENCES persons(id) ON DELETE SET NULL,
    partner2_id      INTEGER REFERENCES persons(id) ON DELETE SET NULL,
    relation_type    TEXT NOT NULL DEFAULT 'married' CHECK (relation_type IN ('married', 'partner', 'divorced', 'unknown')),
    marriage_date    TEXT NOT NULL DEFAULT '',
    marriage_year    INTEGER,
    marriage_place   TEXT NOT NULL DEFAULT '',
    divorce_date     TEXT NOT NULL DEFAULT '',
    divorce_year     INTEGER,
    notes            TEXT NOT NULL DEFAULT '',
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS family_children (
    family_id        INTEGER NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    child_id         INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
    relationship     TEXT NOT NULL DEFAULT 'biological' CHECK (relationship IN ('biological', 'adopted', 'foster', 'step', 'unknown')),
    sort_order       INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (family_id, child_id)
);

CREATE TABLE IF NOT EXISTS events (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id        INTEGER REFERENCES persons(id) ON DELETE CASCADE,
    family_id        INTEGER REFERENCES families(id) ON DELETE CASCADE,
    event_type       TEXT NOT NULL,
    event_date       TEXT NOT NULL DEFAULT '',
    event_year       INTEGER,
    place            TEXT NOT NULL DEFAULT '',
    value            TEXT NOT NULL DEFAULT '',
    notes            TEXT NOT NULL DEFAULT '',
    CHECK (person_id IS NOT NULL OR family_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS media (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    file_path        TEXT NOT NULL UNIQUE,
    thumb_path       TEXT NOT NULL DEFAULT '',
    media_type       TEXT NOT NULL DEFAULT 'photo' CHECK (media_type IN ('photo', 'document', 'audio', 'video', 'other')),
    mime_type        TEXT NOT NULL DEFAULT 'image/jpeg',
    title            TEXT NOT NULL DEFAULT '',
    caption          TEXT NOT NULL DEFAULT '',
    date_taken       TEXT NOT NULL DEFAULT '',
    place            TEXT NOT NULL DEFAULT '',
    source_url       TEXT NOT NULL DEFAULT '',
    geni_media_id    TEXT NOT NULL DEFAULT '',
    sha256           TEXT NOT NULL DEFAULT '',
    width            INTEGER,
    height           INTEGER,
    file_size        INTEGER,
    is_public        INTEGER DEFAULT NULL CHECK (is_public IN (0, 1)),
    created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS person_media (
    person_id        INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
    media_id         INTEGER NOT NULL REFERENCES media(id) ON DELETE CASCADE,
    is_primary       INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
    role             TEXT NOT NULL DEFAULT 'photo' CHECK (role IN ('portrait', 'photo', 'document', 'headstone', 'other')),
    caption          TEXT NOT NULL DEFAULT '',
    sort_order       INTEGER NOT NULL DEFAULT 0,
    crop_x           REAL,
    crop_y           REAL,
    crop_w           REAL,
    crop_h           REAL,
    PRIMARY KEY (person_id, media_id)
);

CREATE TABLE IF NOT EXISTS evidence (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    title            TEXT NOT NULL,
    evidence_type    TEXT NOT NULL DEFAULT 'record' CHECK (evidence_type IN ('civil_record', 'church_record', 'census', 'newspaper', 'grave', 'photo', 'website', 'tree_reference', 'oral', 'document', 'record', 'other')),
    repository       TEXT NOT NULL DEFAULT '',
    citation         TEXT NOT NULL DEFAULT '',
    url              TEXT NOT NULL DEFAULT '',
    media_id         INTEGER REFERENCES media(id) ON DELETE SET NULL,
    event_date       TEXT NOT NULL DEFAULT '',
    transcription    TEXT NOT NULL DEFAULT '',
    notes            TEXT NOT NULL DEFAULT '',
    confidence       TEXT NOT NULL DEFAULT 'medium' CHECK (confidence IN ('high', 'medium', 'low', 'unverified')),
    is_public        INTEGER DEFAULT NULL CHECK (is_public IN (0, 1)),
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS person_evidence (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id        INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
    evidence_id      INTEGER NOT NULL REFERENCES evidence(id) ON DELETE CASCADE,
    event_id         INTEGER REFERENCES events(id) ON DELETE SET NULL,
    claim            TEXT NOT NULL DEFAULT '',
    notes            TEXT NOT NULL DEFAULT '',
    UNIQUE(person_id, evidence_id, claim)
);

CREATE TABLE IF NOT EXISTS person_remarks (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id    INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
    title        TEXT NOT NULL DEFAULT '',
    body         TEXT NOT NULL,
    category     TEXT NOT NULL DEFAULT 'story' CHECK (category IN ('story', 'remark', 'bio', 'source_note')),
    source_label TEXT NOT NULL DEFAULT '',
    source_url   TEXT NOT NULL DEFAULT '',
    evidence_id  INTEGER REFERENCES evidence(id) ON DELETE SET NULL,
    sort_order   INTEGER NOT NULL DEFAULT 0,
    is_public    INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0, 1)),
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
    key              TEXT PRIMARY KEY,
    value            TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_persons_surname ON persons(surname);
CREATE INDEX IF NOT EXISTS idx_persons_given ON persons(given_name);
CREATE INDEX IF NOT EXISTS idx_persons_geni ON persons(geni_id);
CREATE INDEX IF NOT EXISTS idx_families_p1 ON families(partner1_id);
CREATE INDEX IF NOT EXISTS idx_families_p2 ON families(partner2_id);
CREATE INDEX IF NOT EXISTS idx_fc_child ON family_children(child_id);
CREATE INDEX IF NOT EXISTS idx_events_person ON events(person_id);
CREATE INDEX IF NOT EXISTS idx_events_family ON events(family_id);
CREATE INDEX IF NOT EXISTS idx_pm_person ON person_media(person_id);
CREATE INDEX IF NOT EXISTS idx_pm_media ON person_media(media_id);
CREATE INDEX IF NOT EXISTS idx_pe_person ON person_evidence(person_id);
CREATE INDEX IF NOT EXISTS idx_pe_evidence ON person_evidence(evidence_id);
CREATE INDEX IF NOT EXISTS idx_media_sha256 ON media(sha256);
CREATE INDEX IF NOT EXISTS idx_media_geni_id ON media(geni_media_id);
CREATE INDEX IF NOT EXISTS idx_pr_person ON person_remarks(person_id);

CREATE TRIGGER IF NOT EXISTS trg_persons_updated AFTER UPDATE ON persons
BEGIN
    UPDATE persons SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS trg_families_updated AFTER UPDATE ON families
BEGIN
    UPDATE families SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS trg_evidence_updated AFTER UPDATE ON evidence
BEGIN
    UPDATE evidence SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS trg_person_remarks_updated AFTER UPDATE ON person_remarks
BEGIN
    UPDATE person_remarks SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE VIEW IF NOT EXISTS v_person_summary AS
SELECT
    p.id,
    COALESCE(NULLIF(p.display_name, ''), TRIM(p.given_name || ' ' || p.surname)) AS name,
    p.given_name, p.surname, p.married_name, p.nickname, p.sex, p.is_living,
    p.birth_date, p.birth_year, p.birth_place,
    p.death_date, p.death_year, p.death_place,
    p.geni_id,
    (SELECT COUNT(*) FROM person_media pm WHERE pm.person_id = p.id) AS media_count,
    (SELECT COUNT(*) FROM person_evidence pe WHERE pe.person_id = p.id) AS evidence_count
FROM persons p;

CREATE VIEW IF NOT EXISTS v_parent_child AS
SELECT
    fc.child_id,
    f.partner1_id AS parent1_id,
    f.partner2_id AS parent2_id,
    fc.family_id,
    fc.relationship
FROM family_children fc
JOIN families f ON f.id = fc.family_id;

CREATE TABLE IF NOT EXISTS privacy_meta (
    id       INTEGER PRIMARY KEY CHECK (id = 1),
    revision INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO privacy_meta (id, revision) VALUES (1, 0);

CREATE TRIGGER IF NOT EXISTS trg_priv_rev_persons_ins AFTER INSERT ON persons
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_persons_upd AFTER UPDATE ON persons
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_persons_del AFTER DELETE ON persons
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_families_ins AFTER INSERT ON families
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_families_upd AFTER UPDATE ON families
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_families_del AFTER DELETE ON families
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_family_children_ins AFTER INSERT ON family_children
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_family_children_upd AFTER UPDATE ON family_children
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_family_children_del AFTER DELETE ON family_children
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_media_ins AFTER INSERT ON media
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_media_upd AFTER UPDATE ON media
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_media_del AFTER DELETE ON media
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_person_media_ins AFTER INSERT ON person_media
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_person_media_upd AFTER UPDATE ON person_media
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_person_media_del AFTER DELETE ON person_media
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_evidence_ins AFTER INSERT ON evidence
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_evidence_upd AFTER UPDATE ON evidence
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_evidence_del AFTER DELETE ON evidence
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_person_evidence_ins AFTER INSERT ON person_evidence
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_person_evidence_upd AFTER UPDATE ON person_evidence
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_person_evidence_del AFTER DELETE ON person_evidence
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_person_remarks_ins AFTER INSERT ON person_remarks
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_person_remarks_upd AFTER UPDATE ON person_remarks
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_person_remarks_del AFTER DELETE ON person_remarks
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_settings_ins AFTER INSERT ON settings
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_settings_upd AFTER UPDATE ON settings
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_settings_del AFTER DELETE ON settings
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_events_ins AFTER INSERT ON events
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_events_upd AFTER UPDATE ON events
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS trg_priv_rev_events_del AFTER DELETE ON events
BEGIN
    UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1;
END;
