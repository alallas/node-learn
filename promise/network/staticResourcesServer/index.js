const http = require('http')
const ejs = require('ejs')
const mime = require('mime')
const { fetchJson } = require('./utils/fetch.js')
const { errorHtml, templateHtml } = require('./utils/templateHtml.js')
const { sentErrorToClient, sendDataToClient } = require('./utils/netUtil.js')
const { forwardStream, destroyResToSentClient } = require('./utils/forwardStream.js')


const iframeName = 'viewer'

class staticResourcesServer {

    constructor(options) {
        this.port = options.port
    }

    setResponseContentType(response, type) {
        response.setHeader('Content-Type', type)
    }

    // 请求到来时执行的回调函数如下
    async handleRequest(reqFromClient, resToSentClient) {
        // 解析请求路径
        const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)
        const idInUrl = url.searchParams.get('id')
        console.log('reqFromClient.url===:', reqFromClient.url)

        // 向后端服务器请求文件信息-》如果是文件夹就直接返回html渲染/如果是文件就向s3服务器发起请求
        // 这个请求约定的出参的格式是, {code: xx, data: {id, name, s3Key, mimeType, isDir, children:[{id, name, isDir}]}, error: null}
        try {
            const { code, data } = await fetchJson('http://localhost:3001/getFileInfo', { id: idInUrl })
            if (code !== 200) {
                // （1）如果出错了，返回出错的html
                const errorContent = await ejs.render(errorHtml)
                sendDataToClient(resToSentClient, mime.getType('html'), errorContent)

            } else if (data && (data.isDir || data.children)) {
                // （2）如果是文件夹，直接用列表数据渲染html
                // 先构造好模板需要的数据：
                const templateData = {
                    dirs: data.children.map((file) => ({
                        url: `http://localhost:3000?id=${file.id}`,
                        name: file.name,
                        target: file.isDir ? '_top' : iframeName
                    })),
                    iframeName
                }
                // 返回模板
                const templateContent = await ejs.render(templateHtml, templateData)
                sendDataToClient(resToSentClient, mime.getType('html'), templateContent)

            } else if (data && !data.isDir && data.s3Key) {
                // （3）如果是文件，再次向s3请求文件二进制
                try {
                    // 得到一个可读流
                    const resFromS3 = await forwardStream(`http://localhost:3002/getFile?key=${encodeUrlComponent(data.s3Key)}`, reqFromClient)
                    if (resFromS3) {
                        // 设置请求头
                        resToSentClient.setHeader('Content-Type', data.mimeType)
                        // 读取s3的数据，把数据喂给客户端（可写流）
                        resFromS3.pipe(resToSentClient)
                    }
                } catch (err) {
                    // 断开和客户端的连接，有可能的话和客户端进行解释
                    destroyResToSentClient(resToSentClient)
                }
            }
        } catch (err) {
            console.log('静态服务器报错：', err)
            sentErrorToClient(resToSentClient)
        }
    }

    start() {
        // Q：如何让handleRequest函数的this为这个类实例的this，而不是http模块的createServer创建出来的server实例
        // A：需要bind(this)
        const server = http.createServer(this.handleRequest.bind(this))
        server.listen(this.port, () => {
            console.log('静态资源服务器启动成功:', this.port)
        })
        server.on('error', (err) => {
            if (err === 'EADDRINUSE') {
                server.listen(++this.port)
            }
        })
    }
}

module.exports = staticResourcesServer
