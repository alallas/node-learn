const fs = require('fs')
const path = require('path')
const mime = require('mime')

function static(parentPath) {
    return function (req, res, next) {
        const protocol = req.socket.encrypted ? 'https' : 'http'
        const url = new URL(req.url, `${protocol}://${req.headers.host}`)
        const pathname = path.join(parentPath, url.pathname)

        // 场景是，我请求的接口路径为../../etc/passwd，仍然能够请求到这个文件
        // 保证处理后的路径还是由parentPath开头
        if (!pathname.startsWith(parentPath)) return next()

        fs.stat(pathname, (err, state) => {
            // 不存在文件，就不是静态资源，走下面的中间件
            if (err) return next()
            if (!state.isDirectory()) {
                // 找到文件直接返回
                res.setHeader('Content-Type', mime.getType(pathname) + ';charset=utf-8')
                fs.createReadStream(pathname).pipe(res)
            } else {
                const htmlPathname = path.join(pathname, 'index.html')
                fs.stat(htmlPathname, (err, state) => {
                    // 不存在文件，就不是静态资源，走下面的中间件
                    if (err) return next()
                    // 找到html直接返回
                    res.setHeader('Content-Type', mime.getType(htmlPathname) + ';charset=utf-8')
                    fs.createReadStream(htmlPathname).pipe(res)
                })
            }
        })
    }
}

module.exports = static