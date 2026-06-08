// routes/voyage.js
const express  = require('express')
const router   = express.Router()
const prisma   = require('../lib/prisma')
const { asyncHandler } = require('../middleware/errorHandler')

// POST /api/voyage
router.post('/', asyncHandler(async (req, res) => {
  const { vesselId, name, departurePort, arrivalPort, departureLat, departureLon, arrivalLat, arrivalLon, departureTime, commandedSpeed, bunkerPrice, waypoints, laycan } = req.body

  if (!departurePort || !arrivalPort || !departureTime || !commandedSpeed) {
    return res.status(400).json({ success: false, error: 'departurePort, arrivalPort, departureTime, commandedSpeed are required' })
  }

  const baseWaypoints = waypoints ? [
    { sequence: 0, lat: parseFloat(departureLat), lon: parseFloat(departureLon), name: departurePort },
    ...waypoints.map((wp, i) => ({ sequence: i + 1, lat: parseFloat(wp.lat), lon: parseFloat(wp.lon), name: wp.name || null })),
    { sequence: waypoints.length + 1, lat: parseFloat(arrivalLat), lon: parseFloat(arrivalLon), name: arrivalPort }
  ] : [
    { sequence: 0, lat: parseFloat(departureLat), lon: parseFloat(departureLon), name: departurePort },
    { sequence: 1, lat: parseFloat(arrivalLat),   lon: parseFloat(arrivalLon),   name: arrivalPort }
  ]

  const voyage = await prisma.voyage.create({
    data: {
      vesselId:       vesselId || null,
      name:           name || `${departurePort} → ${arrivalPort}`,
      departurePort,  arrivalPort,
      departureLat:   parseFloat(departureLat),
      departureLon:   parseFloat(departureLon),
      arrivalLat:     parseFloat(arrivalLat),
      arrivalLon:     parseFloat(arrivalLon),
      departureTime:  new Date(departureTime),
      commandedSpeed: parseFloat(commandedSpeed),
      bunkerPrice:    parseFloat(bunkerPrice) || 600,
      status:         'PLANNED',
      waypoints: { create: baseWaypoints },
      laycan: laycan ? {
        create: { windowOpen: new Date(laycan.windowOpen), windowClose: new Date(laycan.windowClose), port: laycan.port || arrivalPort }
      } : undefined
    },
    include: { waypoints: { orderBy: { sequence: 'asc' } }, laycan: true, vessel: true }
  })

  res.status(201).json({ success: true, data: voyage })
}))

// GET /api/voyage
router.get('/', asyncHandler(async (req, res) => {
  const { status, vesselId } = req.query
  const voyages = await prisma.voyage.findMany({
    where: { ...(status && { status }), ...(vesselId && { vesselId }) },
    include: { vessel: { select: { name: true, imoNumber: true } }, laycan: true, _count: { select: { alerts: true } } },
    orderBy: { createdAt: 'desc' }
  })
  res.json({ success: true, data: voyages })
}))

// GET /api/voyage/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const voyage = await prisma.voyage.findUnique({
    where: { id: req.params.id },
    include: { vessel: true, waypoints: { orderBy: { sequence: 'asc' } }, laycan: true, legs: { orderBy: { legNumber: 'asc' } }, alerts: { orderBy: { createdAt: 'desc' }, take: 10 }, computations: { orderBy: { computedAt: 'desc' }, take: 5 } }
  })
  if (!voyage) return res.status(404).json({ success: false, error: 'Voyage not found' })
  res.json({ success: true, data: voyage })
}))

// PUT /api/voyage/:id
router.put('/:id', asyncHandler(async (req, res) => {
  const { commandedSpeed, bunkerPrice, status } = req.body
  const voyage = await prisma.voyage.update({
    where: { id: req.params.id },
    data: {
      ...(commandedSpeed && { commandedSpeed: parseFloat(commandedSpeed) }),
      ...(bunkerPrice    && { bunkerPrice:    parseFloat(bunkerPrice) }),
      ...(status         && { status })
    }
  })
  res.json({ success: true, data: voyage })
}))

// DELETE /api/voyage/:id (NEW ENDPOINT)
router.delete('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params

  // Verify the voyage exists before attempting cascading drops
  const exists = await prisma.voyage.findUnique({ where: { id } })
  if (!exists) {
    return res.status(404).json({ success: false, error: 'Voyage not found' })
  }

  // Sequentially flush foreign relational tracking arrays cleanly
  await prisma.$transaction([
    prisma.waypoint.deleteMany({ where: { voyageId: id } }),
    prisma.laycan.deleteMany({ where: { voyageId: id } }),
    prisma.voyage.delete({ where: { id } })
  ])

  res.json({ success: true, message: 'Voyage tracking record and constraints deleted successfully.' })
}))

module.exports = router