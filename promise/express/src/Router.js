const Layer = require('./Layer.js')
const Route = require('./Route.js')
const methods = require('./utils/methods.js')

function Router() {
    this.stack = []; // 存中间件layer
    this.paramStack = {}; // 存id及其处理函数
}

// 每次请求到来时执行的调度函数: 调度stack里面的Layer串行执行
// (外部通过是否调用cb决定是否走下一步, 因此不能用for+await的方式, 用scheduler的回调方法)
Router.prototype.handleRequest = function (req, res) {
    // 每次请求来的时候，都重新建一个param是否已经执行过的标识对象：
    // 这样请求完毕不需要清理，因为每次来请求都会新建一个全新的
    const paramCalled = {}

    // 开始调度
    let ind = 0
    const scheduler = () => {
        // 边界条件: 主调度器执行完之后, 直接退出
        if (ind >= this.stack.length) return
        const layer = this.stack[ind++]

        // 主调度器所关注的layer只是pathname的匹配策略: [是前缀/全量匹配, 用正则匹配]
        // 匹配pathname

        // 匹配不到就继续,进入本层的下一个元素
        if (!layer.matchPathname(req)) return scheduler()

        // 匹配到就串行执行, 每个handler即中间件的执行函数的入参都是req,res,next
        const out = () => layer.handler(req, res, scheduler)

        // 如果是静态路由，不需要处理param参数，直接匹配到
        if (!layer.keys) return out()
        // 如果是动态路由，需要先调度执行已订阅的param函数, 内部执行完之后才会调用out，进入子路由处理系统
        this.scheduleParam(layer.keys, paramCalled, out, req, res)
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

// 动态路由的参数处理方法的订阅函数
Router.prototype.param = function (key, handler) {
    if (!this.paramStack[key]) {
        this.paramStack[key] = [handler]
    } else {
        this.paramStack[key].push(handler)
    }
}

// 调度param函数的调度器
// Q： 什么时候清理called，是每次请求结束的时候。
// A： 换个方向想，每次请求来的时候都是全新的called，在每次请求来的时候都新建一个全新的paramCalled对象，这样就不需要清理
Router.prototype.scheduleParam = function (keys, paramCalled, out, req, res) {
    // keys是一个数组, 比如[id, name]
    // 一个key对应又多个处理函数，
    // 因此，两层串行调度器

    // 第一层串行调度器需要用箭头函数，因为里面用到this.paramStack
    let ind = 0
    const scheduler1 = () => {
        if (ind >= keys.length) return out()
        const key = keys[ind++]
        const paramHandlers = this.paramStack[key]
        // 这个动态路由的key没有写param函数，不调用，继续下一个key
        if (!paramHandlers) return scheduler1()

        // 同一个请求内，param函数已经被调用过且“url解析出来的值，本layer的值和之前存储过的值一样”，不再调用，继续下一个key
        // Q：为啥需要判断“两个值一样”？
        // A：【场景是：/:id/y 和 /x/:id 两个路由，访问的路由是/x/y】
        //    id对应的是不同的值，属于不同路由的id，概念不一样，需要重新调用param函数
        if (paramCalled[key] && paramCalled[key].called && paramCalled[key].rawValueFromPath === req.params[key]){
            // 如果“url解析出来的值，本layer的值和之前存储过的值一样”，说明：
            // 1、是同一个路由pathname，不用重复执行param函数
            // 2、给本层的req.params换成最新的值（在layer里面总是给她附上url的原始值）
            req.params[key] = paramCalled[key].newValue
            return scheduler1()
        } 

        // 开始调度一个key数组内的多个函数
        const oldValue = req.params[key]
        // 在这个key的所有handler被调度执行完毕之后，需要更新paramCalled[key]的值
        // 记录：
        // 1、是否被调用过（第一次要调用第二次不调用）、
        // 2、修改后的新值是什么（更新第二往后的同路由layer的req.params的值）、
        // 3、当初匹配的url上的值是什么，即url上的值（用来判断key一样但是路由不一样的layer）
        const scheduler2Done = () => {
            paramCalled[key] = { called: true, newValue: req.params[key], rawValueFromPath: oldValue }
            scheduler1()
        }
        processParamInKey(paramHandlers, oldValue, scheduler2Done)
    }
    scheduler1()

    function processParamInKey(handlers, oldValue, out) {
        let ind = 0;
        const scheduler2 = () => {
            if (ind >= handlers.length) return out()
            const handler = handlers[ind++]
            handler(req, res, scheduler2, oldValue)
        }
        scheduler2()
    }
}


module.exports = Router


