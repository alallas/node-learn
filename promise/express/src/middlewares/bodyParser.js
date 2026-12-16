const { CONTENT_TYPE_STRATEGY_DE } = require('../utils/contentTypeStrategy.js')

function bodyParser() {
    return function (req, res, next) {
        const chunkList = []
        req.on('data', (buf) => chunkList.push(buf))
        req.on('end', () => {
            try {
                const rawData = Buffer.concat(chunkList).toString()
                const contentTypeStrategy = CONTENT_TYPE_STRATEGY_DE[req.headers['content-type']]
                if (contentTypeStrategy) {
                    req.body = contentTypeStrategy.deserialization(rawData)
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