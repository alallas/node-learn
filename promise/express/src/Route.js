const Layer = require('./Layer.js')
const methods = require('./utils/methods.js')


function Route() {
    this.stack = []
}

// 子调度器, 调度路由中间件的每个handler
Route.prototype.handle = function (req, res, out) {
    let ind = 0
    const scheduler = (err) => {
        // 边界条件: 一个route层执行完之后, 交回给router主调度器的下一个layer执行, 这里的out就是外部主调度器的scheduler函数
        if (ind >= this.stack.length) return out(err)
        const layer = this.stack[ind++]

        // 子调度器所关注的layer只是method的匹配策略: [用method匹配]
        // 匹配method

        // 匹配不到就继续,进入本层的下一个元素
        if (!layer.matchMethod(req)) return scheduler(err)

        // 匹配到：
        // 如果有错误, 找到四个参数的中间件handler执行 
        if (err) {
            if (layer.handler.length === 4) return layer.handler(err, req, res, scheduler)
            return scheduler(err)
        }
        // 如果没有错误则:

        // 如果此时的函数有四个入参,不能执行
        if (layer.handler.length === 4) return scheduler(err)

        // 串行执行
        layer.handler(req, res, scheduler)
    }
    scheduler()
}


// "路由中间件的执行函数"的订阅函数
methods.forEach((method) => {
    Route.prototype[method] = function (pathname, ...handlers) {
        handlers.forEach((handler) => {
            const layer = new Layer({ pathname, handler, method })
            this.stack.push(layer)
        })
    }
})

module.exports = Route
