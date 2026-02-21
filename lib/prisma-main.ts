import { PrismaClient as MainPrismaClient } from "../node_modules/.prisma/client-main";
import path from "path";

// Load environment variables for scripts
if (process.env.NODE_ENV !== "production") {
  try {
    require("dotenv").config();
  } catch (error) {
    // dotenv is not required in production
  }
}

const globalForPrisma = globalThis as unknown as {
  mainPrisma: MainPrismaClient | undefined;
};

// Get database URL from environment
const databaseUrl = process.env.MAIN_DATABASE_URL?.replace(/^['"]|['"]$/g, ""); // Remove surrounding quotes

if (!databaseUrl) {
  throw new Error("MAIN_DATABASE_URL environment variable is not set");
}

// Create standard Prisma client. Avoid passing unknown constructor options
// (some Prisma client builds don't accept the `datasources` override).
export const mainPrisma =
  globalForPrisma.mainPrisma ??
  new MainPrismaClient({
    // Let Prisma read the connection URL from the environment variable
    // (MAIN_DATABASE_URL should be set in your environment).
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.mainPrisma = mainPrisma;
}

export default mainPrisma;
