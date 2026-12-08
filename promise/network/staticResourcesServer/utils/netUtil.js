const { CONTENT_TYPE_STRATEGY_DE, CONTENT_TYPE_STRATEGY } = require('./contentTypeStrategy.js')

function serializeAndSendDataToClient(resToSentClient, payload, typeStrategy) {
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

function sendDataToClient(resToSentClient, contentType, data) {
    resToSentClient.setHeader('Content-Type', contentType)
    resToSentClient.end(data)
}

function sentErrorToClient(resToSentClient, err) {
    resToSentClient.statusCode = 404
    resToSentClient.end(err ? err : '没有找到')
}

function findContentTypeStrategy(headers) {
    const contentTypeOfParam = headers['content-type']
    return CONTENT_TYPE_STRATEGY_DE[contentTypeOfParam]
}

module.exports = {
    serializeAndSendDataToClient,
    sendDataToClient,
    sentErrorToClient,
    findContentTypeStrategy
}