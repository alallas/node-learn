
// 目的是把/user/:id/:name转化成 ^\/user\/([^\/]+)\/([^\/]+)$
function transPathnameToRegexp(pathname) {
    const keys = []
    // 先把所有的/转义成\/, 其中字符串里面的\\就是\
    // 然后把:id或:name转化成([^\/\\]+)
    const str = pathname.replace(/\//g, '\\/').replace(/:([^\/\\]+)/g, (_, key) => {
        keys.push(key)
        return '([^\\/]+)'
    })
    return { keys, regexp: new RegExp(`^${str}$`) }
}


module.exports = { transPathnameToRegexp }