// routes/eta.js
const express  = require('express')
const router   = express.Router()
const prisma   = require('../lib/prisma')
const { asyncHandler } = require('../middleware/errorHandler')
const { computeETA }   = require('../engines/etaEngine')
const { fetchWeatherForRoute } = require('../services/weatherService')
const { checkLaycanRisk, checkWeatherAlerts, recommendRecoverySpeed } = require('../engines/alertEngine')
const { getCache, setCache } = require('../services/cacheService')

router.get('/:voyageId', asyncHandler(async (req, res) => {
  const { voyageId } = req.params
  const { refresh }  = req.query
  const cacheKey     = `voyage:${voyageId}:eta`

  if (refresh !== 'true') {
    const cached = await getCache(cacheKey)
    if (cached) return res.json({ success: true, data: cached, fromCache: true })
  }

  const voyage = await prisma.voyage.findUnique({
    where:   { id: voyageId },
    include: { waypoints: { orderBy: { sequence: 'asc' } }, laycan: true, vessel: true }
  })

  if (!voyage)                        return res.status(404).json({ success: false, error: 'Voyage not found' })
  if (voyage.waypoints.length < 2)    return res.status(400).json({ success: false, error: 'Need at least 2 waypoints' })

  const weatherData = await fetchWeatherForRoute(voyage.waypoints)
  const etaResult   = await computeETA({
    waypoints:      voyage.waypoints,
    departureTime:  voyage.departureTime,
    commandedSpeed: voyage.commandedSpeed,
    bunkerPrice:    voyage.bunkerPrice,
    vesselProfile:  voyage.vessel
  }, weatherData)

  let laycanAlert = null, recommendedSpeed = null
  if (voyage.laycan) {
    const delayed = etaResult.legs.filter(l => l.legDelay > 0.5)
    if (delayed.length) recommendedSpeed = recommendRecoverySpeed(delayed[0], etaResult.legs.slice(delayed[0].legNumber), etaResult.totalDelay, voyage.vessel?.maxSpeed || 15)
    laycanAlert = checkLaycanRisk(voyageId, etaResult, voyage.laycan, recommendedSpeed)
  }

  const weatherAlerts = checkWeatherAlerts(voyageId, etaResult.legs)
  const totalFuel     = etaResult.legs.reduce((s, l) => s + l.fuelBurn, 0)
  const totalCost     = etaResult.legs.reduce((s, l) => s + l.fuelCost, 0)

  await prisma.computation.create({
    data: {
      voyageId, scenario: 'normal',
      totalETA:         new Date(etaResult.totalETA),
      totalDelay:       etaResult.totalDelay,
      totalFuelBurn:    totalFuel,
      totalFuelCost:    totalCost,
      totalVoyageCost:  totalCost,
      laycanMeetable:   !laycanAlert || laycanAlert.riskPct < 60,
      laycanRiskPct:    laycanAlert?.riskPct || 0,
      recommendedSpeed: recommendedSpeed || voyage.commandedSpeed,
      weatherDataAge:   0,
      raw:              etaResult
    }
  })

  await prisma.voyage.update({ where: { id: voyageId }, data: { estimatedETA: new Date(etaResult.totalETA) } })

  const response = {
    voyageId,
    voyage:   { name: voyage.name, departurePort: voyage.departurePort, arrivalPort: voyage.arrivalPort, departureTime: voyage.departureTime, commandedSpeed: voyage.commandedSpeed, bunkerPrice: voyage.bunkerPrice },
    eta:      { estimated: etaResult.totalETA, totalDelay: etaResult.totalDelay, totalDistance: etaResult.totalDistance },
    fuel:     { totalBurn: Math.round(totalFuel * 10) / 10, totalCost: Math.round(totalCost), currency: 'USD' },
    laycan:   voyage.laycan ? { windowOpen: voyage.laycan.windowOpen, windowClose: voyage.laycan.windowClose, alert: laycanAlert } : null,
    legs:     etaResult.legs,
    weatherAlerts, recommendedSpeed,
    computedAt: new Date().toISOString()
  }

  await setCache(cacheKey, response, 60 * 30)
  res.json({ success: true, data: response })
}))

module.exports = router