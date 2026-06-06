// engines/etaEngine.js
const { getDistance, getRhumbLineBearing } = require('geolib')
const { getWeatherAtTime } = require('../services/weatherService')
const { predictSOG }       = require('../ml/speedModel')
const { predictLegFuel }   = require('../ml/fuelModel')

const NM = 1852

async function computeETA(voyageData, weatherData) {
  const { waypoints, departureTime, commandedSpeed, bunkerPrice = 600, vesselProfile } = voyageData
  const legs        = []
  let currentTime   = new Date(departureTime).getTime() / 1000
  let totalDelay    = 0
  let totalDist     = 0

  for (let i = 0; i < waypoints.length - 1; i++) {
    const from    = waypoints[i]
    const to      = waypoints[i + 1]
    const distNM  = getDistance({ latitude: from.lat, longitude: from.lon }, { latitude: to.lat, longitude: to.lon }) / NM
    const bearing = getRhumbLineBearing({ latitude: from.lat, longitude: from.lon }, { latitude: to.lat, longitude: to.lon })
    totalDist    += distNM

    const midLat  = (from.lat + to.lat) / 2
    const midLon  = (from.lon + to.lon) / 2
    const wpWeather   = findClosestWeather(weatherData, midLat, midLon)
    const legWeather  = wpWeather ? getWeatherAtTime(wpWeather, currentTime) : {}

    const sog = await predictSOG({
      commandedSTW:    commandedSpeed,
      waveHeight:      legWeather.waveHeight    || 0.5,
      swellHeight:     legWeather.swellHeight   || 0,
      heading:         bearing,
      waveDirection:   legWeather.waveDirection || 0,
      currentSpeed:    legWeather.currentSpeed  || 0,
      currentDirection:legWeather.currentDirection || 0
    })

    const legHours  = distNM / sog
    const calmHours = distNM / commandedSpeed
    const legDelay  = Math.max(0, legHours - calmHours)
    totalDelay     += legDelay

    const fuelBurn = predictLegFuel(commandedSpeed, legHours)

    legs.push({
      legNumber:    i,
      fromLat: from.lat, fromLon: from.lon,
      toLat:   to.lat,   toLon:   to.lon,
      distance:     distNM,
      commandedSTW: commandedSpeed,
      predictedSOG: Math.round(sog * 100) / 100,
      speedLossPct: Math.max(0, ((commandedSpeed - sog) / commandedSpeed) * 100),
      waveHeight:   legWeather.waveHeight   || 0.5,
      windSpeed:    legWeather.currentSpeed || 0,
      windDir:      legWeather.currentDirection || 0,
      waveDirection:legWeather.waveDirection || 0,
      currentSpeed: legWeather.currentSpeed || 0,
      currentDirection: legWeather.currentDirection || 0,
      legDuration:  legHours,
      legDelay,
      fuelBurn:     Math.round(fuelBurn * 100) / 100,
      fuelCost:     Math.round(fuelBurn * bunkerPrice * 100) / 100,
      departureTime: new Date(currentTime * 1000).toISOString()
    })

    currentTime += legHours * 3600
  }

  return {
    legs,
    totalETA:      new Date(currentTime * 1000).toISOString(),
    totalDelay,
    totalDistance: totalDist,
    etaTimestamp:  currentTime
  }
}

function findClosestWeather(weatherDataArray, lat, lon) {
  if (!weatherDataArray?.length) return null
  return weatherDataArray.reduce((closest, wd) => {
    const d = Math.sqrt(Math.pow(wd.lat - lat, 2) + Math.pow(wd.lon - lon, 2))
    const dClosest = Math.sqrt(Math.pow(closest.lat - lat, 2) + Math.pow(closest.lon - lon, 2))
    return d < dClosest ? wd : closest
  })
}

module.exports = { computeETA }