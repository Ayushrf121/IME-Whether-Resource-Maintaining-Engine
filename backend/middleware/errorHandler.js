// middleware/errorHandler.js

function errorHandler(err, req, res, next) {
  const status  = err.status || err.statusCode || 500
  const message = err.message || 'Internal server error'
  console.error(`❌ [${req.method}] ${req.path}`, err.message)
  res.status(status).json({ success: false, error: { message } })
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

module.exports = { errorHandler, asyncHandler }