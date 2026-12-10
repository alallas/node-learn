const http = require('http')
const crypto = require('crypto')
const mime = require('mime')
const FileData = require('./findFileData.js')
const ArticleData = require('./findArticleData.js')
const { findContentTypeStrategy, sendErrorToClient, sendDataToClient } = require('./utils/netUtil.js')
const parseRequestParam = require('./utils/parseRequestParam.js')
const cors = require('./utils/cors.js')
const { fetchGetJson } = require('./utils/fetch.js')

class backendServer {
    constructor(options) {
        this.port = options.port
        this.fileData = new FileData()
        this.articleData = new ArticleData()
    }

    // 统一返回的文件数据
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

    // 获取文件信息或文件列表
    handleGetFileInfo(reqParam, resToSentClient) {
        try {
            const id = reqParam.id
            const getFirstParent = reqParam.getFirstParent

            // （1）如果有id就找到文件或文件夹子元素返回
            // {code: xx, data: {id, name, s3Key, mimeType, hash, updatedAt, isDir, children:[{id, name, isDir}]}, error: null}
            if (id !== null && id !== undefined) {
                // 用id找到文件findFileById之后, 看文件的属性的isDir, 是文件就直接构造数据返回, 不是文件就继续调用findChildrenById
                const targetFile = this.fileData.findFileById(id)
                if (!targetFile) {
                    return sendErrorToClient(resToSentClient, 'id无效，找不到文件')
                }
                // 如果是文件，就返回{id, name, s3Key, mimeType, isDir, children:null}
                if (!targetFile.isDir) {
                    return sendDataToClient(resToSentClient, this.formatPayload(targetFile))
                }
                // 如果是文件夹，就返回{id, name, s3Key, mimeType, isDir, children:[{id, name, isDir}]}
                const children = this.fileData.findChildrenById(id)
                if (!children) {
                    return sendErrorToClient(resToSentClient, '文件夹数据有误')
                }
                sendDataToClient(resToSentClient, this.formatPayload(targetFile, children))

            } else if (getFirstParent) {
                // （2）如果要获取顶层的文件夹，使用findFirstParentFiles
                const parent = this.fileData.findFirstParentFile()
                if (!parent) {
                    return sendErrorToClient(resToSentClient, '顶层文件夹有误')
                }
                sendDataToClient(resToSentClient, this.formatPayload(null, parent))

            } else {
                // （3）什么条件都不满足
                sendErrorToClient(resToSentClient, '传参有误')
            }
        } catch (err) {
            sendErrorToClient(resToSentClient, err.message)
        }
    }

    // 预签名创造一个s3Key
    async handleCreateUploadKey(reqParam, resToSentClient) {
        try {
            const s3Key = crypto.randomUUID()
            const { name, size } = reqParam
            const id = Math.round(Math.random() * 100000)
            await this.fileData.addData({
                "id": `uuid-${id}`,
                "name": name,
                "parentId": null,
                "isDir": false,
                "s3Key": s3Key,
                "mimeType": mime.getType(name) || null,
                "size": size,
                "hash": null,
                "status": "pending",
                "createdAt": null,
                "updatedAt": null
            })
            const responseData = { s3Key, uploadUrl: `http://localhost:3002/upload?key=${s3Key}` }
            sendDataToClient(resToSentClient, responseData)
        } catch (err) {
            console.error(err)
            sendErrorToClient(resToSentClient, err.message)
        }
    }

    // 创造一条文章数据
    async handleCreateArticle(reqParam, resToSentClient) {
        try {
            const { articleDiscipline, articleCoreContent, articleKey } = reqParam

            // 先去向s3求证：文件是否确实上传了，且拿回hash/mtime/size存在自己的数据库
            const { data: fileMetaData } = await fetchGetJson('http://localhost:3002/getMetaDataByKey?key=' + articleKey)
            const file = this.fileData.findFileByS3Key(articleKey)
            await this.fileData.modifyData({ id: file.id, updatedAt: fileMetaData.mtime, size: fileMetaData.size, hash: fileMetaData.hash, status: 'confirmed' })

            // 把表单数据存入数据库
            this.articleData.addData({ articleDiscipline, articleCoreContent, id: file.id })

            // 返回数据
            sendDataToClient(resToSentClient, {articleDiscipline, articleCoreContent, articleName: file.name})
        } catch (err) {
            console.error(err)
            sendErrorToClient(resToSentClient, err.message)
        }
    }

    async handleRequest(reqFromClient, resToSentClient) {
        try {
            // 处理跨域和预检请求
            cors(reqFromClient, resToSentClient)
            if (reqFromClient.method === 'OPTIONS') return resToSentClient.end()

            // 处理请求参数
            const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)
            const data = await parseRequestParam(reqFromClient)
            // 按照请求头的类型解析参数，把参数解析成对象（如果是表格或url的参数形式，也把他们解析成对象）
            const typeStrategy = findContentTypeStrategy(reqFromClient.headers)
            const reqParam = typeStrategy.deserialization(data, reqFromClient.headers)

            // 根据路由分发
            if (url.pathname === '/getFileInfo') {
                this.handleGetFileInfo(reqParam, resToSentClient)
            } else if (url.pathname === '/getUploadKey') {
                this.handleCreateUploadKey(reqParam, resToSentClient)
            } else if (url.pathname === '/createArticle') {
                this.handleCreateArticle(reqParam, resToSentClient)
            }

        } catch (err) {
            console.error(err)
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
