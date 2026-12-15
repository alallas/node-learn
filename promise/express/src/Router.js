const Layer = require('./Layer.js')
const Route = require('./Route.js')
const methods = require('./utils/methods.js')

function Router() {
    this.stack = []
}

// 每次请求到来时执行的调度函数: 调度stack里面的Layer串行执行
// (外部通过是否调用cb决定是否走下一步, 因此不能用for+await的方式, 用scheduler的回调方法)
Router.prototype.handleRequest = function (req, res) {
    let ind = 0
    const scheduler = () => {
        // 边界条件: 主调度器执行完之后, 直接退出
        if (ind >= this.stack.length) return
        const layer = this.stack[ind++]

        // 主调度器所关注的layer只是pathname的匹配策略: [是前缀/全量匹配, 用正则匹配]
        // 匹配pathname
        if (layer.matchPathname(req)) {
            // 匹配到就串行执行, 每个handler即中间件的执行函数的入参都是req,res,next
            layer.handler(req, res, scheduler)
        } else {
            // 匹配不到就继续,进入本层的下一个元素
            scheduler()
        }
    }
    scheduler()
}

// 普通中间件的订阅函数: 只需要新建一个layer入栈就行
Router.prototype.use = function (pathname, handler) {
    const layer = new Layer({ pathname, handler, end: false })
    this.stack.push(layer)
}

// 路由中间件的订阅函数: 在新建一个layer且入栈的同时, 还需要新建一个route子调度器, 用来管理多个handler(不同method)的执行
methods.forEach((method) => {
    Router.prototype[method] = function (pathname, ...handlers) {
        const route = new Route()

        // 此时的layer的handler就是route的调度函数, 意思为pathname匹配到这一个layer层时, 要执行的handler函数就是子调度器的调度函数
        const layer = new Layer({ pathname, handler: route.handle.bind(route), end: true })
        this.stack.push(layer)

        // 此外需要把执行逻辑全权交给子调度器处理
        route[method](pathname, ...handlers)
    }

})


module.exports = Router


