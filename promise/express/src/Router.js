const Layer = require('./Layer.js')
const Route = require('./Route.js')
const methods = require('./utils/methods.js')

const RouterProto = function () { }

// 旧写法，适配D:\Repos\node-learn\promise\express\src\index.js的旧写法
// function Router() {
//     this.stack = []; // 存中间件layer
//     this.paramStack = {}; // 存id及其处理函数
// }

// 新写法：
function Router() {
    // 给子路由使用的方法（具体思路看D:\Repos\node-learn\promise\express\src\index.js的旧写法）
    const router = function (req, res, next) {
        router.handleRequest(req, res, next)
    }
    // 这里是让函数本身可以使用RouterProto的方法
    // 本质上是让router的[[prototype]]属性指向RouterProto对象
    router.__proto__ = RouterProto

    router.stack = []; // 存中间件layer
    router.paramStack = {}; // 存id及其处理函数

    // 返回函数本身，支持作为中间件
    // 同时也返回一个对象，通过她访问她自己的属性，并调用RouterProto的方法
    return router
}

// 每次请求到来时执行的调度函数: 调度stack里面的Layer串行执行
// (外部通过是否调用cb决定是否走下一步, 因此不能用for+await的方式, 用scheduler的回调方法)
RouterProto.handleRequest = function (
    req,
    res,
    done = (err) => {
        if (!res.headersSent) {
            if (err) {
                res.statusCode = 500
                res.end(err.message || err)
            } else {
                res.statusCode = 404
                res.end('404')
            }
        }
    }
) {
    // 请求层面的东西：
    // 1、param是否已经执行过的标识对象：
    // 每次请求来的时候，都重新建一个全新的对象，这样请求完毕不需要清理
    const paramCalled = {}
    // 2、req.originalUrl，表示用户请求的最原始的url，整个请求被赋予一次就够了
    req.originalUrl || (req.originalUrl = req.url)

    // 开始调度
    let ind = 0
    const scheduler = (err) => {
        // 边界条件: 主调度器执行完之后, 直接退出
        if (ind >= this.stack.length) return done(err)

        // 主调度器所关注的layer只是pathname的匹配策略: [是前缀/全量匹配, 用正则匹配]
        // 匹配pathname：
        const layer = this.stack[ind++]
        const matched = layer.matchPathname(req)

        // 匹配不到就继续,进入本层的下一个元素
        if (!matched) return scheduler(err)

        // 匹配到：
        // 如果有错误, 找到四个参数的中间件handler执行 
        if (err) {
            if (layer.handler.length === 4) return layer.handler(err, req, res, scheduler)
            return scheduler(err)
        }
        // 如果没有错误则:

        // 如果此时的函数有四个入参,不能执行
        if (layer.handler.length === 4) return scheduler(err)

        // 定义好执行layer的handler的函数,目的是前后裹上一些内部逻辑
        const runLayerHandler = () => {
            // 1. 对于普通中间件，layer的层调度函数执行前，先操作下req的url的裁剪操作（主要是为了子路由服务）
            if (!layer.end) this.trimPrefix(layer.pathname, matched.matchedStr, req)

            const goNextLayer = (err) => {
                // 2. 对于普通中间件，整一个layer层结束之后，恢复req的url的裁剪
                if (!layer.end) this.resumeTrimedPrefix(layer.pathname, matched.matchedStr, req)
                scheduler(err)
            }
            // 3. 串行执行, 每个handler即中间件的执行函数的入参都是req,res,next
            layer.handler(req, res, goNextLayer)
        }

        // 如果是静态路由，不需要处理param参数，直接匹配到
        if (!layer.keys) return runLayerHandler()
        // 如果是动态路由，需要先调度执行已订阅的param函数, 内部执行完之后才会调用out，进入子路由处理系统
        this.scheduleParam(layer.keys, paramCalled, runLayerHandler, req, res)
    }
    scheduler()
}

// 普通中间件的订阅函数: 只需要新建一个layer入栈就行
RouterProto.use = function (pathname, handler) {
    const layer = new Layer({ pathname, handler, end: false })
    this.stack.push(layer)
}

// 路由中间件的订阅函数: 在新建一个layer且入栈的同时, 还需要新建一个route子调度器, 用来管理多个handler(不同method)的执行
methods.forEach((method) => {
    RouterProto[method] = function (pathname, ...handlers) {
        const route = new Route()

        // 此时的layer的handler就是route的调度函数, 意思为pathname匹配到这一个layer层时, 要执行的handler函数就是子调度器的调度函数
        const layer = new Layer({ pathname, handler: route.handle.bind(route), end: true })
        this.stack.push(layer)

        // 此外需要把执行逻辑全权交给子调度器处理
        route[method](pathname, ...handlers)
    }
})


// 子router的url剥离操作函数：

// 把url路由进行剥离，使得子router能用剥离后的路由去匹配自己的后半截路由的layer
// 每一层layer的调度执行前，都会执行
// 【对于子router】：内部的每一层来说，其后半截路由就是pathname也就是baseUrl，req.url截取后为空
RouterProto.trimPrefix = function (pathname, matchedStr, req) {
    // 如果app.use(childRouter)，那么pathname就是/,不需要拆url, math的时候自动放行的
    if (pathname === '/') return

    // 前缀url（是累积的，多个嵌套子router需要累积）
    req.baseUrl = (req.baseUrl || '') + matchedStr
    // 后半截url（基于上一层的url截掉当前匹配到的路径）
    req.url = req.url.slice(matchedStr.length) || '/'
}

// 恢复被剥离过的url路由
// 每一层layer的调度执行完毕之后，恢复
// 【对于子router】：内部每一层trim之后都会恢复，内部的各个中间件相互之间的req不受影响
RouterProto.resumeTrimedPrefix = function (pathname, matchedStr, req) {
    if (pathname === '/') return

    // 前缀url去除后面的子路由 
    req.baseUrl = req.baseUrl.slice(0, -(matchedStr.length))
    // 后半截url补上之前的父路由
    req.url = matchedStr + req.url
}


// 动态路由的参数处理方法的订阅函数
RouterProto.param = function (key, handler) {
    if (!this.paramStack[key]) {
        this.paramStack[key] = [handler]
    } else {
        this.paramStack[key].push(handler)
    }
}

// 调度param函数的调度器
// Q： 什么时候清理called，是每次请求结束的时候。
// A： 换个方向想，每次请求来的时候都是全新的called，在每次请求来的时候都新建一个全新的paramCalled对象，这样就不需要清理
RouterProto.scheduleParam = function (keys, paramCalled, out, req, res) {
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
        if (paramCalled[key] && paramCalled[key].rawValueFromPath === req.params[key]) {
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
        // 1、修改后的新值是什么（更新位于第二往后的同路由的layer的req.params的值）、
        // 2、当初匹配的url上的值是什么，即url上的值（用来判断key一样但是路由不一样的layer）
        // (是否被调用过看paramCalled是否有key就行)
        const scheduler2Done = () => {
            paramCalled[key] = { newValue: req.params[key], rawValueFromPath: oldValue }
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


