const http = require('http')
const crypto = require('crypto')
const mime = require('mime')
const FileData = require('./findFileData.js')
const ArticleData = require('./findArticleData.js')
const { findContentTypeStrategy, sendErrorToClient, sendDataToClient } = require('./utils/netUtil.js')
const parseRequestParam = require('./utils/parseRequestParam.js')
const cors = require('./utils/cors.js')
const { getMetaDataByKey } = require('./utils/api.js')
const { generateSetCookie, setSession, getCookie } = require('./utils/cookie.js')

class backendServer {
    constructor(options) {
        this.port = options.port
        this.fileData = new FileData()
        this.articleData = new ArticleData()
        // session本质上是一个对象（或数据库），键值对存储数据，key是给浏览器种的cookie值
        this.sessions = {}
        // 用于给cookie加密
        this.signKey = 'zyl'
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

    // 给浏览器setCookie用，其他服务端(非浏览器或静态服务器)不需要调用这个接口
    handleSetAuthCookie(reqFromClient, resToSentClient) {
        // 如果已经有cookie就不再继续签发了
        if (this.checkCookie(reqFromClient)) return sendDataToClient(resToSentClient, { auth: true })

        // 没有cookie才走下面的签发流程
        const setCookie = generateSetCookie(resToSentClient, this.signKey)
        // 1、普通的cookie
        setCookie('name', 'zhangsan', { maxAge: 20 })
        // 2、安全的cookie
        setCookie('pwd', '123', { httpOnly: true, signed: true, maxAge: 120000 })
        // 2、更安全的cookie（发送的cookie不是敏感的数据，只是一个id，把id和对应的敏感数据放入session存储）
        // 后续校验的时候，拿到cookie的id，找到session里面对应的值进行校验就行
        const userId = crypto.randomUUID()
        const maxAge_ms = 120000000
        setSession(this.sessions, userId, Date.now() + (maxAge_ms))
        setCookie('userId', userId, { httpOnly: true, signed: true, maxAge: maxAge_ms / 1000 })

        // 种cookie的接口也需要给一个反馈
        sendDataToClient(resToSentClient, { auth: true })
    }

    // 检查cookie是否正确
    checkCookie(reqFromClient) {
        // 1、看能不能拿到这个cookie
        const cookie = getCookie('userId', reqFromClient, { signKey: this.signKey, signed: true })
        if (!cookie) return false

        // 2、看sessions里面有没有这个id对应的值
        const session = this.sessions[cookie]
        if (!session) return false

        // 3、看是否过期
        if (Date.now() > session.expiresAt) {
            delete this.sessions[cookie]
            return false
        }

        // 4、放到本次请求对象上，后续业务用
        reqFromClient.userId = session.id
        return true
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
            console.error(err)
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
            const { data: fileMetaData } = await getMetaDataByKey({ key: articleKey })
            const file = this.fileData.findFileByS3Key(articleKey)
            await this.fileData.modifyData({ id: file.id, updatedAt: fileMetaData.mtime, size: fileMetaData.size, hash: fileMetaData.hash, status: 'confirmed' })

            // 把表单数据存入数据库
            this.articleData.addData({ articleDiscipline, articleCoreContent, id: file.id })

            // 返回数据
            sendDataToClient(resToSentClient, { articleDiscipline, articleCoreContent, articleName: file.name })
        } catch (err) {
            console.error(err)
            sendErrorToClient(resToSentClient, err.message)
        }
    }

    // 解析请求参数
    async parseAndSerializeRequestParam(reqFromClient) {
        if (reqFromClient.method !== 'GET') {
            const data = await parseRequestParam(reqFromClient)
            // 按照请求头的类型解析参数，把参数解析成对象（如果是表格或url的参数形式，也把他们解析成对象）
            const typeStrategy = findContentTypeStrategy(reqFromClient.headers)
            return typeStrategy.deserialization(data, reqFromClient.headers)
        }
        return null
    }

    async handleRequest(reqFromClient, resToSentClient) {
        try {
            // 处理跨域和预检请求
            cors(reqFromClient, resToSentClient)
            if (reqFromClient.method === 'OPTIONS') return resToSentClient.end()

            // 处理请求参数
            const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)
            const reqParam = await this.parseAndSerializeRequestParam(reqFromClient)

            // 根据路由分发
            if (url.pathname === '/getAuthCookie') {
                this.handleSetAuthCookie(reqFromClient, resToSentClient)
            } else if (url.pathname === '/getFileInfo') {
                // 只有这个接口需要校验cookie
                if (!this.checkCookie(reqFromClient)) return sendErrorToClient(resToSentClient, '鉴权失败', 403)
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
