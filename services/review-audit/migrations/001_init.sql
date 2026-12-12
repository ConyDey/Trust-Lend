CREATE TABLE IF NOT EXISTS audit_events (
  seq integer PRIMARY KEY,
  event_id uuid NOT NULL UNIQUE,
  service text NOT NULL,
  action text NOT NULL,
  actor_id uuid,
  correlation_id text NOT NULL,
  occurred_at timestamptz NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  prev_hash text NOT NULL,
  hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);