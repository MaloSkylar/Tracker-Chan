import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Ordered schema migrations. Never edit a shipped migration: append a new one.
 * Every row carries `updated_at` and a nullable `deleted_at` so cloud sync can merge later.
 */
const migrations: string[] = [
  `
  CREATE TABLE medications (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    dose_amount REAL,
    dose_unit TEXT,
    form TEXT NOT NULL DEFAULT 'pill',
    color TEXT,
    notes TEXT,
    food_rule TEXT,                -- 'with_food' | 'empty_stomach' | null
    critical INTEGER NOT NULL DEFAULT 0,
    track_count INTEGER NOT NULL DEFAULT 0,
    count_remaining REAL,
    refill_threshold REAL,
    start_date TEXT,
    end_date TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE med_schedules (
    id TEXT PRIMARY KEY NOT NULL,
    medication_id TEXT NOT NULL REFERENCES medications(id),
    kind TEXT NOT NULL,            -- fixed_times | interval_hours | weekdays | every_n_days | cycle | taper | prn
    config TEXT NOT NULL,          -- JSON, shape depends on kind (see src/db/types.ts)
    escalation_minutes INTEGER NOT NULL DEFAULT 15,
    escalation_max INTEGER NOT NULL DEFAULT 3,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE dose_logs (
    id TEXT PRIMARY KEY NOT NULL,
    medication_id TEXT NOT NULL REFERENCES medications(id),
    scheduled_for TEXT,            -- null for PRN doses
    status TEXT NOT NULL,          -- taken | taken_late | skipped | missed | snoozed
    taken_at TEXT,
    amount REAL,
    skip_reason TEXT,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE INDEX dose_logs_by_time ON dose_logs(scheduled_for);
  CREATE TABLE mood_logs (
    id TEXT PRIMARY KEY NOT NULL,
    logged_at TEXT NOT NULL,
    score INTEGER NOT NULL,        -- 1..5
    tags TEXT,                     -- JSON array
    note TEXT,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE water_logs (
    id TEXT PRIMARY KEY NOT NULL,
    logged_at TEXT NOT NULL,
    amount_ml REAL NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE exercises (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL,            -- strength | cardio | timed
    muscle_group TEXT,
    equipment TEXT,
    builtin INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE routines (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    starter_key TEXT,              -- set when copied from a starter routine
    days TEXT,                     -- JSON array of weekdays 0..6
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE routine_items (
    id TEXT PRIMARY KEY NOT NULL,
    routine_id TEXT NOT NULL REFERENCES routines(id),
    exercise_id TEXT NOT NULL REFERENCES exercises(id),
    position INTEGER NOT NULL,
    target TEXT,                   -- JSON: sets, reps, weight, duration, distance
    superset_group INTEGER,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE workout_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    routine_id TEXT,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    status TEXT NOT NULL,          -- active | done | skipped
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE workout_sets (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES workout_sessions(id),
    exercise_id TEXT NOT NULL REFERENCES exercises(id),
    position INTEGER NOT NULL,
    reps INTEGER,
    weight REAL,
    weight_unit TEXT,
    rpe REAL,
    duration_s INTEGER,
    distance REAL,
    distance_unit TEXT,
    is_warmup INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE body_metrics (
    id TEXT PRIMARY KEY NOT NULL,
    metric TEXT NOT NULL,          -- weight | waist | chest | hips | arm | thigh | custom:<name>
    value REAL NOT NULL,
    unit TEXT NOT NULL,
    measured_at TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'manual', -- manual | apple_health | health_connect
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE shown_lines (
    line_id TEXT NOT NULL,
    shown_at TEXT NOT NULL
  );
  `,
  // 2: workout sessions remember their name and plan
  `
  ALTER TABLE workout_sessions ADD COLUMN name TEXT;
  ALTER TABLE workout_sessions ADD COLUMN plan TEXT;
  ALTER TABLE workout_sets ADD COLUMN is_pb INTEGER NOT NULL DEFAULT 0;
  `,
];

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < migrations.length) {
    const next = version + 1;
    // The version bump commits together with the migration, so a crash in between can't make
    // the next launch run it again (ALTER TABLE ADD COLUMN twice would fail on every start).
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[version]);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}
