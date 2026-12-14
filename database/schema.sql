-- RepBook tables (MySQL 5.7+ / MariaDB 10.3+)
CREATE TABLE IF NOT EXISTS users (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email      VARCHAR(190) NOT NULL,
  pass_hash  VARCHAR(255) NOT NULL,
  rev        BIGINT UNSIGNED NOT NULL DEFAULT 0,
  created_at INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  expires_at INT UNSIGNED NOT NULL,
  PRIMARY KEY (token_hash),
  KEY k_user (user_id),
  CONSTRAINT fk_sess_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS login_attempts (
  id    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ip    VARCHAR(45) NOT NULL,
  email VARCHAR(190) NOT NULL,
  at    INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY k_ip (ip, at),
  KEY k_email (email, at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per logged set. weight is always stored in kg.
CREATE TABLE IF NOT EXISTS sets (
  user_id     INT UNSIGNED NOT NULL,
  id          VARCHAR(80) NOT NULL,
  exercise_id VARCHAR(80) NOT NULL,
  reps        SMALLINT UNSIGNED NULL,
  weight      DECIMAL(8,3) NULL,
  seconds     INT UNSIGNED NULL,
  label       VARCHAR(20) NOT NULL DEFAULT '',
  note        VARCHAR(500) NOT NULL DEFAULT '',
  done_at     BIGINT UNSIGNED NOT NULL,
  day         DATE NOT NULL,
  grp         VARCHAR(80) NOT NULL DEFAULT '',
  updated_at  BIGINT UNSIGNED NOT NULL,
  rev         BIGINT UNSIGNED NOT NULL,
  deleted     TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  KEY k_rev (user_id, rev),
  KEY k_day (user_id, day),
  CONSTRAINT fk_sets_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS lists (
  user_id    INT UNSIGNED NOT NULL,
  id         VARCHAR(80) NOT NULL,
  name       VARCHAR(60) NOT NULL,
  color      VARCHAR(10) NOT NULL DEFAULT '',
  exercises  TEXT NOT NULL,
  pos        INT NOT NULL DEFAULT 0,
  updated_at BIGINT UNSIGNED NOT NULL,
  rev        BIGINT UNSIGNED NOT NULL,
  deleted    TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  KEY k_rev (user_id, rev),
  CONSTRAINT fk_lists_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS custom_exercises (
  user_id    INT UNSIGNED NOT NULL,
  id         VARCHAR(80) NOT NULL,
  name       VARCHAR(80) NOT NULL,
  muscle     VARCHAR(30) NOT NULL DEFAULT '',
  equipment  VARCHAR(30) NOT NULL DEFAULT '',
  updated_at BIGINT UNSIGNED NOT NULL,
  rev        BIGINT UNSIGNED NOT NULL,
  deleted    TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  KEY k_rev (user_id, rev),
  CONSTRAINT fk_cex_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Per-exercise preferences (id = exercise id) and app settings (id = '_settings'), stored as JSON.
CREATE TABLE IF NOT EXISTS prefs (
  user_id    INT UNSIGNED NOT NULL,
  id         VARCHAR(80) NOT NULL,
  data       TEXT NOT NULL,
  updated_at BIGINT UNSIGNED NOT NULL,
  rev        BIGINT UNSIGNED NOT NULL,
  deleted    TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  KEY k_rev (user_id, rev),
  CONSTRAINT fk_prefs_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
