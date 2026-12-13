const querystring = require('querystring')
const http = require('http')
const { CONTENT_TYPE_STRATEGY } = require('./contentTypeStrategy.js')

// 固定返回的数据格式是：{code: xxx, data: {}/[], error: xxx}
function request(options) {
    const {
        method,
        urlStr,
        payload,
        extraHeaders = {},
        contentType = CONTENT_TYPE_STRATEGY['json'].contentType,
        serialization = CONTENT_TYPE_STRATEGY['json'].serialization,
        deserialization = CONTENT_TYPE_STRATEGY['json'].deserialization
    } = options

    return new Promise((resolve, reject) => {
        const url = new URL(urlStr)

        const headers = { ...extraHeaders }
        let path = url.pathname
        let data = null

        // 构造序列化数据和请求头
        if (method !== 'GET') {
            payload && (data = serialization(payload))
            // 这个请求头的意思是，我给你的数据是什么类型的
            headers['Content-Type'] = contentType
            data && (headers['Content-Length'] = Buffer.byteLength(data))
        } else {
            payload && (path += '?' + querystring.stringify(payload))
        }

        // 构造请求对象
        const reqInfo = {
            hostname: url.hostname,
            port: url.port,
            path,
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


function get(urlStr, payload, options) {
    return request({method: 'GET', payload, urlStr, ...options})
}

function post(urlStr, payload, options) {
    return request({method: 'POST', payload, urlStr, ...options})
}


module.exports = {
    get,
    post,
    request
}



// 以前的写法对比：
// 相比于上面的request：
// 1、fetchFactory更复杂了，还存在闭包（method, contentType, serialization, deserialization这几个变量的闭包）
// 2、在get或post的时候，实际上只有method方法不一样，没必要弄闭包

// 在get或post的时候，直接给一个薄封装就行，就像axios

// function fetchFactory(method, contentType, serialization, deserialization) {
//     return function (urlStr, payload, extraHeaders = {}) {
//         return new Promise((resolve, reject) => {
//             const url = new URL(urlStr)
//             let data = null
//             const headers = { ...extraHeaders }
//             if (method !== 'GET') {
//                 data = serialization(payload)
//                 headers['Content-Type'] = contentType
//                 headers['Content-Length'] = Buffer.byteLength(data)
//             }
//             const reqInfo = {
//                 hostname: url.hostname,
//                 port: url.port,
//                 path: url.pathname + url.search,
//                 method,
//                 headers
//             }
//             const reqISent = http.request(reqInfo, (resFromServer) => {
//                 const chunkList = []
//                 resFromServer.on('data', (buf) => {
//                     chunkList.push(buf)
//                 })
//                 resFromServer.on('end', () => {
//                     try {
//                         if (resFromServer.statusCode !== 200) throw new Error('server返回的code不是200')
//                         resolve({
//                             code: resFromServer.statusCode,
//                             error: null,
//                             data: deserialization(Buffer.concat(chunkList).toString())
//                         })
//                     } catch (err) {
//                         reject({
//                             code: resFromServer.statusCode,
//                             error: err.message,
//                             data: null
//                         })
//                     }
//                 })
//                 resFromServer.on('error', (err) => {
//                     reject({
//                         code: resFromServer.statusCode,
//                         error: err.message,
//                         data: null
//                     })
//                 })
//             })
//             reqISent.on('error', (err) => {
//                 reject({
//                     code: null,
//                     error: err.message,
//                     data: null
//                 })
//             })
//             reqISent.setTimeout(10000, () => {
//                 reqISent.destroy(new Error('请求超时'))
//             })
//             if (data) reqISent.write(data) // 只有非GET请求才需要写入请求数据
//             reqISent.end()
//         })
//     }
// }

// const post = fetchFactory(
//     'POST',
//     CONTENT_TYPE_STRATEGY['json'].contentType,
//     CONTENT_TYPE_STRATEGY['json'].serialization,
//     CONTENT_TYPE_STRATEGY['json'].deserialization
// )

// const get = fetchFactory(
//     'GET',
//     CONTENT_TYPE_STRATEGY['json'].contentType,
//     CONTENT_TYPE_STRATEGY['json'].serialization,
//     CONTENT_TYPE_STRATEGY['json'].deserialization
// )
