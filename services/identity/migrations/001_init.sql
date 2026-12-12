CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'applicant' CHECK (role IN ('applicant', 'officer', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);