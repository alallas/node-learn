// 子子router

const express = require('../src/index.js')

const router = express.Router()



router.get('/list', (req, res, next) => {
    res.end('/order/a/list')
})

router.get('/:id', (req, res, next) => {
    res.end('/order/a/:id')
})

router.post('/create', (req, res, next) => {
    res.end('/order/a/create')
})

module.exports = router

