const http = require('http')
const ejs = require('ejs')
const { fetchJson } = require('./utils/fetch.js')
const { errorHtml, templateHtml } = require('./utils/templateHtml.js')
const {CONTENT_TYPE_STRATEGY} = require('./utils/contentTypeStrategy.js')

const iframeName = 'viewer'


class staticResourcesServer {

    constructor(options) {
        this.port = options.port
    }

    setResponseContentType(response, type) {
        response.setHeader('Content-Type', CONTENT_TYPE_STRATEGY[type].contentType)
    }

    // 请求到来时执行的回调函数如下
    async handleRequest(reqFromClient, resToSentClient) {
        // 解析请求路径
        const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)
        const idInUrl = url.searchParams.get('id')
        console.log('reqFromClient.url===:', reqFromClient.url)

        // 向后端服务器请求文件信息-》如果是文件夹就直接返回html渲染/如果是文件就向s3服务器发起请求
        // 这个请求约定的出参的格式是, {code: xx, data: {id, name, s3Key, children:[{id, name, isDir}]}, error: null}
        try {
            const { code, data } = await fetchJson('http://localhost:3001/getFileInfo', { id: idInUrl })
            if (code !== 200) {
                // （1）如果出错了，返回出错的html
                const errorContent = await ejs.render(errorHtml)
                this.setResponseContentType(resToSentClient, 'html')
                resToSentClient.end(errorContent)

            } else if (data.isDir || data.children) {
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
                console.log('templateHtml=====', templateHtml)
                // 返回模板
                const templateContent = await ejs.render(templateHtml, templateData)
                this.setResponseContentType(resToSentClient, 'html')
                resToSentClient.end(templateContent)

            } else if (!data.isDir && data.s3Key) {
                // （3）如果是文件，再次向s3请求文件二进制
                const reqISentToS3 = http.request({ port: 3002, hostname: 'localhost', path: `/getFile?key=${encodeURIComponent(data.s3Key)}`, method: 'GET' }, (resFromS3) => {
                    // 如果s3返回不是200，必须通过resume释放掉这个可读流，同时关闭和客户端的连接
                    if (resFromS3.statusCode !== 200) {
                        // Q：这里为啥用resume，不是要丢弃这个数据吗？为啥要“恢复”呢
                        // A：流默认是暂停的（如果没有data监听流默认就是暂停的），resume相当于启动读流（重新调用read方法），这里resume是为了让数据快速流失，从而触发end，从而释放掉这个连接
                        resFromS3.resume()
                        return resToSentClient.destroy()
                    }
                    // 从s3获取的数据喂给客户端
                    resFromS3.pipe(resToSentClient)

                    // s3返回数据出错时，我要告诉客户端，断开和客户端的连接，resToSentClient是可写流，主动断开。resFromS3是可读流，监听错误
                    resFromS3.on('error', () => {
                        resToSentClient.destroy()
                        reqISentToS3.destroy()
                    })
                })

                // 因为是转发场景，因此注意出错时双向断开连接
                // 我向s3请求出错时，我要告诉客户端，断开和客户端的连接：resToSentClient是可写流，主动断开。reqISentToS3是可写流，监听错误
                reqISentToS3.on('error', () => {
                    resToSentClient.destroy()
                })
                // 客户端突然中断时，我要告诉s3，断开和s3的连接：reqISentToS3时可写流，主动断开。reqFromClient是可读流，监听close事件
                reqFromClient.on('close', () => {
                    reqISentToS3.destroy()
                    resToSentClient.destroy()
                })
                // 给s3发送请求
                reqISentToS3.end()
            }
        } catch (err) {
            console.log('静态服务器报错：', err)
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
