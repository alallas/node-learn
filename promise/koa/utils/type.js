const Stream = require('stream')

function checkTypeOfValue(value) {
    if (Buffer.isBuffer(value)) {
        return 'buffer'
    } else if (value instanceof Stream) {
        return 'stream'
    } else if (typeof value === 'string') {
        return 'string'
    } else if (typeof value === 'number') {
        return 'number'
    } else if (typeof value === 'object' && value !== null) {
        return 'object'
    }
}

module.exports = { checkTypeOfValue }