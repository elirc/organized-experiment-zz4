/**
 * What this file does:
 * Encapsulates all direct database reads for user identity and management relationships.
 * What calls it:
 * src/services/authService.ts and src/services/requestService.ts.
 * What it calls:
 * The shared Prisma client in src/lib/db.ts.
 * One thing a junior engineer would likely get wrong:
 * Looking up a user's manager from unrelated request tables instead of the canonical user relationship.
 */
import { prisma, type DbClient } from "@/lib/db";

export const userRepository = {
  findByEmail(email: string, db: DbClient = prisma) {
    return db.user.findUnique({
      where: { email },
      include: {
        manager: true,
      },
    });
  },

  findById(id: string, db: DbClient = prisma) {
    return db.user.findUnique({
      where: { id },
      include: {
        manager: true,
      },
    });
  },

  listAll(db: DbClient = prisma) {
    return db.user.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });
  },
};
