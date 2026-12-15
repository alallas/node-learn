function reqBodyParser() {
    return async (ctx, next) => {
        // 用promise来收集请求参数
        ctx.request.body = await new Promise((resolve, reject) => {
            const chunkList = []
            ctx.req.on('data', (buf) => chunkList.push(buf))
            ctx.req.on('end', () => {
                const data = Buffer.concat(chunkList).toString()
                resolve(data)
            })
            ctx.req.on('error', (err) => reject(err))
        })
        // 把请求参数放在ctx.request.body，后续可以直接取用
        await next()

        // 【注意】这里不能try/catch并且在catch里面写next，否则：
        // 如果next本身抛出错误，catch捕获会继续调用next，相当于一个中间件调用了两次next
        // 里面报错继续往上抛就行, koa类里面的catch会处理
    }
}

module.exports = reqBodyParser
