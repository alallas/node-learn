

function transPathnameToRegexp(pathname) {
    const keys = []
    // 先把所有的/转义成\/, 其中字符串里面的\\就是\
    // 然后把:id或:name转化成([^\/]+)
    const str = pathname.replace(/\//g, '\\/').replace(/:([^\/]+)/g, (_, key) => {
        keys.push(key)
        return '([^\\/]+)'
    })
    return { keys, regexp: new RegExp(`^${str}$`) }
}

const {regexp} = transPathnameToRegexp('/user/:id/:name')


const m = '/user/123/kimi'.match(regexp)

console.log('mmmmm', m)
