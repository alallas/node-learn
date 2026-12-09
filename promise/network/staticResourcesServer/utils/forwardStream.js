const http = require('http')
const { sendErrorToClient } = require('./netUtil.js')

// 502表示做代理请求时，响应无效


// 把【对resToSentClient的断开和错误处理】封装起来，不要让外部“记得”调用
// 错误的完整生命周期被关进模块内部，调用方只需要一种处理方式
function forwardStream(urlStr, reqFromClient, resToSentClient) {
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
                // 【！】断开和客户端的连接，试图告诉客户端出什么问题
                const errMsg = 'server返回的code不是200'
                sendErrorToClient(resToSentClient, errMsg, 502)
                return reject(new Error(errMsg))
            }

            // 0、s3返回数据出错时，我要告诉客户端，断开和客户端的连接：
            resFromServer.on('error', (err) => {
                // 【！】断开和客户端的连接，试图告诉客户端出什么问题
                sendErrorToClient(resToSentClient, err.message, 502)
                reject(err)
            })

            // 返回得到的s3可读流
            resolve(resFromServer)
        })

        // 因为是转发场景，因此注意出错时双向断开连接：
        // （下面两个监听只能放在外面，reqISentToServer发生error或reqISentToServer.destroy的时候，意味着resFromServer也会断开，
        //   因为resFromServer和reqISentToServer共用一条socket，任何一方的摧毁会把整条socket杀掉）

        // 1、我向s3请求出错时，我要告诉客户端，断开和客户端的连接：
        reqISentToServer.on('error', (err) => {
            // 【！】断开和客户端的连接，试图告诉客户端出什么问题
            sendErrorToClient(resToSentClient, err.message, 502)
            reject(err)
        })
        // 2、客户端突然中断时，我要告诉s3，断开和s3的连接
        // reqISentToServer是可写流，主动断开，此时resFromServer也会自动断开
        reqFromClient.on('close', () => {
            // 因为无论如何，请求最终都会走close方法，因此这里如果是正常请求结束走close的场景，不做错误处理
            if (reqFromClient.complete) return

            const errMsg = '客户端主动关闭请求'
            const err = new Error(errMsg)

            // 断开和s3的连接
            reqISentToServer.destroy(err)

            // 【！】断开和客户端的连接，试图告诉客户端出什么问题
            sendErrorToClient(resToSentClient, errMsg, 502)
            reject(err)
        })
        // 3、客户端请求发生错误【不需要断开s3和客户端的连接，是因为无论如何reqFromClient结束之后都会调用close，在close处理就行】
        reqFromClient.on('error', () => {
            console.error('客户端请求发生错误')
        })

        // 处理超时
        reqISentToServer.setTimeout(10000, () => {
            // 超时后调用destroy，destroy会自动触发error事件
            reqISentToServer.destroy(new Error('请求超时'))
        })

        // 给s3发送请求
        reqISentToServer.end()
    })
}


module.exports = forwardStream
