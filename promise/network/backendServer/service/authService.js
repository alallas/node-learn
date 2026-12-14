const { getCookie, setSession } = require('../utils/cookie.js')
const crypto = require('crypto')

class AuthService {
    constructor() {
        // session本质上是一个对象（或数据库），键值对存储数据，key是给浏览器种的cookie值
        this.sessions = {}
        // 用于给cookie加密
        this.signKey = 'zyl'
    }

    // 检查cookie是否正确
    verifyCookie(cookieStr) {
        // 1、看能不能拿到这个cookie
        const cookie = getCookie('userId', cookieStr, { signKey: this.signKey })
        if (!cookie) return null

        // 2、看sessions里面有没有这个id对应的值
        const session = this.sessions[cookie]
        if (!session) return null

        // 3、看是否过期
        if (Date.now() > session.expiresAt) {
            delete this.sessions[cookie]
            return null
        }

        return session.id
    }

    // 保证cookie的派发
    ensureCookie(cookieStr) {
        // 如果已经有cookie就不再继续签发了
        if (this.verifyCookie(cookieStr)) return { isNew: false, toSetCookies: [] }

        // 没有cookie才走下面的签发流程:
        // 更安全的cookie:【发送的cookie不是敏感的数据，只是一个id】
        // 把id和对应的敏感数据放入session存储，后续校验的时候，拿到cookie的id，找到session里面对应的值进行校验就行
        const userId = crypto.randomUUID()
        const maxAge_ms = 120000000
        setSession(this.sessions, userId, Date.now() + (maxAge_ms))

        const toSetCookies = [
            // 1、普通的cookie
            { key: 'name', value: 'zhangsan', options: { maxAge: 20 } },
            // 2、安全的cookie
            { key: 'pwd', value: '123', options: { httpOnly: true, signed: true, maxAge: 120000 } },
            // 3、更安全的cookie
            { key: 'userId', value: userId, options: { httpOnly: true, signed: true, maxAge: maxAge_ms / 1000 } },
        ]
        return { toSetCookies, isNew: true }
    }
}

module.exports = AuthService
