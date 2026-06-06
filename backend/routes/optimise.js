// routes/optimise.js
const express  = require('express')
const router   = express.Router()
const prisma   = require('../lib/prisma')
const { asyncHandler }   = require('../middleware/errorHandler')
const { optimiseSpeed }  = require('../engines/speedOptimiser')
const { fetchWeatherForRoute } = require('../services/weatherService')
const { computeETA }     = require('../engines/etaEngine')

router.post('/', asyncHandler(async (req, res) => {
  const { voyageId, bunkerPrice } = req.body
  if (!voyageId) return res.status(400).json({ success: false, error: 'voyageId required' })

  const voyage = await prisma.voyage.findUnique({
    where:   { id: voyageId },
    include: { waypoints: { orderBy: { sequence: 'asc' } }, laycan: true, vessel: true }
  })
  if (!voyage) return res.status(404).json({ success: false, error: 'Voyage not found' })

  const price       = bunkerPrice || voyage.bunkerPrice || 600
  const weatherData = await fetchWeatherForRoute(voyage.waypoints)
  const baseETA     = await computeETA({ waypoints: voyage.waypoints, departureTime: voyage.departureTime, commandedSpeed: voyage.commandedSpeed, bunkerPrice: price, vesselProfile: voyage.vessel }, weatherData)
  const result      = await optimiseSpeed(baseETA.legs, voyage.laycan, voyage.departureTime, voyage.vessel || { ecoSpeed: 10, maxSpeed: 15 }, price)

  const { eco, normal, maximum, optimal } = result.scenarios

  res.json({
    success: true,
    data: {
      voyageId,
      commandedSpeed: voyage.commandedSpeed,
      bunkerPrice:    price,
      optimal: { speed: optimal.speed, eta: optimal.eta, totalFuel: optimal.totalFuel, totalCost: optimal.totalCost, meetsLaycan: result.laycanCompliantCount > 0, recommendation: result.recommendation },
      scenarios: {
        eco:     { label: 'Eco Speed',     speed: eco.speed,     eta: eco.eta,     totalFuel: eco.totalFuel,     totalCost: eco.totalCost,     totalDays: eco.totalDays },
        normal:  { label: 'Normal Speed',  speed: normal.speed,  eta: normal.eta,  totalFuel: normal.totalFuel,  totalCost: normal.totalCost,  totalDays: normal.totalDays },
        maximum: { label: 'Maximum Speed', speed: maximum.speed, eta: maximum.eta, totalFuel: maximum.totalFuel, totalCost: maximum.totalCost, totalDays: maximum.totalDays }
      },
      allScenarios: result.allScenarios,
      summary: result.recommendation
    }
  })
}))

module.exports = router