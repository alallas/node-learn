const http = require('http')
const Data = require('./findData.js')
const { CONTENT_TYPE_STRATEGY_DE, CONTENT_TYPE_STRATEGY } = require('./utils/contentTypeStrategy.js')

class backendServer {
    constructor(options) {
        this.port = options.port
        this.data = new Data()
    }

    findContentTypeStrategy(headers) {
        const contentTypeOfParam = headers['content-type']
        return CONTENT_TYPE_STRATEGY_DE[contentTypeOfParam]
    }

    sendDataToClient(resToSentClient, payload, typeStrategy) {
        if (!typeStrategy) {
            const data = CONTENT_TYPE_STRATEGY['json'].serialization(payload)
            resToSentClient.setHeader('Content-Type', CONTENT_TYPE_STRATEGY['json'].contentType)
            resToSentClient.end(data)
            return
        }
        const data = typeStrategy.serialization(payload)
        resToSentClient.setHeader('Content-Type', typeStrategy.contentType)
        resToSentClient.end(data)
    }

    sentErrorToClient(resToSentClient) {
        resToSentClient.statusCode = 404
        resToSentClient.end('没有找到')
    }

    handleRequest(reqFromClient, resToSentClient) {
        const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)
        console.log('后端服务器--', url)
        if (url.pathname === '/getFileInfo') {
            console.log('=====!!=====')
            const chunkList = []
            reqFromClient.on('data', (buf) => { chunkList.push(buf) })
            reqFromClient.on('end', async () => {
                try {
                    const typeStrategy = this.findContentTypeStrategy(reqFromClient.headers)
                    const id = typeStrategy.deserialization(Buffer.concat(chunkList).toString()).id
                    console.log('后端服务（（（（器=====', typeStrategy, id)

                    // 如果有id就找到文件或文件夹子元素返回
                    // {code: xx, data: {id, name, s3Key, mimeType, isDir, children:[{id, name, isDir}]}, error: null}
                    if (id !== null && id !== undefined) {
                        // 用id找到文件findFileById之后, 看文件的属性的isDir, 是文件就直接构造数据返回, 不是文件就继续调用findChildrenById
                        const targetFile = await this.data.findFileById(id)
                        if (!targetFile) {
                            return this.sentErrorToClient(resToSentClient)
                        }
                        // 如果是文件，就返回{id, name, s3Key, mimeType, isDir, children:null}
                        if (!targetFile.isDir) {
                            return this.sendDataToClient(resToSentClient, { id: targetFile.id, name: targetFile.name, s3Key: targetFile.s3Key, mimeType: targetFile.mimeType, isDir: targetFile.isDir, children: null }, typeStrategy)
                        }
                        // 如果是文件夹，就返回{id, name, s3Key, mimeType, isDir, children:[{id, name, isDir}]}
                        const children = await this.data.findChildrenById(id)
                        if (!children) {
                            return this.sentErrorToClient(resToSentClient)
                        }
                        this.sendDataToClient(resToSentClient, { id: targetFile.id, name: targetFile.name, s3Key: targetFile.s3Key, mimeType: targetFile.mimeType, isDir: targetFile.isDir, children: children.map(i => ({ id: i.id, name: i.name, isDir: i.isDir })) }, typeStrategy)

                    } else {
                        // 没有id就返回顶层的所有文件，使用findFirstParentFiles
                        console.log('====到这里了====')
                        const parent = await this.data.findFirstParentFile()
                        console.log('父层=====', parent)
                        if (!parent) {
                            return this.sentErrorToClient(resToSentClient)
                        }
                        this.sendDataToClient(resToSentClient, { id: null, name: null, s3Key: null, mimeType: null, isDir: null, children: parent.map(i => ({ id: i.id, name: i.name, isDir: i.isDir })) }, typeStrategy)
                    }
                } catch (err) {
                    this.sentErrorToClient(resToSentClient)
                }
            })
            reqFromClient.on('error', (err) => {
                console.log('后端服务器报错了', err)
            })
        }
    }

    start() {
        const server = http.createServer(this.handleRequest.bind(this))
        server.listen(this.port, () => {
            console.log('后端服务器启动成功：', this.port)
        })
    }
}

module.exports = backendServer
