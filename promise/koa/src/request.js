// 外部调用的时候是用ctx.request，因此这里写的所有this都是指的ctx.request
// 而ctx.request已经有了原生的req，因此这里可以用this.req拿到原生的
const request = {
    get url() {
        return this.req.url
    },
    get pathname() {
        const protocol = this.req.socket.encrypted ? 'https' : 'http'
        const url = new URL(this.req.url, `${protocol}://${this.req.headers.host}`)
        return url.pathname
    },
    get method() {
        return this.req.method
    }
}


module.exports = request