const http = require('http')
const path = require('path')
const fs = require('fs')
const fs_sync = require('fs').promises
const META_DATA = require('./meta.js')
const { CONTENT_TYPE_STRATEGY } = require('./utils/contentTypeStrategy.js')


class S3Server {
    constructor(options) {
        this.port = options.port
        this.fileStorageList = null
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

    async findFilePathByKey(key) {
        if (!key) return null
        if (this.fileStorageList === null) {
            const dirs = await fs_sync.readdir(path.join(__dirname, '/fileStorage'))
            const targetFile = dirs.find(i => path.parse(i).name === key)
            if (targetFile) {
                return path.join(__dirname, '/fileStorage/', targetFile)
            } else {
                return null
            }
        }
    }

    sendErrorToClient(resToSentClient) {
        resToSentClient.statusCode = 404
        resToSentClient.end('没找到文件')
    }

    handleRequest(reqFromClient, resToSentClient) {
        const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)
        const key = url.searchParams.get('key')
        if (key) {
            if (url.pathname === '/getFile') {
                const filePath = this.findFilePathByKey(key)
                fs.createReadStream(filePath).pipe(resToSentClient)

            } else if (url.pathname === '/getMetaDataByKey') {
                const metaData = META_DATA[key]
                this.sendDataToClient(resToSentClient, metaData)

            } else if (url.pathname === '/uploads') {
                const toWritePath = path.join(__dirname, `/fileStorage/${key}`)
                const ws = fs.createWriteStream(toWritePath)
                reqFromClient.pipe(ws)
            }
        } else {
            this.sendErrorToClient(resToSentClient)
        }
    }

    start() {
        const server = http.createServer(this.handleRequest.bind(this))
        server.listen(this.port, () => {
            console.log('s3服务器启动:', this.port)
        })
        server.on('error', (err) => {
            console.log('s3服务器报错：', err)
        })
    }
}

module.exports = S3Server