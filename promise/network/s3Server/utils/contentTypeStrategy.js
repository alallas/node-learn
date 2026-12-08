const CONTENT_TYPE_STRATEGY = {
    'json': {
        contentType: 'application/json',
        serialization: (payload) => JSON.stringify(payload),
        deserialization: (data) => JSON.parse(data)
    },
    'text': {
        contentType: 'text/plain;charset=utf-8',
        serialization: (payload) => payload,
        deserialization: (data) => data
    },
    'html': {
        contentType: 'text/html;charset=utf-8',
        serialization: (payload) => payload,
        deserialization: (data) => data
    }
}

const CONTENT_TYPE_STRATEGY_DE = {}
Object.entries(CONTENT_TYPE_STRATEGY).forEach(([key, value]) => {
    CONTENT_TYPE_STRATEGY_DE[value.contentType] = {
        serialization: value.serialization,
        deserialization: value.deserialization,
        contentType: value.contentType
    }
})

module.exports = {
    CONTENT_TYPE_STRATEGY,
    CONTENT_TYPE_STRATEGY_DE
}

