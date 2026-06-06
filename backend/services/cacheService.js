// services/cacheService.js
const Redis = require('ioredis')

let client = null

function getClient() {
  if (!client) {
    client = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      retryStrategy: (times) => times > 3 ? null : times * 300
    })
    client.on('connect', () => console.log('✅ Redis connected'))
    client.on('error',   (e) => console.warn('⚠ Redis:', e.message))
  }
  return client
}

async function getCache(key) {
  try {
    const data = await getClient().get(key)
    return data ? JSON.parse(data) : null
  } catch { return null }
}

async function setCache(key, value, ttl = 21600) {
  try {
    await getClient().set(key, JSON.stringify(value), 'EX', ttl)
    return true
  } catch { return false }
}

async function deleteCache(key) {
  try { await getClient().del(key); return true }
  catch { return false }
}

module.exports = { getCache, setCache, deleteCache }