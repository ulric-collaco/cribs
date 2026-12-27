CREATE TABLE IF NOT EXISTS votes (
  stop TEXT NOT NULL,
  voter TEXT NOT NULL,
  choice INTEGER NOT NULL CHECK (choice IN (0, 1, 2)),
  PRIMARY KEY (stop, voter)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS totals (
  stop TEXT PRIMARY KEY,
  likes INTEGER NOT NULL CHECK (likes >= 0),
  loves INTEGER NOT NULL CHECK (loves >= 0),
  vote_day TEXT NOT NULL,
  changes_today INTEGER NOT NULL CHECK (changes_today <= 500)
) WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS tally_new_vote AFTER INSERT ON votes
WHEN NEW.choice <> 0
BEGIN
  INSERT INTO totals VALUES (NEW.stop, NEW.choice = 1, NEW.choice = 2, date('now'), 1)
  ON CONFLICT(stop) DO UPDATE SET
    likes = likes + excluded.likes,
    loves = loves + excluded.loves,
    changes_today = CASE WHEN vote_day = excluded.vote_day THEN changes_today + 1 ELSE 1 END,
    vote_day = excluded.vote_day;
END;

CREATE TRIGGER IF NOT EXISTS tally_changed_vote AFTER UPDATE OF choice ON votes
WHEN OLD.choice <> NEW.choice
BEGIN
  UPDATE totals SET
    likes = likes + (NEW.choice = 1) - (OLD.choice = 1),
    loves = loves + (NEW.choice = 2) - (OLD.choice = 2),
    changes_today = CASE WHEN vote_day = date('now') THEN changes_today + 1 ELSE 1 END,
    vote_day = date('now')
  WHERE stop = NEW.stop;
END;
