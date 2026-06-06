// ml/speedModel.js
const SPEED_LOSS_TABLE = [
  [0.1,  0,    0,    0   ],
  [0.5,  1,    0.5,  0   ],
  [1.25, 2.5,  1,    0   ],
  [2.5,  5,    2.5,  0.5 ],
  [4.0,  9,    5,    1   ],
  [6.0,  15,   8,    2   ],
  [9.0,  22,   13,   4   ],
  [14.0, 30,   18,   6   ],
  [99,   40,   25,   10  ]
]

function waveSpeedLoss(commandedSTW, waveHeight, heading, waveDirection) {
  const relAngle  = Math.abs(((waveDirection - heading + 360) % 360))
  const normAngle = relAngle > 180 ? 360 - relAngle : relAngle
  let row = SPEED_LOSS_TABLE[SPEED_LOSS_TABLE.length - 1]
  for (const r of SPEED_LOSS_TABLE) {
    if (waveHeight <= r[0]) { row = r; break }
  }
  let lossPct
  if (normAngle <= 90) {
    const t = normAngle / 90
    lossPct = row[1] * (1 - t) + row[2] * t
  } else {
    const t = (normAngle - 90) / 90
    lossPct = row[2] * (1 - t) + row[3] * t
  }
  return commandedSTW * ((lossPct + lossPct * 0.1) / 100)
}

function currentEffect(currentSpeed, heading, currentDirection) {
  if (!currentSpeed || currentSpeed < 0.1) return 0
  const radians = ((currentDirection - heading + 360) % 360) * Math.PI / 180
  return currentSpeed * Math.cos(radians)
}

async function predictSOG(inputs) {
  const { commandedSTW, waveHeight = 0.5, swellHeight = 0, heading = 0, waveDirection = 0, currentSpeed = 0, currentDirection = 0 } = inputs
  if (!commandedSTW || commandedSTW <= 0) return 0
  const effectiveWave  = Math.max(waveHeight, swellHeight * 0.7)
  const waveLossKnots  = waveSpeedLoss(commandedSTW, effectiveWave, heading, waveDirection)
  const currentKnots   = currentEffect(currentSpeed, heading, currentDirection)
  const sog            = (commandedSTW - waveLossKnots) + currentKnots
  return Math.max(2, Math.min(commandedSTW + 3, sog))
}

module.exports = { predictSOG, waveSpeedLoss, currentEffect }