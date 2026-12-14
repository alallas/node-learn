function dealWithCors(reqFromClient, resToSentClient) {
    // 服务器和服务器之间的请求没有跨域这一说，不需要设置这些，并且headers里面也不会有origin的属性
    const origin = reqFromClient.headers.origin
    if (!origin) return

    // 允许哪些域名访问，生产配白名单
    resToSentClient.setHeader('Access-Control-Allow-Origin', origin)

    // 允许哪些请求方法（允许预检请求的OPTIONS方法）
    resToSentClient.setHeader('Access-Control-Allow-Methods', 'GET,PUT,DELETE,POST,OPTIONS')

    // 允许自定义的headers有哪些
    resToSentClient.setHeader('Access-Control-Allow-Headers', 'Content-Type,')

    // 是否接受浏览器请求携带的cookie
    resToSentClient.setHeader('Access-Control-Allow-Credentials', true)

    // Q：什么叫预检请求？
    // A：用户发一个复杂请求（自定义请求头的），
    //    浏览器会先发一个OPTIONS预检请求问服务器（我能不能用xxx从xxx域名访问你？），
    //    服务器返回Access-Control-Allow-*系列头，
    //    浏览器才发真正的请求。

    // 预检请求的缓存有效期，10s内对于复杂请求，让浏览器不要再发预检请求
    resToSentClient.setHeader('Access-Control-Max-Age', 10)
}

module.exports = dealWithCors