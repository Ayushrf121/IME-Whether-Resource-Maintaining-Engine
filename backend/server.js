// server.js
require('dotenv').config()

const express = require('express')
const http    = require('http')
const cors    = require('cors')
const helmet  = require('helmet')
const morgan  = require('morgan')

const weatherRoutes  = require('./routes/weather')
const voyageRoutes   = require('./routes/voyage')
const etaRoutes      = require('./routes/eta')
const optimiseRoutes = require('./routes/optimise')
const { initSocket } = require('./socket/socketSetup')
const { errorHandler } = require('./middleware/errorHandler')

const app    = express()
const server = http.createServer(app)
const PORT   = process.env.PORT || 5000

// ── Middleware ────────────────────────────────────────
app.use(helmet())
app.use(cors({
  origin:      process.env.FRONTEND_URL || 'http://localhost:3000',
  methods:     ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(morgan('dev'))

// ── Health check ──────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status:    'ok',
    timestamp: new Date().toISOString(),
    service:   'maritime-routing-api'
  })
})

// ── Routes ────────────────────────────────────────────
app.use('/api/weather',  weatherRoutes)
app.use('/api/voyage',   voyageRoutes)
app.use('/api/eta',      etaRoutes)
app.use('/api/optimise', optimiseRoutes)

// ── Socket.io ─────────────────────────────────────────
initSocket(server)

// ── Error handler (must be last) ─────────────────────
app.use(errorHandler)

// ── Start ─────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`✅ Maritime API running on http://localhost:${PORT}`)
})

module.exports = { app, server }