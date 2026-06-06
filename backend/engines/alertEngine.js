// engines/alertEngine.js
const { emitLaycanAlert, emitWeatherWarning } = require('../socket/socketSetup')

function checkLaycanRisk(voyageId, etaResult, laycan, recommendedSpeed = null) {
  if (!laycan) return null
  const eta         = new Date(etaResult.totalETA)
  const laycanClose = new Date(laycan.windowClose)
  const laycanOpen  = new Date(laycan.windowOpen)
  const hoursToClose = (laycanClose - eta) / (1000 * 60 * 60)
  const hoursBefore  = (eta - laycanOpen)  / (1000 * 60 * 60)

  let severity, riskPct, message, action

  if (hoursToClose < 0) {
    riskPct = 100; severity = 'CRITICAL'
    message = `ETA ${fmt(eta)} — Laycan closed ${Math.abs(hoursToClose).toFixed(1)} hrs ago.`
    action  = recommendedSpeed ? `Increase to ${recommendedSpeed} kn immediately.` : 'Maximum speed required.'
  } else if (hoursToClose < 6) {
    riskPct = 85; severity = 'CRITICAL'
    message = `ETA ${fmt(eta)} — Only ${hoursToClose.toFixed(1)} hrs buffer before laycan closes ${fmt(laycanClose)}.`
    action  = recommendedSpeed ? `Increase to ${recommendedSpeed} kn now.` : 'Increase speed immediately.'
  } else if (hoursToClose < 12) {
    riskPct = 55; severity = 'WARNING'
    message = `ETA ${fmt(eta)} — ${hoursToClose.toFixed(1)} hrs buffer before laycan close. Marginal.`
    action  = recommendedSpeed ? `Consider increasing to ${recommendedSpeed} kn.` : 'Monitor closely.'
  } else if (hoursBefore < 0) {
    riskPct = 10; severity = 'INFO'
    message = `ETA ${fmt(eta)} — Arriving ${Math.abs(hoursBefore).toFixed(1)} hrs before laycan opens.`
    action  = 'Consider reducing speed to save fuel.'
  } else {
    riskPct = 5; severity = 'INFO'
    message = `ETA ${fmt(eta)} — ${hoursToClose.toFixed(1)} hrs buffer. On track.`
    action  = null
  }

  const alert = { type: 'LAYCAN_RISK', severity, riskPct, message, action, eta: eta.toISOString(), laycanClose: laycanClose.toISOString(), hoursBuffer: hoursToClose, recommendedSpeed }
  if (riskPct >= 20) emitLaycanAlert(voyageId, alert)
  return alert
}

function checkWeatherAlerts(voyageId, legs) {
  const alerts = []
  for (const leg of legs) {
    if (leg.waveHeight >= 5.0) {
      const alert = { type: 'WEATHER_SEVERE', severity: 'CRITICAL', legNumber: leg.legNumber, message: `Severe seas on Leg ${leg.legNumber + 1}: ${leg.waveHeight.toFixed(1)}m waves. Speed loss ${leg.speedLossPct.toFixed(0)}%.`, action: 'Consider diverting around this weather system.' }
      alerts.push(alert)
      emitWeatherWarning(voyageId, alert)
    } else if (leg.waveHeight >= 3.5) {
      alerts.push({ type: 'WEATHER_SEVERE', severity: 'WARNING', legNumber: leg.legNumber, message: `Rough seas on Leg ${leg.legNumber + 1}: ${leg.waveHeight.toFixed(1)}m waves.`, action: 'Monitor conditions.' })
    }
  }
  return alerts
}

function recommendRecoverySpeed(currentLeg, remainingLegs, etaSlip, maxSpeed = 15) {
  if (!remainingLegs?.length) return null
  const totalDist    = remainingLegs.reduce((s, l) => s + l.distance, 0)
  const currentTime  = remainingLegs.reduce((s, l) => s + l.legDuration, 0)
  const targetTime   = currentTime - etaSlip
  if (targetTime <= 0) return maxSpeed
  return Math.min(maxSpeed, Math.round((totalDist / targetTime) * 2) / 2)
}

function fmt(date) {
  return new Date(date).toLocaleString('en-GB', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC'
}

module.exports = { checkLaycanRisk, checkWeatherAlerts, recommendRecoverySpeed }