const express = require('../src/index.js')

const router = express.Router()



router.get('/list', (req, res, next) => {
    res.end('/inventory/list')
})

router.get('/:id', (req, res, next) => {
    res.end('/inventory/:id')
})

router.post('/create', (req, res, next) => {
    res.end('/inventory/create')
})

module.exports = router

