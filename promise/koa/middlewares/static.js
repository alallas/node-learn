// 这个中间件是用来处理【请求静态资源】场景的

// 一般中间件是一个函数，执行之后才返回koa标准的中间件函数
// 目的是为了把static看是一个工厂，传入不同的参数，可以生产出不同的中间件函数

const fs_sync = require('fs').promises
const fs = require('fs')
const path = require('path')
const mime = require('mime')

function static(parentPath) {
    return async function (ctx, next) {
        let filePath = path.join(parentPath, ctx.pathname)
        console.log('====', filePath)
        try {
            // 如果该资源找到了，那就不用往下了，不调用next
            // （如果是接口调用，pathname是接口的路由，public文件夹下没有对应接口文件的，stat会报错）
            const state = await fs_sync.stat(filePath)

            // 访问的是文件夹默认是访问主页，找html就行
            if (state.isDirectory()) {
                filePath = path.join(filePath, 'index.html')
            }

            // 发送请求
            ctx.set('Content-Type', mime.getType(filePath) + ';charset=utf-8')
            ctx.body = fs.createReadStream(filePath)

        } catch {
            // 只有在该资源找不到的时候才继续往下
            await next()
        }
    }
}

module.exports = static


