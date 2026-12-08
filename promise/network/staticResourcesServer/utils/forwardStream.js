const http = require('http')

function destroyResToSentClient(resToSentClient) {
    if (resToSentClient.headersSent) {
        resToSentClient.destroy()
    } else {
        resToSentClient.writeHead(502)
        resToSentClient.end('出错了')
    }
}

function forwardStream(urlStr, reqFromClient) {
    return new Promise((resolve, reject) => {
        const url = new URL(urlStr)
        const reqInfo = {
            port: url.port,
            hostname: url.hostname,
            path: url.pathname + url.search,
            method: 'GET'
        }
        const reqISentToServer = http.request(reqInfo, (resFromServer) => {
            // 如果s3返回不是200，必须通过resume释放掉这个可读流，同时关闭和客户端的连接
            if (resFromServer.statusCode !== 200) {
                // Q：这里为啥用resume，不是要丢弃这个数据吗？为啥要“恢复”呢
                // A：流默认是暂停的（如果没有data监听流默认就是暂停的），resume相当于启动读流（重新调用read方法），这里resume是为了让数据快速流失，从而触发end，从而释放掉这个连接
                resFromServer.resume()
                return reject(new Error('s3返回的code不是200'))
            }

            // 0、s3返回数据出错时，我要告诉客户端，断开和客户端的连接：
            // reqISentToServer是向s3的请求，是可写流，主动断开。外部处理resToSentClient的断开
            resFromServer.on('error', () => {
                reqISentToServer.destroy()
                reject(new Error('s3返回的数据有错误'))
            })

            // 返回得到的s3可读流
            resolve(resFromServer)
        })

        // 因为是转发场景，因此注意出错时双向断开连接：
        // 1、我向s3请求出错时，我要告诉客户端，断开和客户端的连接
        // 外部处理resToSentClient的断开
        reqISentToServer.on('error', () => {
            reject(new Error('向s3的请求有错误'))
        })
        // 2、客户端突然中断时，我要告诉s3，断开和s3的连接
        // reqISentToServer是可写流，主动断开，外部处理resToSentClient的断开
        reqFromClient.on('close', () => {
            reqISentToServer.destroy()
            reject(new Error('客户端主动关闭请求'))
        })

        // 给s3发送请求
        reqISentToServer.end()
    })
}


module.exports = {
    forwardStream,
    destroyResToSentClient
}