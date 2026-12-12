import { AppError } from "@trustlend/common";
import pg from "pg";
import type { Role } from "@trustlend/common";
import type { User, UserRepo } from "./users";

interface Row {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  role: Role;
  created_at: Date;
}

const toUser = (r: Row): User => ({
  id: r.id,
  fullName: r.full_name,
  email: r.email,
  passwordHash: r.password_hash,
  role: r.role,
  createdAt: r.created_at,
});

export function createPgPool(connectionString: string): pg.Pool {
  // Long timeout: free Neon databases take a few seconds to wake up.
  return new pg.Pool({ connectionString, connectionTimeoutMillis: 15000, max: 5 });
}

export function createPgUserRepo(pool: pg.Pool): UserRepo {
  return {
    async findByEmail(email) {
      const r = await pool.query<Row>("SELECT * FROM users WHERE email = $1", [email]);
      return r.rows[0] ? toUser(r.rows[0]) : null;
    },
    async findById(id) {
      const r = await pool.query<Row>("SELECT * FROM users WHERE id = $1", [id]);
      return r.rows[0] ? toUser(r.rows[0]) : null;
    },
    async create(u) {
      try {
        await pool.query(
          "INSERT INTO users (id, full_name, email, password_hash, role) VALUES ($1, $2, $3, $4, $5)",
          [u.id, u.fullName, u.email, u.passwordHash, u.role],
        );
      } catch (e) {
        if ((e as { code?: string }).code === "23505") {
          throw new AppError(409, "CONFLICT", "Email already registered");
        }
        throw e;
      }
    },
  };
}