const http = require('http')
const ejs = require('ejs')
const mime = require('mime')
const zlib = require('zlib')
const fs_sync = require('fs').promises
const fs = require('fs')
const path = require('path')
const createApi = require('./utils/api.js')
const { formatCookie } = require('./utils/cookie.js')
const { errorHtml, templateHtml } = require('./utils/templateHtml.js')
const { sendErrorToClient, sendDataToClient } = require('./utils/netUtil.js')
const forwardStream = require('./utils/forwardStream.js')
const { CONTENT_TYPE_STRATEGY } = require('./utils/contentTypeStrategy.js')


const iframeName = 'viewer'

class staticResourcesServer {
    constructor(options) {
        this.port = options.port
    }

    // 判断是否存在静态资源在服务器里面，且资源是一个文件
    async checkStaticResources(pathname) {
        try {
            const state = await fs_sync.stat(path.join(__dirname, '/public', pathname))
            if (!state.isDirectory()) return true
            return false
        } catch (err) {
            return false
        }
    }

    // 返回静态资源
    async sendStaticResources(resToSentClient, pathname) {
        resToSentClient.setHeader('Content-Type', mime.getType(pathname) + ';charset=utf-8')
        fs.createReadStream(path.join(__dirname, '/public', pathname)).pipe(resToSentClient)
    }

    // 返回首页html
    async sendHomePage(resToSentClient, api) {
        try {
            const { code, data } = await api.getFileInfo({ id: null, getFirstParent: true })
            if (code !== 200) {
                // 如果出错了，返回出错的html
                this.sendErrorHtml(resToSentClient)
            } else if (data && data.children) {
                // （2）如果是文件夹，直接用列表数据渲染html
                this.sendDirectoryHtml(resToSentClient, data)
            }
        } catch (err) {
            console.error('静态服务器返回home页报错：', err)
            sendErrorToClient(resToSentClient, err.message)
        }
    }

    // 处理文件系统的渲染逻辑
    async handleFileSystemResponse(reqFromClient, resToSentClient, api, idInUrl) {
        // 向后端服务器请求文件信息-》如果是文件夹就直接返回html渲染/如果是文件就向s3服务器发起请求
        // 这个请求约定的出参的格式是, {code: xx, data: {id, name, s3Key, mimeType, hash, updatedAt, isDir, children:[{id, name, isDir}]}, error: null}
        try {
            const { code, data } = await api.getFileInfo({ id: idInUrl, getFirstParent: null })
            if (code !== 200) {
                // （1）如果出错了，返回出错的html
                this.sendErrorHtml(resToSentClient)

            } else if (data && data.isDir) {
                // （2）如果是文件夹，直接用列表数据渲染html
                this.sendDirectoryHtml(resToSentClient, data)

            } else if (data && !data.isDir && data.s3Key) {
                // （3）如果是文件，再次向s3请求文件二进制
                this.handleFileStream(reqFromClient, resToSentClient, data)

            }
        } catch (err) {
            console.error('静态服务器处理文件系统报错：', err)
            sendErrorToClient(resToSentClient, err.message)
        }
    }

    // （1）返回出错的html
    async sendErrorHtml(resToSentClient) {
        const errorContent = await ejs.render(errorHtml)
        sendDataToClient(resToSentClient, errorContent, CONTENT_TYPE_STRATEGY['html'])
    }

    // （2）返回文件列表的html
    async sendDirectoryHtml(resToSentClient, data) {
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
        sendDataToClient(resToSentClient, templateContent, CONTENT_TYPE_STRATEGY['html'])
    }

    // （3）返回文件
    handleFileStream(reqFromClient, resToSentClient, fileData) {
        // 是老文件，直接走缓存
        if (this.shouldCache(reqFromClient, fileData)) {
            return this.send304(resToSentClient)
        }
        // 是新文件，设置缓存头
        this.setCacheHeaders(resToSentClient, fileData)

        // 判断是否需要压缩
        let compressStream
        const compressEncoding = this.shouldCompress(reqFromClient, fileData.mimeType)
        if (compressEncoding) {
            compressStream = this.createCompressStream(compressEncoding)
        }

        // 发送文件流
        this.sendFileStream(reqFromClient, resToSentClient, fileData, compressStream, compressEncoding)
    }

    // 发送文件流
    async sendFileStream(reqFromClient, resToSentClient, fileData, compressStream, compressEncoding) {
        try {
            // 得到一个可读流
            const resFromS3 = await forwardStream(`http://localhost:3002/getFile?key=${encodeURIComponent(fileData.s3Key)}`, reqFromClient, resToSentClient)
            if (resFromS3) {
                // 1、设置请求头
                resToSentClient.setHeader('Content-Type', fileData.mimeType)
                // Q：Vary响应头是干嘛的？
                // A：告诉缓存"除了看网址，还要看哪个条件来区分版本"，
                //    场景出现在：支持gzip的浏览器拿到数据，会缓存起来。后续不支持gzip的浏览器去缓存拿数据还是这份压缩后的版本，不对！
                resToSentClient.setHeader('Vary', 'Accept-Encoding')

                // 2、读取s3的数据，把数据喂给客户端（可写流）
                if (compressStream && compressEncoding) {
                    // 支持压缩的需要把压缩流放入中间
                    resToSentClient.setHeader('Content-Encoding', compressEncoding)
                    resFromS3.pipe(compressStream).pipe(resToSentClient)
                } else {
                    resFromS3.pipe(resToSentClient)
                }
            }
        } catch (err) {
            console.error('向s3转发流失败：', err)
        }
    }

