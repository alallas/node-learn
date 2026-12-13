const { CONTENT_TYPE_STRATEGY_DE, CONTENT_TYPE_STRATEGY } = require('./contentTypeStrategy.js')

function sendDataToClient(resToSentClient, payload, typeStrategy = CONTENT_TYPE_STRATEGY['json']) {
    const data = typeStrategy.serialization(payload)
    resToSentClient.setHeader('Content-Type', typeStrategy.contentType)
    resToSentClient.end(data)
}

function sendErrorToClient(resToSentClient, errMsg = '出错了', statusCode = 404) {
    // headersSent属性的意思是“状态行和头部是否已经写入socket”，writeHead或第一次write/end之后变为true
    // 本质上是告诉我还能不能反悔，如果是false就还能改状态加头部
    if (resToSentClient.headersSent) {
        resToSentClient.destroy()
    } else {
        // Q：writeHead和setHeader的区别是什么？
        // A：setHeader是在连接正式建立之前，往“待发的请求头列表”里面加一个请求头，可以多次调用，在后续的write/end时才会发送
        //    writeHead相当于write或end，调用即正式发送数据包，一次性把状态行和所有头部写入socket
        resToSentClient.writeHead(statusCode)
        resToSentClient.end(errMsg)
    }
}

function splitHeader(headers) {
    let contentTypeOfParam = headers['content-type']
    if (contentTypeOfParam && contentTypeOfParam.includes(';')) {
        contentTypeOfParam = contentTypeOfParam.split(';')[0]
    }
    return contentTypeOfParam
}

function findContentTypeStrategy(headers) {
    const contentTypeOfParam = splitHeader(headers) || CONTENT_TYPE_STRATEGY['json'].contentType
    return CONTENT_TYPE_STRATEGY_DE[contentTypeOfParam]
}

module.exports = {
    sendDataToClient,
    sendErrorToClient,
    findContentTypeStrategy
}