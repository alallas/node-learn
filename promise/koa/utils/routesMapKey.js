function getKey(pathname, method) {
    return `path=${pathname}&method=${method}`
}

module.exports = {getKey}