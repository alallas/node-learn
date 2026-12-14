const http = require('http')
const FileService = require('./service/fileService.js')
const ArticleService = require('./service/articleService.js')
const AuthService = require('./service/authService.js')
const { sendErrorToClient, sendDataToClient } = require('./utils/netUtil.js')
const { parseRequestParam, findContentTypeStrategy } = require('./middleware/parseRequestParam.js')
const cors = require('./middleware/cors.js')
const { generateSetCookie } = require('./utils/cookie.js')
const createAuthMiddleware = require('./middleware/auth.js')

class backendServer {
    constructor(options) {
        this.port = options.port

        // 服务层
        this.fileService = new FileService()
        this.articleService = new ArticleService()
        this.authService = new AuthService()

        // 中间件
        this.authMiddleware = createAuthMiddleware(this.authService)
    }

    // 给浏览器setCookie用，其他服务端(非浏览器或静态服务器)不需要调用这个接口
    handleSetAuthCookie(_, reqFromClient, resToSentClient) {
        const { isNew, toSetCookies } = this.authService.ensureCookie(reqFromClient.headers['cookie'], this.sessions, this.signKey)

        // 没有cookie才走下面的签发流程
        if (isNew && toSetCookies.length) {
            const setCookie = generateSetCookie(resToSentClient, this.authService.signKey)
            toSetCookies.forEach((cookie) => {
                // 给响应头设置cookie
                setCookie(cookie.key, cookie.value, cookie.options)
            })
        }

        // 种cookie的接口也需要给一个反馈
        sendDataToClient(resToSentClient, { auth: true })
    }

    // 获取文件信息或文件列表
    handleGetFileInfo(reqParam, _, resToSentClient) {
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
    async handleCreateUploadKey(reqParam, _, resToSentClient) {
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
    async handleCreateArticle(reqParam, _, resToSentClient) {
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

    routes = {
        '/getAuthCookie': {
            handler: this.handleSetAuthCookie,
            auth: false
        },
        '/getFileInfo': {
            handler: this.handleGetFileInfo,
            auth: true
        },
        '/getUploadKey': {
            handler: this.handleCreateUploadKey,
            auth: false
        },
        '/createArticle': {
            handler: this.handleCreateArticle,
            auth: false
        },
    }

    async handleRequest(reqFromClient, resToSentClient) {
        try {
            // 【中间件1】：处理跨域和预检请求
            cors(reqFromClient, resToSentClient)
            if (reqFromClient.method === 'OPTIONS') return resToSentClient.end()

            // 【中间件2】：处理请求参数
            const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)
            const reqParam = await this.parseAndSerializeRequestParam(reqFromClient)

            // 根据路由分发
            // Q: 这样写有啥好处，怎么想的？
            // A: 1、策略模式，需要加路由直接在对象里面加一个键值对。
            //    2、有些路由要鉴权，有些不用鉴权，用一个标识来区分，拿到策略之后通过标识来执行鉴权中间件
            //    3、this.authMiddleware写成中间件的格式，next就是真正执行业务函数，内部鉴权通过之后才会调用
            const targetRoute = this.routes[url.pathname]
            if (!targetRoute) return sendErrorToClient(resToSentClient, '接口找不到')
            const runHandler = () => targetRoute.handler.call(this, reqParam, reqFromClient, resToSentClient)

            // 【中间件3】：校验cookie
            // 
            if (targetRoute.auth) {
                this.authMiddleware(reqFromClient, resToSentClient, runHandler)
            } else {
                runHandler()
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
