function loggerForFirstMw() {
    return function (req, res, next) {
        const start = Date.now()
        // 重写res.end方法
        const oldEnd = res.end
        res.end = (...args) => {
            const end = Date.now()
            console.log('请求往返耗时:', end - start)
            oldEnd.apply(res, args)
        }

        next()
    }
}

module.exports = loggerForFirstMw