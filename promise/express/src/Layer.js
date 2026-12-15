const { transPathnameToRegexp } = require('./utils/pathRegexp.js')

function Layer({ pathname, handler, end, method }) {
    // 核心属性: 匹配到pathname就执行handler
    this.pathname = pathname;
    this.handler = handler;

    // 其他属性:
    this.end = end; // 表示是[前缀匹配]还是[全量匹配], 前者是普通中间件, 后者是路由中间件
    this.method = method; // 只给路由中间件用, 在Route子调度器判断方法

    // 根据pathname生成regexp
    this.generateRegexp()
}


// 处理动态的路由
// 1. 让/user/:id/:name 转化为 ^\/user\/([^\/]+)\/([^\/]+)$
// 2. 请求来的时候用上面的正则去exec请求的真正的pathname, 成功就说明匹配上了, 并且还能拿到参数的value
Layer.prototype.generateRegexp = function () {
    if (this.pathname.includes(':')) {
        const { keys, regexp } = transPathnameToRegexp(this.pathname)
        this.keys = keys
        this.regexp = regexp
    }
}


// 给Route用的, 匹配method
Layer.prototype.matchMethod = function (req) {
    // 如果是all方法, 直接匹配
    if (this.method === 'all') return true
    // 如果方法一样, 直接匹配
    if (req.method.toLowerCase() === this.method) return true
    return false
}


// 给Router用的, 匹配pathname
// 因为pathname有可能是/user/:id这种动态的, 因此需要进行解析, 给req挂param来供后续使用
Layer.prototype.matchPathname = function (req) {
    const protocol = req.socket.encrypted ? 'https' : 'http'
    const url = new URL(req.url, `${protocol}://${req.headers.host}`)
    const requestPathname = url.pathname

    // 处理动态路由的匹配，顺便把key/value挂到req上
    if (this.keys && this.regexp) {
        const matchObj = requestPathname.match(this.regexp)
        if (!matchObj) return false
        const params = this.keys.reduce((memo, curValue, index) => {
            memo[curValue] = matchObj[index + 1]
            return memo
        }, {})

        // req.params的意思是：这一层匹配到的参数值
        // 因此写在Layer处，每次匹配pathname都需要重新赋值
        req.params = params
        return true
    }

    // 处理静态路由:
    if (this.end) {
        // 需要全量匹配（路由中间件）
        return requestPathname === this.pathname
    } else {
        // 只需要匹配前缀(普通中间件)
        if (this.pathname === '/') return true
        if (requestPathname.startsWith(this.pathname)) return true
        return false
    }
}


module.exports = Layer

