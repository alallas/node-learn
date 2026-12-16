const { CONTENT_TYPE_STRATEGY_DE } = require('../utils/contentTypeStrategy.js')

function bodyParser() {
    return function (req, res, next) {
        const chunkList = []
        req.on('data', (buf) => chunkList.push(buf))
        req.on('end', () => {
            try {
                const rawData = Buffer.concat(chunkList).toString()
                const contentType = req.headers['content-type'] || ''
                const baseType = contentType.split(';')[0].trim()
                const contentTypeStrategy = CONTENT_TYPE_STRATEGY_DE[baseType]

                if (contentTypeStrategy) {
                    req.body = contentTypeStrategy.deserialization(rawData, req.headers)
                } else {
                    req.body = rawData
                }
                next()
            } catch (err) {
                next(err)
            }
        })
    }
}

module.exports = bodyParser