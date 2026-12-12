const http = require('http')
const EventEmitter = require('events')
const context = require('./context.js')
const request = require('./request.js')
const response = require('./response.js')
const {checkTypeOfValue} = require('../utils/type.js')


class Koa extends EventEmitter{
    constructor() {
        super()
        // 存储所有【已订阅】的函数
        this.middlewares = []

        // 每个koa实例都有自己独立的context、request、response
        // Q：为啥要用Object.create()来扩展，而不是用new 类的形式？
        // A：因为context其实可以动态地自由扩展，比如this.context.commonKey = commonValue。一个koa类内部，每个请求的ctx都能访问到commonKey这个属性
        //    如果用类，其设计初衷是“预先定义好有什么属性和方法”，难以用来动态扩展父类的属性
        this.context = Object.create(context)
        this.request = Object.create(request)
        this.response = Object.create(response)
    }

    // 订阅函数，类似于on('xx', cb)。
    // koa会收集所有的订阅函数，然后一个接一个地执行
    use(fn) {
        this.middlewares.push(fn)
    }

    // 把所有中间件函数串行起来执行
    compose(ctx) {
        // 1、有依赖顺序的--->串行
        // 2、不是所有函数都要执行，有可能到某个地方断开--->回调cb的写法（不能用同步的写法因为其只能全部函数都执行）
        // 根据以上：使用scheduler的模板，任务函数的cb入参为scheduler自身，即执行完一个任务就执行cb告诉调度器开始执行下一个任务

        // 为了防止在一个任务里面调用两次cb，可以使用两个指针来解决：一个真实调度指针realIndex，一个滞后指针slowIndex
        // 每次执行任务前，让滞后指针slowIndex对齐真实指针realIndex，成功执行任务之后真实指针realIndex会+1，大于滞后指针
        // 如果一个任务调用两次cb，在同一层上下文其realIndex都是一样的，第一次调用cb进入下一层之后realIndex会大于slowIndex
        // 但是第二次调用cb进入下一层会发现realIndex不变，而slowIndex此时和realIndex一样
        let slowIndex = -1
        const scheduler = (realIndex) => {
            // 兼容性处理
            if (slowIndex === realIndex) throw new Error('不能在一个函数里面调用两次cb')
            // 终止条件，等所有函数执行完毕，返回一个已经resolved的promise
            if (realIndex >= this.middlewares.length) return Promise.resolve()

            // 开始任务之前，让滞后指针slowIndex对齐真实指针realIndex，以此通过对比【变化的滞后指针slowIndex】和【不变的真实指针realIndex】反映出错误
            slowIndex = realIndex
            // 执行中间件函数，cb为调度器调度对下一个元素进行处理。
            // 返回包一个resolve，目的是统一外部的中间件返回值
            return Promise.resolve(this.middlewares[realIndex](ctx, () => scheduler(realIndex + 1)))
        }
        return scheduler(0)
    }

    // 每次请求来的时候都重新创建context、request、response
    createContext(rawReqFromClient, rawResToClient) {
        const ctx = Object.create(this.context)
        const request = Object.create(this.request)
        const response = Object.create(this.response)

        // 挂实例属性
        ctx.app = this
        // 挂自有属性
        ctx.request = request
        ctx.response = response

        // 挂原生属性
        ctx.req = ctx.request.req = rawReqFromClient
        ctx.res = ctx.response.res = rawResToClient
        
        return ctx
    }

    // 选择响应给用户的方法
    chooseStrategyToResponse(body) {
        const type = checkTypeOfValue(body)
        const strategy = {
            'stream': (resToClient, body) => body.pipe(resToClient),
            'number': (resToClient, body) => resToClient.end(body + ''),
            'string': (resToClient, body) => resToClient.end(body),
            'buffer': (resToClient, body) => resToClient.end(body),
            'object': (resToClient, body) => resToClient.end(JSON.stringify(body)),
        }
        return strategy[type]
    }

    // 每次请求来的时候都会执行以下函数
    handleRequest(reqFromClient, resToClient) {
        // 1、重新创建一个上下文（每次请求来的时候都）
        const ctx = this.createContext(reqFromClient, resToClient)

        // 2、把所有函数串行起来执行
        // 这里拿到的promise永远是第一个中间件函数返回的promise值
        this.compose(ctx).then(() => {
            // 接下来给客户端响应数据。中间件内部给ctx.body赋值就行
            if (ctx.body) {
                const sendResponse = this.chooseStrategyToResponse(ctx.body)
                if (!sendResponse) throw new Error('ctx.body的类型有误')
                
                // 发送响应给用户
                sendResponse(resToClient, ctx.body)
            } else {
                resToClient.end(`Not Found`)
            }
        }).catch((err) => {
            this.emit('error', err)
        })
    }

    listen(port, cb) {
        const server = http.createServer(this.handleRequest.bind(this))
        server.listen(port || 3000, cb)
    }
}

module.exports = Koa