const http = require('http')
const Data = require('./findData.js')
const { findContentTypeStrategy, sendErrorToClient, sendDataToClient } = require('./utils/netUtil.js')
const parseRequestParam = require('./utils/parseRequestParam.js')

class backendServer {
    constructor(options) {
        this.port = options.port
        this.data = new Data()
    }

    formatPayload(file, children) {
        return {
            id: file ? file.id : null,
            name: file ? file.name : null,
            s3Key: file ? file.s3Key : null,
            mimeType: file ? file.mimeType : null,
            hash: file ? file.hash : null,
            updatedAt: file ? file.updatedAt : null,
            isDir: file ? file.isDir : null,
            children: children ? children.map(i => ({ id: i.id, name: i.name, isDir: i.isDir })) : null
        }
    }

    async handleGetFileInfo(reqParam, resToSentClient, typeStrategy) {
        try {
            const id = reqParam.id
            const getFirstParent = reqParam.getFirstParent

            // （1）如果有id就找到文件或文件夹子元素返回
            // {code: xx, data: {id, name, s3Key, mimeType, hash, updatedAt, isDir, children:[{id, name, isDir}]}, error: null}
            if (id !== null && id !== undefined) {
                // 用id找到文件findFileById之后, 看文件的属性的isDir, 是文件就直接构造数据返回, 不是文件就继续调用findChildrenById
                const targetFile = await this.data.findFileById(id)
                if (!targetFile) {
                    return sendErrorToClient(resToSentClient, 'id无效，找不到文件')
                }
                // 如果是文件，就返回{id, name, s3Key, mimeType, isDir, children:null}
                if (!targetFile.isDir) {
                    return sendDataToClient(resToSentClient, this.formatPayload(targetFile), typeStrategy)
                }
                // 如果是文件夹，就返回{id, name, s3Key, mimeType, isDir, children:[{id, name, isDir}]}
                const children = await this.data.findChildrenById(id)
                if (!children) {
                    return sendErrorToClient(resToSentClient, '文件夹数据有误')
                }
                sendDataToClient(resToSentClient, this.formatPayload(targetFile, children), typeStrategy)

            } else if (getFirstParent) {
                // （2）如果要获取顶层的文件夹，使用findFirstParentFiles
                const parent = await this.data.findFirstParentFile()
                if (!parent) {
                    return sendErrorToClient(resToSentClient, '顶层文件夹有误')
                }
                sendDataToClient(resToSentClient, this.formatPayload(null, parent), typeStrategy)

            } else {
                // （3）什么条件都不满足
                sendErrorToClient(resToSentClient, '传参有误')
            }

        } catch (err) {
            sendErrorToClient(resToSentClient, err.message)
        }
    }

    async handleRequest(reqFromClient, resToSentClient) {
        try {
            // 处理请求参数
            const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)
            const data = await parseRequestParam(reqFromClient)
            const typeStrategy = findContentTypeStrategy(reqFromClient.headers)
            const reqParam = typeStrategy.deserialization(data)

            // 根据路由分发
            if (url.pathname === '/getFileInfo') {
                this.handleGetFileInfo(reqParam, resToSentClient, typeStrategy)
            }
        } catch (err) {
            sendErrorToClient(resToSentClient, err.message)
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
