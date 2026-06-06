import { defineConfig } from 'prisma/config'
import { PrismaNeon } from '@prisma/adapter-neon'
import { neonConfig, Pool } from '@neondatabase/serverless'
import ws from 'ws'

neonConfig.webSocketConstructor = ws

const connectionString = "postgresql://neondb_owner:npg_odt3aYuISvF8@ep-bitter-bonus-aqh4accj.c-8.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

export default defineConfig({
  earlyAccess: true,
  schema: './prisma/schema.prisma',
  migrate: {
    async adapter() {
      const pool = new Pool({ connectionString })
      return new PrismaNeon(pool)
    },
    url: connectionString
  }
})