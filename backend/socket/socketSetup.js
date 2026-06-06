// socket/socketSetup.js
const { Server }        = require('socket.io')
const { createClient }  = require('redis')
const { createAdapter } = require('@socket.io/redis-adapter')

let io = null

async function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin:      process.env.FRONTEND_URL || 'http://localhost:3000',
      methods:     ['GET', 'POST'],
      credentials: true
    }
  })

  // Redis adapter for scaling
  try {
    const pubClient = createClient({ url: process.env.REDIS_URL })
    const subClient = pubClient.duplicate()
    await Promise.all([pubClient.connect(), subClient.connect()])
    io.adapter(createAdapter(pubClient, subClient))
    console.log('✅ Socket.io Redis adapter connected')
  } catch (err) {
    console.warn('⚠ Socket Redis adapter failed, running single-instance:', err.message)
  }

  io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`)

    socket.on('join:voyage', (voyageId) => {
      socket.join(`voyage:${voyageId}`)
      console.log(`  ↳ Joined voyage:${voyageId}`)
    })

    socket.on('leave:voyage', (voyageId) => socket.leave(`voyage:${voyageId}`))
    socket.on('disconnect', () => console.log(`🔌 Disconnected: ${socket.id}`))
  })

  console.log('✅ Socket.io ready')
  return io
}

function emitLaycanAlert(voyageId, data) {
  if (io) io.to(`voyage:${voyageId}`).emit('laycan:alert', { voyageId, timestamp: new Date().toISOString(), ...data })
}

function emitETAUpdate(voyageId, data) {
  if (io) io.to(`voyage:${voyageId}`).emit('eta:update', { voyageId, timestamp: new Date().toISOString(), ...data })
}

function emitWeatherWarning(voyageId, data) {
  if (io) io.to(`voyage:${voyageId}`).emit('weather:warning', { voyageId, timestamp: new Date().toISOString(), ...data })
}

module.exports = { initSocket, emitLaycanAlert, emitETAUpdate, emitWeatherWarning }