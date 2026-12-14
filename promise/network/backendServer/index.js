const http = require('http')
const crypto = require('crypto')
const FileService = require('./service/fileService.js')
const ArticleService = require('./service/articleService.js')
const { findContentTypeStrategy, sendErrorToClient, sendDataToClient } = require('./utils/netUtil.js')
const parseRequestParam = require('./utils/parseRequestParam.js')
const cors = require('./middleware/cors.js')
const { generateSetCookie, setSession, getCookie } = require('./utils/cookie.js')

class backendServer {
    constructor(options) {
        this.port = options.port
        this.fileService = new FileService()
        this.articleService = new ArticleService()
        // session本质上是一个对象（或数据库），键值对存储数据，key是给浏览器种的cookie值
        this.sessions = {}
        // 用于给cookie加密
        this.signKey = 'zyl'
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
            const { id, getFirstParent } = reqParam
            // 返回：{code: xx, data: {id, name, s3Key, mimeType, hash, updatedAt, isDir, children:[{id, name, isDir}]}, error: null}
            const file = this.fileService.getFiles(id, getFirstParent)
            sendDataToClient(resToSentClient, file)
        } catch (err) {
            console.error(err)
            sendErrorToClient(resToSentClient, err.message)
        }
    }

    // 预签名创造一个s3Key
    async handleCreateUploadKey(reqParam, resToSentClient) {
        try {
            const { name, size } = reqParam
            const responseData = await this.fileService.getUploadKey(name, size)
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
            const responseData = await this.articleService.createArticle(articleDiscipline, articleCoreContent, articleKey)
            sendDataToClient(resToSentClient, responseData)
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
