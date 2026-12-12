// 外部调用的时候是用ctx.response，因此这里写的所有this都是指的ctx.response
// 而ctx.response已经有了原生的res，因此这里可以用this.res拿到原生的
const response = {
    _body: null,
    get body() {
        return this._body
    },
    set body(value) {
        // koa框架下用户调用了ctx.body = xxx，说明就是res.end()请求成功了
        this.res.statusCode = 200
        this._body = value
    },
    set(key, value) {
        this.res.setHeader(key, value)
    }
}


module.exports = response