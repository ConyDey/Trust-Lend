import type { Role } from "@trustlend/common";

export interface User {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
}

export interface UserRepo {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  /** Throws AppError(409, "CONFLICT") if the email already exists. */
  create(user: User): Promise<void>;
}