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
    },
    'formData': {
        contentType: 'multipart/form-data',
        serialization: (payload) => payload,
        deserialization: (data, headers) => {
            // 解析new FormData传过来的数据格式，其中原数据长这样：
            //             ------WebKitFormBoundaryPxyflfyLJpYfALdr
            // Content-Disposition: form-data; name="articleDiscipline"
            // （中间这里隔着的是\r\n\r\n）
            // 1111
            // ------WebKitFormBoundaryPxyflfyLJpYfALdr
            // Content-Disposition: form-data; name="articleCoreContent"
            // （中间这里隔着的是\r\n\r\n）
            // 22222
            // ------WebKitFormBoundaryPxyflfyLJpYfALdr
            // Content-Disposition: form-data; name="article"
            // （中间这里隔着的是\r\n\r\n）
            // 9428f380-9dee-494a-aab6-23b84408ff72
            // ------WebKitFormBoundaryPxyflfyLJpYfALdr--

            const finalData = {}
            const boundary = '--' + (headers['content-type'].split('boundary=')[1])

            // 用请求头的分界线来划分数据
            data.split(boundary).forEach(chunk => {
                // 跳过首尾的一些碎块
                if (!chunk.includes('Content-Disposition')) return

                // 找到value
                // （思路是：用经典的\r\n\r\n分割，然后去掉其中的换行符号，过滤掉空字符，
                //          剩下的必然是Content-Disposition开头的以及用户输入的内容，取[1]就是用户输入的）
                const pureChunk = chunk.split('\r\n\r\n').map(str => str.replace(/[\r\n]+/g, '')).filter(Boolean)
                const value = pureChunk[1]

                // 找到name
                // （Content-Disposition: form-data; name="articleCoreContent"这一行用正则找就行）
                const name = pureChunk[0].match(/name="([^"]*)"/)[1]

                // 放入对象
                finalData[name] = value
            })
            return finalData
        }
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

