// routes/weather.js
const express  = require('express')
const router   = express.Router()
const { asyncHandler } = require('../middleware/errorHandler')
const { fetchWeatherAtPoint, fetchWeatherForRoute } = require('../services/weatherService')

router.get('/', asyncHandler(async (req, res) => {
  const { lat, lon, days = 7 } = req.query
  if (!lat || !lon) return res.status(400).json({ success: false, error: 'lat and lon required' })
  const data = await fetchWeatherAtPoint(parseFloat(lat), parseFloat(lon), parseInt(days))
  res.json({ success: true, data })
}))

router.post('/route', asyncHandler(async (req, res) => {
  const { waypoints } = req.body
  if (!waypoints || waypoints.length < 2) return res.status(400).json({ success: false, error: 'At least 2 waypoints required' })
  const data = await fetchWeatherForRoute(waypoints)
  res.json({ success: true, data })
}))

module.exports = router