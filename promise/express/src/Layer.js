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
// 1. 让/user/:id/:name 转化为 ^\/user\/([^\/]+)\/([^\/]+)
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
// 因为pathname有可能是/user/:id这种动态的, 因此需要进行解析, 并且给req挂param来供后续使用
// 返回值约定：false 或者 { matchedStr: xxx }
Layer.prototype.matchPathname = function (req) {
    const protocol = req.socket.encrypted ? 'https' : 'http'
    const url = new URL(req.url, `${protocol}://${req.headers.host}`)
    const requestPathname = url.pathname

    // 处理动态路由：顺便把key/value挂到req上
    if (this.keys && this.regexp) {
        const matchObj = requestPathname.match(this.regexp)
        if (!matchObj) return false
        const params = this.keys.reduce((memo, curValue, index) => {
            memo[curValue] = matchObj[index + 1]
            return memo
        }, {})

        const matchedStr = matchObj[0]
        const rest = requestPathname.slice(matchedStr.length)

        if (this.end) {
            // 路由中间件：需要全量匹配
            if (rest === '') {
                // req.params的意思是：这一层匹配到的参数值
                // 每一层的url参数有可能不一样，每处理一层就要重新赋值
                req.params = params
                return { matchedStr }
            }
        } else {
            // 普通中间件：只需要匹配前缀
            if (rest === '' || rest[0] === '/') {
                // req.params的意思是：这一层匹配到的参数值
                // 每一层的url参数有可能不一样，每处理一层就要重新赋值
                req.params = params
                return { matchedStr }
            }
        }
        return false
    }

    // 处理静态路由:
    if (this.end) {
        // 路由中间件：需要全量匹配
        const matched = requestPathname === this.pathname
        if (matched) return { matchedStr: this.pathname }
        return false
    } else {
        // 普通中间件：只需要匹配前缀
        // 支持这个写法，/直接放行
        if (this.pathname === '/') return { matchedStr: this.pathname }

        // 防止pathname是/user，但是匹配了/userful的情况
        const rest = requestPathname.slice(this.pathname.length)
        if (rest === '' || rest[0] === '/') return { matchedStr: this.pathname }

        return false
    }
}


module.exports = Layer

