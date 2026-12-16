// 整个express分为几层：
// Application应用层：用于创建app实例，外部直接调用app实例的方法，是给外部使用的
// Router层：管理中间件（包含普通中间件和路由中间件）
//           即管理layer【专门管pathname的匹配】，主调度器
// Layer层：每一个中间件就是一层，每个路由中间件的处理函数也是一层
//         （是个通用的概念，有pathname和handler两大属性，本质上是请求到来时pathname匹配到就调用handler处理）
// Route层：路由中间件层的内部层，管理一个路由中间件的多个处理函数。每个内部的处理函数又是一个Layer。
//          即管理layer【专门管method的匹配】，子调度器


// Q：为啥不能这样呢？
// 应用层application：用于创建app实例
// Router层：管理中间件也就是每个layer，唯一调度器
// Layer层：一个中间件就是一个Layer，有pathname, method, regexp, keys, allMatch, handlers等属性
//          里面的handlers可以是很多函数（普通中间件就是一个函数，路由中间件就是一或多个函数）
//          每次按策略匹配上（前缀还是全量匹配pathnme，是否需要匹配method），就执行所有的handlers就行。
//          而不需要分成layer和route子调度器，layer指向route实例（以区分是路由中间件还是普通中间件），但是route内部又new layer创造layer实例
// 如果是子路由，那此Layer的handler就是子Router层的调度函数

// 我想让layer和route合起来，是因为：
// 本质上路由中间件和普通中间件都是匹配路由执行函数，无非是pathname的前缀匹配还是全量匹配，或者是否需要method的匹配。
// 而route存在的意义只是处理路由中间件，只是多了method的处理，而且其处理方式和router的处理方式很像，都是串行处理的！


const Application = require('./Application.js')
const Router = require('./Router.js')
const middlewares = require('./middlewares/index.js')

// 供外部使用的express函数：
// express入口就是新建一个应用实例的函数，外部直接调用express()出来的是一个应用的实例
// 相比koa，koa直接导出一个类，外部new 类就行，出来的也是应用的实例
function CreateApplication() {
    return new Application()
}

// 给子路由使用的方法【旧方法】：
// express.Router()用于拿到一个router实例, 由她来订阅方法
// 最后返回中间件函数在use那边直接使用
// CreateApplication.Router = function () {
//     const router = new Router()
//     function middlewareReturn(req, res, next) {
//         // 【核心】改掉req的url的值（这样一来这个子router里面就是用截取后的url去匹配后半部分的pathname），
//         //        然后子router整个调度完毕之后，再在next之前改回去

//         // Q：如何拿到每一layer的pathname然后截掉req呢？在这里是不知道匹配好的layer是什么的？
//         // A：谁知道匹配好的layer信息？在【layer的match方法】或【调度器里match成功之后handler执行之前的地方】
//         //    为了让match方法保持纯match逻辑，在调度器match之后改req的值。一层结束后，恢复req的值
//         // req.baseUrl = layer.pathname
//         // req.originalUrl = req.url;
//         // req.url = req.url.substring(layer.pathname.length)

//         // 执行子router内部的调度，整个执行完毕之后，调用next，才回到主router继续下一步
//         router.handleRequest(req, res, next)
//     }
//     // 挂原型，以便可以拿这个函数对象访问app的原型方法
//     middlewareReturn.__proto__ = router
//     return middlewareReturn
// }

// 给子路由使用的方法【新方法】：
// 改造Router的写法之后，这里可以直接return Router()
// 相比于上面的旧写法：这里返回的router的__proto__是一个函数，而不是上面所写的一个实例对象
CreateApplication.Router = function () {
    return Router()
}


// 给express挂上中间件，外部可以express.middleware()这样使用
Object.entries(middlewares).forEach(([key, value]) => {
    CreateApplication[key] = value
})

module.exports = CreateApplication

