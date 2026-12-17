const express = require('../src/index.js')
const path = require('path')

const router = express.Router()


router.get('/list', (req, res, next) => {
    res.end('/inventory/list')
})

router.get('/:id', (req, res, next) => {
    res.end('/inventory/:id')
})

router.post('/create', (req, res, next) => {
    console.log('/inventory/create')
    res.sendFile(path.join(__dirname, '../public2/template2.js'))
})

module.exports = router

