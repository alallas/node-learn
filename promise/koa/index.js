const path = require('path')
const Koa = require('./src/application.js')
const static = require('./middlewares/static.js')

// 1、每一个中间件都会有ctx和next的入参：
// （1）next等同于cb，内部会调用调度器方法，调度下一个中间件继续执行
//        next函数返回值是一个promise，每次写中间件函数一定要用async和await next()，因为我们要保证执行顺序的可靠性
// （2）ctx就是本次请求的上下文。里面有五个重要属性：
//        ctx.app（koa实例本身，就是this）、
//        ctx.request/ctx.response（koa基于http原生的req和res自己扩展了更多属性和方法）
//        ctx.req/ctx.res（http原生的req和res）
// 其中ctx.request.req和ctx.response.res，这两个属性的目的是基于原生扩展ctx.request/ctx.response的属性，比如ctx.request.url、ctx.request.path等
// 其中ctx.request/ctx.response的存在又帮助扩展ctx本身的属性，比如ctx.url、ctx.path等

// 2、context、request、response三个对象的层级：
// 【目的是抽离公共方法，但是每个koa之间隔离，每次请求也隔离开（因为每次请求的path啥的都不一样）】
// （1）有一个公共原始的对象（爷对象）
// （2）每个koa实例各自扩展一个对象，通过【父对象.__proto__ = 爷对象】或者是【父对象的构造函数.protoType = 爷对象】
// （3）每次请求都各自再扩展一个对象，通过【子对象.__proto__ = 父对象】或者是【子对象的构造函数.protoType = 父对象】

const koa = new Koa()

koa.use(async(ctx, next) => {
    console.log('第一个中间件一定会执行！')
    await next()
    console.log('所有中间件执行完毕了！')
})

// ==================================1、返回静态资源（静态资源服务器）==================================
// 本服务器接受请求，首先肯定是静态资源。
// 我们允许用户访问多个文件夹下的资源
koa.use(static(path.join(__dirname, '/public1')))
koa.use(static(path.join(__dirname, '/public2')))


// ==================================2、处理接口逻辑（后端服务器）==================================
// 接着页面挂载之后才有请求或交互后才有请求
koa.use((ctx, next) => {
})




// 内部同时createServer和listen
koa.listen(3000, (err) => {
    if (err) return console.log(err)
    console.log('服务器启动成功')
})



