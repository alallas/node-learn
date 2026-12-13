const http = require('http')
const path = require('path')
const fs = require('fs')
const fs_sync = require('fs').promises
const crypto = require('crypto')
const stream = require('stream')
const MetaData = require('./findMetaData.js')
const { sendErrorToClient, sendDataToClient } = require('./utils/netUtil.js')
const cors = require('./utils/cors.js')


class S3Server {
    constructor(options) {
        this.port = options.port
        this.fileStorageList = null
        this.metaData = new MetaData()
    }

    // 处理纯文件流式发送
    async handleGetFile(reqFromClient, resToSentClient, key) {
        const filePath = await this.findFilePathByKey(key)
        const rs = fs.createReadStream(filePath)
        rs.pipe(resToSentClient)

        // 【因为是流的转发需要考虑双向断开】：
        this.dealWithStreamError(reqFromClient, resToSentClient, rs)
    }

    // 通过key找到文件路径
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

    // 对于流的转发或接受来说，错误处理需要考虑双向断开
    dealWithStreamError(reqFromClient, resToSentClient, internalStream, toCleanFilePath) {
        // 1、服务器内部的可读/写流出错，需要关闭客户端
        internalStream.on('error', () => sendErrorToClient(resToSentClient, '磁盘操作文件有误'))
        // 2、客户端自动断开，关闭服务器内部的可读/写流
        reqFromClient.on('close', () => {
            if (reqFromClient.complete) return // 如果此时是正常完成请求走close的场景，不触发以下逻辑
            internalStream.destroy(new Error('客户端主动断开'))

            // 如果是可写流，文件写到一半，需要清除这个文件
            if (toCleanFilePath) fs.unlink(toCleanFilePath, () => { console.log('客户端主动断开-清理文件成功') })
        })
        // 3、客户端请求发生错误【不需要关闭流是因为无论如何reqFromClient结束之后都会调用close】
        reqFromClient.on('error', (err) => {
            console.error('客户端请求发生错误', err)
        })
    }

    // 处理文件元数据并发送给请求方
    handleGetMetaDataByKey(resToSentClient, key) {
        const meta = this.metaData.findMetaByKey(key)
        meta ? sendDataToClient(resToSentClient, meta) : sendErrorToClient(resToSentClient)
    }

    // 处理文件上传
    handleUpload(reqFromClient, resToSentClient, key) {
        const toWritePath = path.join(__dirname, `/fileStorage/${key}`)
        const ws = fs.createWriteStream(toWritePath)

        // 上传过程中，记录mtime，和hash，和size
        const meterTransform = this.createMeter()

        // 上传完毕之后，汇总三个值：写入数据库 + 接口返回数据
        ws.on('finish', async () => {
            try {
                const { size, hash } = meterTransform.result()
                const { mtime } = await fs_sync.stat(toWritePath)
                const data = { key, size, hash, mtime }
                await this.metaData.addMetaData(data)
                sendDataToClient(resToSentClient, data)
            } catch (err) {
                console.error(err)
                sendErrorToClient(resToSentClient, '计算文件元数据出错')
            }
        })

        // 文件上传到磁盘
        reqFromClient.pipe(meterTransform).pipe(ws)

        // 【因为是上传文件需要考虑双向断开】：
        this.dealWithStreamError(reqFromClient, resToSentClient, ws, toWritePath)
    }

    // 创建一个transform的流，在上传文件的过程中，把hash和size计算出来，mtime是上传完毕后用fs.stat算
    createMeter() {
        // Q：createHmac和createHash的区别是什么？
        // A：createHmac可以支持第二参数传入密钥，createHash不支持密钥，只由内容决定。
        //    两者的写法一样，都是新建一个hash实例出来之后，随着文件流update文件chunk，最后结束digest想要的编码格式
        const hash = crypto.createHash('sha256')
        let size = 0
        // 1、创造一个transform的实例（写法等同于新建一个myTransform类里面写_transform，这里直接改变Transform父类的transform方法）
        const meter = new stream.Transform({
            transform(chunk, encoding, cb) {
                // 1、累计大小
                size += chunk.length;
                // 2、每读取一次文件就更新hash
                hash.update(chunk);
                // 用同一个数据包继续读取文件，cb就是递归读取下一个段（类似于通知上级继续下一个元素的写法）
                cb(null, chunk)
            }
        })
        // 2、创造一个finish的函数，后续上传完文件就读取调用
        meter.result = () => ({ size, hash: hash.digest('base64') })
        return meter
    }

    async handleRequest(reqFromClient, resToSentClient) {
        try {
            // 处理跨域和预检请求
            cors(reqFromClient, resToSentClient)
            if (reqFromClient.method === 'OPTIONS') return resToSentClient.end()

            // 处理请求参数
            const url = new URL(reqFromClient.url, `http://${reqFromClient.headers.host}`)
            const key = url.searchParams.get('key')

            // 开始分发
            if (url.pathname === '/getFile') {
                this.handleGetFile(reqFromClient, resToSentClient, key)

            } else if (url.pathname === '/getMetaDataByKey') {
                this.handleGetMetaDataByKey(resToSentClient, key)

            } else if (url.pathname === '/upload') {
                this.handleUpload(reqFromClient, resToSentClient, key)
            }

        } catch (err) {
            console.error(err)
            sendErrorToClient(resToSentClient, err.message)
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