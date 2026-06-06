// ml/fuelModel.js
function predictFuelBurn(speedKnots) {
  // Cubic polynomial fitted for typical VLCC (t/day)
  const a = 0.041, b = -0.92, c = 2.45, d = 0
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