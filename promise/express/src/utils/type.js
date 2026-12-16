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


const valueSendMap = {
    'buffer': (value, res) => res.end(value),
    'stream': (value, res) => value.pipe(res),
    'string': (value, res) => res.end(value),
    'number': (value, res) => res.end(value + ''),
    'object': (value, res) => res.end(JSON.stringify(value)),
}


module.exports = { checkTypeOfValue, valueSendMap }