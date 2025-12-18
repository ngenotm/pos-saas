import { PrismaClient as MainPrismaClient } from '../node_modules/.prisma/client-main'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

// Load environment variables for scripts
if (process.env.NODE_ENV !== 'production') {
  try {
    require('dotenv').config()
  } catch (error) {
    // dotenv is not required in production
  }
}

const globalForPrisma = globalThis as unknown as {
  mainPrisma: MainPrismaClient | undefined
  pool: Pool | undefined
}

// Get database URL from environment
const databaseUrl = process.env.MAIN_DATABASE_URL?.replace(/^["']|["']$/g, '') // Remove surrounding quotes

if (!databaseUrl) {
  throw new Error('MAIN_DATABASE_URL environment variable is not set')
}

// Parse connection string to extract components
function parseConnectionString(connectionString: string) {
  const url = new URL(connectionString)
  return {
    user: url.username,
    password: decodeURIComponent(url.password),
    host: url.hostname,
    port: parseInt(url.port),
    database: url.pathname.substring(1),
  }
}

// Create connection pool with parsed credentials
const connectionConfig = parseConnectionString(databaseUrl)
const pool = globalForPrisma.pool ?? new Pool(connectionConfig)

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.pool = pool
}

// Create adapter
const adapter = new PrismaPg(pool)

export const mainPrisma = globalForPrisma.mainPrisma ?? new MainPrismaClient({
  adapter,
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
})

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.mainPrisma = mainPrisma
}

export default mainPrisma
