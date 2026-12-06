const http = require('http')

class backendServer {
    constructor(options) {
        this.port = options.port
    }
    handleRequest(reqFromClient, resToSentClient) {
        const url = new URL(reqFromClient.url)
        console.log('后端服务器--', url)
        // /getFileInfo
    }
    start() {
        const server = http.createServer(this.handleRequest.bind(this))
        server.listen(this.port, () => {
            console.log('后端服务器启动成功：', this.port)
        })
    }
}

module.exports = backendServer
