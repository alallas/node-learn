const express = require('../src/index.js')
const orderA = require('./order-a.js')
const router = express.Router()


router.use('/a', orderA)

router.get('/list', (req, res, next) => {
    res.end('/order/list')
})

router.get('/:id', (req, res, next) => {
    res.end('/order/:id')
})

router.post('/create', (req, res, next) => {
    res.end('/order/create')
})

module.exports = router

