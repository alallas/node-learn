const bodyParser = require('./bodyParser.js')
const loggerForFirstMw = require('./logger.js')
const static = require('./static.js')
const fastMethod = require('./fastMethod.js')

module.exports = {
    bodyParser,
    loggerForFirstMw,
    static,
    fastMethod
}