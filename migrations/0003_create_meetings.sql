-- 모임: 제목 + 일자가 같으면 같은 모임
CREATE TABLE IF NOT EXISTS meetings (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  meeting_date TEXT NOT NULL,
  content      TEXT NOT NULL DEFAULT '',
  UNIQUE (title, meeting_date)
);

-- 출석: 주소록에서 삭제해도 기록이 남도록 이름, 전화번호를 함께 저장
CREATE TABLE IF NOT EXISTS attendees (
  meeting_id INTEGER NOT NULL,
  contact_id INTEGER NOT NULL,
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL,
  PRIMARY KEY (meeting_id, contact_id)
);

CREATE TABLE IF NOT EXISTS expenses (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  meeting_id INTEGER NOT NULL,
  used_date  TEXT NOT NULL,
  place      TEXT NOT NULL,
  amount     INTEGER NOT NULL,
  note       TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_expenses_meeting ON expenses (meeting_id);
