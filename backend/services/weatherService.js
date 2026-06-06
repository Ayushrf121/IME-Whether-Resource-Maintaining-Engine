// services/weatherService.js
const axios = require('axios')
const { getCache, setCache } = require('./cacheService')

const CACHE_TTL     = 60 * 60 * 6
const OPENMETEO_URL = 'https://marine-api.open-meteo.com/v1/marine'

async function fetchWeatherAtPoint(lat, lon, days = 7) {
  const cacheKey = `weather:${lat.toFixed(3)}:${lon.toFixed(3)}:${days}`
  const cached   = await getCache(cacheKey)
  if (cached) return { ...cached, fromCache: true }

  try {
    const response = await axios.get(OPENMETEO_URL, {
      params: {
        latitude:  lat, longitude: lon,
        hourly:    'wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,ocean_current_velocity,ocean_current_direction',
        timeformat:'unixtime',
        forecast_days: days
      },
      timeout: 10000
    })

    const hourly  = response.data.hourly
    const times   = hourly.time
    const readings = times.map((ts, i) => ({
      timestamp:        ts,
      waveHeight:       hourly.wave_height[i]              ?? 0.5,
      waveDirection:    hourly.wave_direction[i]           ?? 0,
      wavePeriod:       hourly.wave_period[i]              ?? 5,
      swellHeight:      hourly.swell_wave_height[i]        ?? 0.3,
      swellDirection:   hourly.swell_wave_direction[i]     ?? 0,
      currentSpeed:     hourly.ocean_current_velocity[i]   ?? 0,
      currentDirection: hourly.ocean_current_direction[i]  ?? 0
    }))

    const result = { lat, lon, fetchedAt: Date.now(), readings, fromCache: false }
    await setCache(cacheKey, result, CACHE_TTL)
    return result
  } catch (err) {
    console.warn(`⚠ Weather fetch failed (${lat},${lon}):`, err.message)
    return buildCalmWeather(lat, lon)
  }
}

async function fetchWeatherForRoute(waypoints) {
  const results = await Promise.allSettled(
    waypoints.map(wp => fetchWeatherAtPoint(wp.lat, wp.lon))
  )
  return results.map((r, i) =>
    r.status === 'fulfilled' ? r.value : buildCalmWeather(waypoints[i].lat, waypoints[i].lon)
  )
}

function getWeatherAtTime(weatherData, targetTimestamp) {
  if (!weatherData?.readings?.length) return buildCalmReading()
  return weatherData.readings.reduce((closest, r) =>
    Math.abs(r.timestamp - targetTimestamp) < Math.abs(closest.timestamp - targetTimestamp) ? r : closest
  )
}

function buildCalmWeather(lat, lon) {
  const readings = Array.from({ length: 168 }, (_, i) => ({
    ...buildCalmReading(), timestamp: Math.floor(Date.now() / 1000) + i * 3600
  }))
  return { lat, lon, fetchedAt: Date.now(), readings, fromCache: false, isDefault: true }
}

function buildCalmReading() {
  return { waveHeight: 0.5, waveDirection: 0, wavePeriod: 5, swellHeight: 0.3, swellDirection: 0, currentSpeed: 0.2, currentDirection: 0 }
}

module.exports = { fetchWeatherAtPoint, fetchWeatherForRoute, getWeatherAtTime }