const http = require('http')
const path = require('path')
const fs = require('fs')
const fs_sync = require('fs').promises
const mataData = require('./dataBase/meta.json')
const { sendErrorToClient, sendDataToClient } = require('./utils/netUtil.js')


class S3Server {
    constructor(options) {
        this.port = options.port
        this.fileStorageList = null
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

    async handleRequest(reqFromClient, resToSentClient) {
        const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)
        const key = url.searchParams.get('key')
        if (key) {
            if (url.pathname === '/getFile') {
                const filePath = await this.findFilePathByKey(key)
                fs.createReadStream(filePath).pipe(resToSentClient)

            } else if (url.pathname === '/getMetaDataByKey') {
                const meta = mataData[key]
                sendDataToClient(resToSentClient, meta)

            } else if (url.pathname === '/uploads') {
                const toWritePath = path.join(__dirname, `/fileStorage/${key}`)
                const ws = fs.createWriteStream(toWritePath)
                reqFromClient.pipe(ws)
                // 上传过程中，记录mtime，和hash，和size
            }
        } else {
            sendErrorToClient(resToSentClient, '请求路径缺少key参数')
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