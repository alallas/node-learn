const context = {}

// 上下文的五个重要属性都在koa类里面被赋予好了
// 这里只是展开对ctx.response.xx/ctx.request.xx方法的代理，使得可以通过ctx.xx直接访问

// 外部调用的时候是用ctx.xx，因此这里写的所有this都是指的ctx本身
// 而ctx上已经挂了ctx.response/ctx.request，因此可以基于此对ctx做属性代理


// 1、旧版本方法
// 代理属性的get方法
function defineGetter(firstProperty, key) {
    context.__defineGetter__(key, function () {
        return this[firstProperty][key]
    })
}

// 代理属性的set方法
// 【注意改值会把ctx.response/request.xx的值也改掉】
function defineSetter(firstProperty, key) {
    context.__defineSetter__(key, function (value) {
        this[firstProperty][key] = value
    })
}

// defineGetter('request', 'url')
// defineGetter('request', 'pathname')
// defineGetter('response', 'body')
// defineSetter('response', 'body')


// 2、新版方法
// 定义属性：使用defineProperty，get和set同时写
function defineGetterAndSetter(firstProperty, key) {
    Object.defineProperty(context, key, {
        get() { return this[firstProperty][key] },
        set(value) { this[firstProperty][key] = value },
        enumerable: true,
        configurable: true
    })
}

// 定义方法
function defineFunc(firstProperty, key) {
    context[key] = function(...args) {
        return this[firstProperty][key](...args)
    }
}


defineGetterAndSetter('request', 'url')
defineGetterAndSetter('request', 'pathname')
defineGetterAndSetter('request', 'method')
defineGetterAndSetter('response', 'body')

defineFunc('response', 'set')


module.exports = context