import { AppError } from "@trustlend/common";
import type { User, UserRepo } from "../src/users";

export function createMemoryRepo(): UserRepo {
  const byId = new Map<string, User>();
  return {
    async findByEmail(email) {
      return [...byId.values()].find((u) => u.email === email) ?? null;
    },
    async findById(id) {
      return byId.get(id) ?? null;
    },
    async create(user) {
      if ([...byId.values()].some((u) => u.email === user.email)) {
        throw new AppError(409, "CONFLICT", "Email already registered");
      }
      byId.set(user.id, user);
    },
  };
}