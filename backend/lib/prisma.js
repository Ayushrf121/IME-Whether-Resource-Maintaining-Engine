// lib/prisma.js
// ─── Prisma 7 singleton with Neon adapter ───
// Import from generated/prisma (not @prisma/client directly)

const { PrismaClient }     = require('../generated/prisma')
const { PrismaNeon }       = require('@prisma/adapter-neon')
const { neonConfig, Pool } = require('@neondatabase/serverless')
const ws                   = require('ws')

// Required for Node.js environment
neonConfig.webSocketConstructor = ws

let prisma

if (!global._prisma) {
  const pool    = new Pool({ connectionString: process.env.DATABASE_URL })
  const adapter = new PrismaNeon(pool)
  global._prisma = new PrismaClient({ adapter })
}

prisma = global._prisma

module.exports = prisma