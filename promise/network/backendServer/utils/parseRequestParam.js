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

module.exports = parseRequestParam
