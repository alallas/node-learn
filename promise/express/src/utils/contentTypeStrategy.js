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
    // 带文件的form表单或者new FormData的请求头
    'formData': {
        contentType: 'multipart/form-data',
        serialization: (payload) => payload,
        deserialization: (data, headers) => {
            // 解析new FormData传过来的数据格式，其中原数据长这样：
            //             ------WebKitFormBoundaryPxyflfyLJpYfALdr【这里有\r\n】
            // Content-Disposition: form-data; name="articleDiscipline"
            // 【中间这里隔着的是\r\n\r\n】
            // 1111【这里有\r\n】
            // ------WebKitFormBoundaryPxyflfyLJpYfALdr【这里有\r\n】
            // Content-Disposition: form-data; name="articleCoreContent"
            // 【中间这里隔着的是\r\n\r\n】
            // 22222
            // ------WebKitFormBoundaryPxyflfyLJpYfALdr【这里有\r\n】
            // Content-Disposition: form-data; name="article"
            // 【中间这里隔着的是\r\n\r\n】
            // 9428f380-9dee-494a-aab6-23b84408ff72
            // ------WebKitFormBoundaryPxyflfyLJpYfALdr--

            const finalData = {}
            const boundary = '--' + (headers['content-type'].split('boundary=')[1])

            // 用请求头的分界线来划分数据
            data.split(boundary).forEach(chunk => {
                // 跳过首尾的一些碎块
                if (!chunk.includes('Content-Disposition')) return

                // 思路是：(这个思路不会把用户输入值本身的换行删掉)
                // 找到经典的\r\n\r\n的位置，这个位置之前就是：\r\nContent-Disposition: form-data; name="articleCoreContent"
                // 这个位置之后就是用户输入的值，比如：123\r\n，末尾还有一个\r\n需要删除
                const splitIndex = chunk.indexOf('\r\n\r\n')
                if (splitIndex < 0) return
                const head = chunk.slice(0, splitIndex)

                // 找到value
                // splitIndex + 4是因为要从\r\n\r\n往后的4位开始取。然后去除末尾的\r\n$部分
                const value = chunk.slice(splitIndex + 4).replace(/\r\n$/,'')

                // 找到name
                // \r\nContent-Disposition: form-data; name="articleCoreContent"这一行用正则找就行
                const name = head.match(/name="([^"]*)"/)[1]

                // 放入对象
                finalData[name] = value
            })
            return finalData
        }
    },
    // 这是form标签原生请求默认的请求头（提交按钮的type为submit，请求当前域名+action的url，比如<form method="POST" action="/login">）
    // body的数据格式是：user=x&pass=y的类型，等同于new URLSearchParams({ user: 'x', pass: 'y' })
    'urlencoded': {
        contentType: 'application/x-www-form-urlencoded',
        serialization: (payload) => payload,
        deserialization: (data) => {
            const keyValueList = data.split('&')
            const finalData = {}
            keyValueList.forEach(keyValue => {
                const [key, value] = keyValue.split('=')
                finalData[key] = value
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
        contentType: value.contentType,
        key
    }
})

module.exports = {
    CONTENT_TYPE_STRATEGY,
    CONTENT_TYPE_STRATEGY_DE
}

