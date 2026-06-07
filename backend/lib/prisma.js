// ─── Prisma 7 singleton with Neon adapter ───
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../.env') })

const { PrismaClient } = require('./generated/prisma')
const { PrismaNeon }   = require('@prisma/adapter-neon')
const { neonConfig }   = require('@neondatabase/serverless')
const ws               = require('ws')

neonConfig.webSocketConstructor = ws

let prisma

if (!global._prisma) {
  const connectionString = process.env.DATABASE_URL
  
  if (!connectionString) {
    throw new Error('❌ CRITICAL: DATABASE_URL is missing inside lib/prisma.js!')
  }

  // Prisma 7 Modern Contract: Pass the configuration object directly into PrismaNeon
  const adapter = new PrismaNeon({ connectionString })
  
  // Keep the Client constructor clean without conflicting datasource parameters
  global._prisma = new PrismaClient({ adapter })
}

prisma = global._prisma

module.exports = prisma