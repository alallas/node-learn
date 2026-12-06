const fs = require('fs')
const path = require('path')
const errorHtml = fs.readFileSync(path.join(__dirname, '../public/error.html'))
const templateHtml = fs.readFileSync(path.join(__dirname, '../public/template.html'))

module.exports = {
    errorHtml,
    templateHtml
}

