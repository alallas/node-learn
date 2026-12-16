const http = require('http')
const methods = require('./utils/methods.js')
const Router = require('./Router.js')

function Application() {
    this._router = new Router()
}


// 基本上除了listen，app的所有方法都让权给Router，因为她是主调度层
Application.prototype.listen = function (port, fn) {
    const server = http.createServer((req, res) => {
        this._router.handleRequest(req, res)
    })
    server.listen(port, fn)
    server.on('error', fn)
    return server
}

// 普通中间件的订阅函数
Application.prototype.use = function (pathname, handler) {
    // 在这里兼容用户不传递path的行为,不要去Router里面处理
    if (typeof pathname === 'function') {
        handler = pathname
        pathname = '/'
    }
    this._router.use(pathname, handler)
}

// 路由中间件的订阅函数
methods.forEach((method) => {
    Application.prototype[method] = function (pathname, ...handlers) {
        if (typeof pathname !== 'string' || handlers.some(fn => typeof fn !== 'function')) {
            throw new Error('路由中间件缺少参数')
        }
        this._router[method](pathname, ...handlers)
    }
})

// 动态路由的参数处理方法的订阅函数
Application.prototype.param = function (key, handler) {
    if (typeof key !== 'string' || typeof handler !== 'function') {
        throw new Error('param方法缺少参数')
    }
    this._router.param(key, handler)
}

module.exports = Application

