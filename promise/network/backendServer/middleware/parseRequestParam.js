const { CONTENT_TYPE_STRATEGY_DE, CONTENT_TYPE_STRATEGY } = require('../utils/contentTypeStrategy.js')

function parseRequestParam(reqFromClient) {
    return new Promise((resolve, reject) => {
        const chunkList = []
        reqFromClient.on('data', (buf) => { chunkList.push(buf) })
        reqFromClient.on('end', () => {
            resolve(Buffer.concat(chunkList).toString())
        })
        reqFromClient.on('error', (err) => {
            reject(err)
        })
    })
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

module.exports = { parseRequestParam, findContentTypeStrategy }
