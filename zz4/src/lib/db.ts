/**
 * What this file does:
 * Creates the shared Prisma client used by repositories and services, including the PostgreSQL adapter Prisma 7 requires.
 * What calls it:
 * Repository files in src/repositories/* import prisma or transaction-aware helpers from here.
 * What it calls:
 * @prisma/client's PrismaClient constructor plus the official pg adapter.
 * One thing a junior engineer would likely get wrong:
 * Creating a new PrismaClient per request, which exhausts database connections in development and production.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { Pool } from "pg";

import { getRequiredEnv } from "@/lib/utils/env";

declare global {
  var __internalRequestPlatformPrisma__: PrismaClient | undefined;
}

export const prisma =
  global.__internalRequestPlatformPrisma__ ??
  new PrismaClient({
    adapter: new PrismaPg(
      new Pool({
        connectionString: getRequiredEnv("DATABASE_URL"),
      }),
    ),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

// ⚠️ SENIOR NOTE: The shared adapter-backed client lives at module scope so we reuse one connection pool.
// Recreating Pool/PrismaClient per import path leads to connection storms under load.

if (process.env.NODE_ENV !== "production") {
  global.__internalRequestPlatformPrisma__ = prisma;
}

export type DbClient = PrismaClient | Prisma.TransactionClient;
