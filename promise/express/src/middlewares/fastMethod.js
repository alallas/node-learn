const fs = require('fs')
const path = require('path')
const mime = require('mime')
const { checkTypeOfValue, valueSendMap } = require('../utils/type.js')


function fastMethod() {
    return function (req, res, next) {
        const protocol = req.socket.encrypted ? 'https' : 'http'
        const url = new URL(req.url, `${protocol}://${req.headers.host}`)

        // 扩展url属性
        req.pathname = url.pathname
        req.search = url.search

        // 扩展方法
        res.send = (value) => {
            const type = checkTypeOfValue(value)
            if (!type) return res.end(value)
            valueSendMap[type](value, res)
        }
        res.sendFile = (filePath, options) => {
            const { root } = options || {}
            let pathname = ''
            if (!root) {
                pathname = filePath
            } else {
                pathname = path.join(root, filePath)
            }
            fs.stat(pathname, (err) => {
                if (err) return next(err)
                res.setHeader('Content-Type', mime.getType(pathname) + ';charset=utf-8')
                fs.createReadStream(pathname).pipe(res)
            })
        }

        next()
    }
}

module.exports = fastMethod