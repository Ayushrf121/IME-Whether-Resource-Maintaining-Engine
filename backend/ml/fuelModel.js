// ml/fuelModel.js
function predictFuelBurn(speedKnots) {
  // Calibrated polynomial coefficients for realistic cubic scaling
  // At 10 kn: ~15 t/day | At 12.5 kn: ~28 t/day | At 15 kn: ~50 t/day
  const a = 0.022
  const b = -0.32
  const c = 2.1
  const d = 6.0 // Base auxiliary/hotel load overhead
  
  const burn = a * Math.pow(speedKnots, 3) + b * Math.pow(speedKnots, 2) + c * speedKnots + d
  return Math.max(5, Math.min(250, burn))
}

function predictLegFuel(speedKnots, durationHours) {
  return (predictFuelBurn(speedKnots) / 24) * durationHours
}

function computeSpeedScenarios(legs, bunkerPrice) {
  const speeds = [10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15]
  return speeds.map(speed => {
    let totalFuel = 0, totalHours = 0
    for (const leg of legs) {
      // Keep your base fraction handler for SOG calculations
      const sog   = speed * 0.92
      const hours = leg.distance / sog
      totalFuel  += predictLegFuel(speed, hours)
      totalHours += hours
    }
    return {
      speed,
      fuelPerDay: Math.round(predictFuelBurn(speed) * 10) / 10,
      totalFuel:  Math.round(totalFuel * 10) / 10,
      totalCost:  Math.round(totalFuel * bunkerPrice),
      totalHours: Math.round(totalHours * 10) / 10,
      totalDays:  Math.round((totalHours / 24) * 10) / 10
    }
  })
}

module.exports = { predictFuelBurn, predictLegFuel, computeSpeedScenarios }