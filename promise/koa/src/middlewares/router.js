const { getKey } = require('../utils/routesMapKey.js')

class Router {
    constructor() {
        // Q: 这里为啥用对象, 而不是数组
        // A: 源码是数组, 数组里面是对象{pathname, method, handlers, regexp}, 
        //    在请求到来匹配的时候对数组进行filter出method和pathname都匹配的对象（其中pathname的匹配是用regexp，针对/user/:id的情况），然后compose组合执行所有的handlers
        //    我改成对象是为了让【接口pathname和方法】做key, 对应的处理函数作value, 能够一下就能匹配到这个接口对应的处理函数, 空间换时间
        //    但是这样也有坏处，只能精确匹配pathname，针对/user/:id这种路由无法精确匹配
        this.routesMap = {}
    }

    // 订阅函数: 把接口路由和对应的处理中间件汇总起来
    // 外部可能针对一个接口订阅两个中间件函数
    get(interfacePath, fn) {
        const key = getKey(interfacePath, 'GET')
        if (!this.routesMap[key]) {
            this.routesMap[key] = [fn]
        } else {
            this.routesMap[key].push(fn)
        }
    }
    post(interfacePath, fn) {
        const key = getKey(interfacePath, 'POST')
        if (!this.routesMap[key]) {
            this.routesMap[key] = [fn]
        } else {
            this.routesMap[key].push(fn)
        }
    }

    // 组合所有订阅好接口中间件函数
    compose(middlewares, ctx, next) {
        let slowIndex = -1
        const scheduler = (realIndex) => {
            if (slowIndex === realIndex) throw new Error('不能在一个函数内调多次next')
            // 边界条件：指针到头了，执行最后的函数，也就是告诉外界要执行下一个中间件了，router这部分是完毕了
            // next本身的返回值就是一个promise，所以这里可以直接返回next的返回值
            if (realIndex >= middlewares.length) return next()

            slowIndex = realIndex
            return Promise.resolve(middlewares[realIndex](ctx, () => scheduler(realIndex + 1)))
        }
        return scheduler(0)
    }

    // 执行这个方法返回整个中间件
    routes() {
        // 返回的中间件要用箭头函数，因为这个函数里面用到了本类的this
        // 箭头函数可以设置函数体内的this为定义这个函数时外部指向的this，也就是router.routes()的时候定义的这个函数，此时的this就是router
        return async (ctx, next) => {
            const key = getKey(ctx.pathname, ctx.method)
            const middlewares = this.routesMap[key]
            if (middlewares && middlewares.length) {
                // 直接执行这个函数就行，整个路由中间件执行完毕之后，compose内部会自动调用next
                // 记得必须await，compose返回的是promise，不await的话，内部创立promise后，后续中间件直接开始执行了
                await this.compose(middlewares, ctx, next)
            } else {
                await next()
            }
        }
    }
}

module.exports = Router