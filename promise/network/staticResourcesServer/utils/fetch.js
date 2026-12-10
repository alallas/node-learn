const http = require('http')
const { CONTENT_TYPE_STRATEGY } = require('./contentTypeStrategy.js')

// 固定返回的数据格式是：{code: xxx, data: {}/[], error: xxx}
function fetchFactory(method, contentType, serialization, deserialization) {
    return function (urlStr, payload) {
        return new Promise((resolve, reject) => {
            const url = new URL(urlStr)

            let data = null
            const headers = {}

            // 构造序列化数据和请求头
            if (method !== 'GET') {
                data = serialization(payload)
                // 这个请求头的意思是，我给你的数据是什么类型的
                headers['Content-Type'] = contentType
                headers['Content-Length'] = Buffer.byteLength(data)
            }

            // 构造请求对象
            const reqInfo = {
                hostname: url.hostname,
                port: url.port,
                path: url.pathname + url.search,
                method,
                headers
            }
            const reqISent = http.request(reqInfo, (resFromServer) => {
                // 收集数据
                const chunkList = []
                resFromServer.on('data', (buf) => {
                    chunkList.push(buf)
                })
                // 收集完毕后格式化数据
                resFromServer.on('end', () => {
                    // 防止deserialization过程中报错，所以使用try/catch
                    try {
                        if (resFromServer.statusCode !== 200) throw new Error('server返回的code不是200')

                        // 返回最后的数据
                        resolve({
                            code: resFromServer.statusCode,
                            error: null,
                            data: deserialization(Buffer.concat(chunkList).toString())
                        })
                    } catch (err) {
                        reject({
                            code: resFromServer.statusCode,
                            error: err.message,
                            data: null
                        })
                    }
                })
                // 错误处理
                resFromServer.on('error', (err) => {
                    reject({
                        code: resFromServer.statusCode,
                        error: err.message,
                        data: null
                    })
                })
            })

            // 错误处理
            reqISent.on('error', (err) => {
                reject({
                    code: null,
                    error: err.message,
                    data: null
                })
            })

            // 请求超时处理
            reqISent.setTimeout(10000, () => {
                // 请求destroy销毁后会触发执行error的回调
                reqISent.destroy(new Error('请求超时'))
            })

            // 写入数据开始请求
            // 【http.request返回的是可写流，需要显式end才能把请求发送出去】
            if (data) reqISent.write(data) // 只有非GET请求才需要写入请求数据
            reqISent.end()
        })
    }
}

const fetchJson = fetchFactory(
    'POST',
    CONTENT_TYPE_STRATEGY['json'].contentType,
    CONTENT_TYPE_STRATEGY['json'].serialization,
    CONTENT_TYPE_STRATEGY['json'].deserialization
)

const fetchGetJson = fetchFactory(
    'GET',
    CONTENT_TYPE_STRATEGY['json'].contentType,
    CONTENT_TYPE_STRATEGY['json'].serialization,
    CONTENT_TYPE_STRATEGY['json'].deserialization
)


module.exports = { fetchJson, fetchGetJson }






