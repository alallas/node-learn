// cookie的属性：
// key/value
// domain：针对哪个域名生效，如果配的是父域名，那么访问父域名下的任意子域名都可以用上
// path：针对什么路径可以用上这个cookie，默认是/，任意域名都能用上
// expires/max-age：存活时间（expires是绝对时间，max-age是相对时间）
// httpOnly：浏览器能否通过document.cookie来获取cookie
// secure：只允许在请求https的时候携带上cookie
// SameSite：跨站请求不携带上cookie

const crypto = require('crypto')
const querystring = require('querystring')

function sign(value, signKey) {
    return crypto.createHmac('sha256', signKey).update(value).digest('base64url')
}

function varifySign(rawKeyValue, signKey, signedValue) {
    if (typeof signedValue !== 'string') return false
    const reSignValue = sign(rawKeyValue, signKey)
    // Q: 这里为啥不直接reSignValue === signedValue？
    // A: 因为直接比较每个字节，随着字节长度越长，耗的时间越来越多，攻击者可以枚举所有字符，请求时间耗时越长，这个字符越对
    return reSignValue.length === signedValue.length &&
        crypto.timingSafeEqual(Buffer.from(reSignValue), Buffer.from(signedValue))
}

// 设置cookie
// 我想让外部这么使用：一个函数调用即写一个cookie
// 因此返回一个函数，内部引用一个闭包来累积多次调用函数的值
function generateSetCookie(resToClient, signKey) {
    const allCookieList = []
    return (key, value, options = {}) => {
        const cookie = []
        const rawKeyValue = `${key}=${value}`

        cookie.push(rawKeyValue)

        if (options.domain) {
            cookie.push(`domain=${options.domain}`)
        }
        if (options.path) {
            cookie.push(`path=${options.path}`)
        }
        if (options.maxAge) {
            cookie.push(`max-age=${options.maxAge}`)
        }
        if (options.httpOnly) {
            cookie.push(`httpOnly=${options.httpOnly}`)
        }
        // 签名的本质是：
        // 服务器给这个cookie加密，随着响应头发送给浏览器，
        // 之后浏览器在下一次请求会携带cookie，服务器不能全权接受，需要自己加密一次后进行对比看是否可以接受
        // 目的是防止浏览器自己改cookie
        if (options.signed) {
            allCookieList.push(`${key}.sig=${sign(rawKeyValue, signKey)}`)
        }

        // 每执行一个cookie，都往总数组里push，最后一个cookie执行的时候，setHeader用最全的cookieList把之前的都覆盖了
        allCookieList.push(`${cookie.join('; ')}`)
        resToClient.setHeader('Set-cookie', allCookieList) // 支持传入数组
    }
}

// 获取某个cookie
// 如果这个cookie被加密了，那么获取不到
function getCookie(key, reqFromClient, options = {}) {
    const cookies = reqFromClient.headers['cookie']
    const cookiesObj = querystring.parse(cookies, '; ', '=')

    const rawCookie = cookiesObj[key]
    if (!rawCookie) return null

    if (options.signed && options.signKey) {
        if (varifySign(`${key}=${rawCookie}`, options.signKey, cookiesObj[key + '.sig'])) {
            return rawCookie
        } else {
            return null
        }
    }

    return rawCookie || null
}


// 设置session
function setSession(session, id, date) {
    if (session[id]) {
        // 更新数据的存储
        session[id].expiresAt = date
    } else {
        // 没有存储过数据说明是新建一个存储
        session[id] = { expiresAt: date, id: id }
    }
}


module.exports = {
    generateSetCookie,
    getCookie,
    setSession
}

