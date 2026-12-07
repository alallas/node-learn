const fs = require('fs')
const path = require('path')

// readFileSync方法默认给字节，传 encoding 才解码成字符串
const errorHtml = fs.readFileSync(path.join(__dirname, '../public/error.html'), 'utf8')
const templateHtml = fs.readFileSync(path.join(__dirname, '../public/template.html'), 'utf8')

module.exports = {
    errorHtml,
    templateHtml
}