    // 请求一个种cookie的接口
    async checkAuth(reqFromClient, resToSentClient, api) {
        try {
            // 请求服务器的种cookie的接口
            const { data, headers } = await api.getAuthCookie()

            // 【set-cookie的header透传在这里！】
            if (headers['set-cookie']) {
                // 后端服务器的响应头有Set-Cookie，在中间层服务器这里把她透传给浏览器
                resToSentClient.setHeader('Set-Cookie', headers['set-cookie'])
                // 同时立刻把当前请求的headers的cookie改了，这样后续继续调用其他接口能够拿到最新的cookie请求头
                // （因为整个请求没到浏览器，浏览器就不会改请求头，这里是在模仿浏览器已经设置好了cookie并随请求发送）
                reqFromClient.headers.cookie = formatCookie(headers['set-cookie'])
            }

            // data是{auth: true}，不需要判断code，fetchGetJson里面已经判断好了
            return data.auth || false
        } catch (err) {
            console.error(err)
            return false
        }
    }

    // 判断是否需要缓存文件
    shouldCache(reqFromClient, fileData) {
        const newETag = fileData.hash
        const newModified = fileData.updatedAt

        const lastETag = reqFromClient.headers['if-none-match']
        const lastModified = reqFromClient.headers['if-modified-since']

        // 首先判断时间，一般而言修改过的文件就是有变化的，不能缓存
        if (newModified !== lastModified) {
            return false
        }
        // 普遍的哈希不是针对全文件做的，可能会不准，作为第二判断条件
        if (newETag !== lastETag) {
            return false
        }
        return true
    }

    // 走缓存路线
    send304(resToSentClient) {
        // 数据没变化，直接缓存
        resToSentClient.statusCode = 304
        resToSentClient.end()
    }

    // 设置缓存头
    setCacheHeaders(resToSentClient, fileData) {
        try {
            // （0）注意
            // 一个域名对应一个缓存区

            // （1）强制缓存
            // max-age=10：表示10秒内不向服务器发起请求，10后才可以向服务器发起请求
            // no-cache：表示不要去缓存拿数据，每次都向服务器发起请求，但是每次请求回来的数据会存在浏览器缓存内（浏览器会判断是把数据存在内存还是磁盘）
            // no-store：表示不要去缓存拿数据，每次都向服务器发起请求，每次请求回来的数据不会存在浏览器缓存内
            resToSentClient.setHeader('Cache-Control', 'max-age=10') // 相对时间
            resToSentClient.setHeader('Expires', new Date(Date.now() + 10 * 1000).toGMTString()) // 绝对时间（HTTP/1.0的产物，新浏览器不用）

            // （2）协商缓存
            // 服务器给浏览器返回的响应头带上【最后修改时间】和【文件哈希】
            // 每次浏览器向服务器请求，都会带上两个请求头，描述上一次拿到的时间和哈希值
            // 服务器会将实际信息和请求头信息做对比：
            //      如果不一致，就返回新的文件给浏览器且更新响应头，
            //      如果一致，直接返回304，浏览器会去自己的缓存区找文件

            // 每次数据有新变化都会重新发送两个响应头
            resToSentClient.setHeader('ETag', fileData.hash)
            resToSentClient.setHeader('Last-Modified', fileData.updatedAt)

            // （3）协商缓存可以和强制缓存一起使用。以此为例：
            // 在10s内，浏览器会直接从缓存内拿数据，
            // 10s后，浏览器向服务器发起请求，服务器对两个响应头做判断，要么返回新的文件，要么返回304让浏览器继续从缓存里面拿数据
            // 接着进入下一个10s的强制缓存周期
        } catch (err) {
            console.error('静态资源服务器在设置缓存的过程中报错：', err)
        }
    }

    // 判断是否需要压缩
    shouldCompress(reqFromClient, mimeType) {
        if (['zip', 'jpg'].some(i => mime.getExtension(mimeType).includes(i))) return false
        const acceptEncoding = reqFromClient.headers['accept-encoding']
        if (!acceptEncoding) return false
        if (acceptEncoding.includes('gzip')) {
            return 'gzip'
        } else if (acceptEncoding.includes('deflate')) {
            return 'deflate'
        }
        return false
    }

    // 创建压缩流
    createCompressStream(encoding) {
        switch (encoding) {
            case 'gzip':
                return zlib.createGzip()
            case 'deflate':
                return zlib.createDeflate()
        }
    }

    // 请求到来时执行的回调函数如下
    async handleRequest(reqFromClient, resToSentClient) {
        // 解析请求路径
        const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)

        // ===============1、处理静态资源===============
        const hasStaticResources = await this.checkStaticResources(url.pathname)
        if (hasStaticResources) {
            return this.sendStaticResources(resToSentClient, url.pathname)
        }


        // ===============2、中间层服务器，类似ssr的服务器===============
        // 【cookie的header透传在这里！】先把注入过cookie的请求api拿到
        const api = createApi(reqFromClient)

        // (1)先调用鉴权接口，如果啥也没有不能访问！
        // 这里的鉴权接口会给浏览器种cookie
        const passAuth = await this.checkAuth(reqFromClient, resToSentClient, api)
        if (!passAuth) {
            return this.sendErrorHtml(resToSentClient)
        }

        // (2)处理文件系统的请求
        const idInUrl = url.searchParams.get('id')
        if (idInUrl) {
            this.handleFileSystemResponse(reqFromClient, resToSentClient, api, idInUrl)
        } else {
            // 如果不是请求静态资源，也没有id，只能猜测是请求主页，返回顶层文件夹
            this.sendHomePage(resToSentClient, api)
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
