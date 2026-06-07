// engines/speedOptimiser.js
const { predictSOG }     = require('../ml/speedModel')
const { predictLegFuel } = require('../ml/fuelModel')

async function optimiseSpeed(legs, laycan, departureTime, vesselProfile, bunkerPrice) {
  const minSpeed = vesselProfile?.ecoSpeed || 10
  const maxSpeed = vesselProfile?.maxSpeed || 15
  const scenarios = []

  for (let speed = minSpeed; speed <= maxSpeed; speed += 0.5) {
    const result = await simulateAtSpeed(legs, speed, departureTime, bunkerPrice)
    scenarios.push({ speed: Math.round(speed * 10) / 10, ...result })
  }

  const laycanClose     = laycan ? new Date(laycan.windowClose).getTime() : null
  const compliant       = laycanClose ? scenarios.filter(s => s.etaTimestamp * 1000 <= laycanClose) : scenarios
  
  // Track if laycan is actually possible at ANY speed scenario
  const isLaycanMeetable = compliant.length > 0

  const optimal = isLaycanMeetable
    ? compliant.reduce((b, s) => s.totalCost < b.totalCost ? s : b)
    : scenarios.reduce((b, s) => s.totalCost < b.totalCost ? s : b) // Fallback to cheapest if impossible

  const eco     = scenarios[0]
  const normal  = scenarios[Math.floor(scenarios.length * 0.5)]
  const maximum = scenarios[scenarios.length - 1]

  return {
    optimal,
    scenarios: { eco, normal, maximum, optimal },
    allScenarios: scenarios,
    laycanCompliantCount: compliant.length,
    recommendation: buildText(optimal, eco, maximum, isLaycanMeetable)
  }
}

async function simulateAtSpeed(legs, speed, departureTime, bunkerPrice) {
  let currentTime = new Date(departureTime).getTime() / 1000
  let totalFuel   = 0
  const initialTime = currentTime

  for (const leg of legs) {
    const sog       = await predictSOG({ commandedSTW: speed, waveHeight: leg.waveHeight || 0.5, heading: leg.bearing || 0, waveDirection: leg.waveDirection || 0, currentSpeed: leg.currentSpeed || 0, currentDirection: leg.currentDirection || 0 })
    const legHours  = leg.distance / sog
    totalFuel      += predictLegFuel(speed, legHours)
    currentTime    += legHours * 3600
  }

  const totalHoursElapsed = (currentTime - initialTime) / 3600;

  return {
    etaTimestamp: currentTime,
    eta:          new Date(currentTime * 1000).toISOString(),
    totalFuel:    Math.round(totalFuel * 10) / 10,
    totalCost:    Math.round(totalFuel * (bunkerPrice || 600)),
    totalHours:   Math.round(totalHoursElapsed * 10) / 10,
    // Fix: Divide actual hours elapsed on the voyage by 24 to get total transit days
    totalDays:    Math.round((totalHoursElapsed / 24) * 10) / 10
  }
}

function buildText(optimal, eco, maximum, isLaycanMeetable) {
  if (!isLaycanMeetable) {
    return `⚠️ Laycan window cannot be met even at maximum speed (${maximum.speed} kn). Steaming at optimal economic speed is advised to control fuel overhead.`
  }

  const saving = maximum.totalCost - optimal.totalCost
  if (optimal.speed === eco.speed) return `Eco speed (${eco.speed} kn) is optimal — meets laycan and minimizes fuel.`
  if (saving > 0) return `Speed ${optimal.speed} kn saves $${saving.toLocaleString()} vs full speed while matching laycan commitments.`
  
  return `Speed ${optimal.speed} kn recommended to meet laycan window parameters.`
}

module.exports = { optimiseSpeed, simulateAtSpeed }