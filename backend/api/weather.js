// GET  /api/weather?lat=&lon=&days=
const express = require('express')
const router = express.Router()
const { getWeather } = require('../controllers/weatherController');

