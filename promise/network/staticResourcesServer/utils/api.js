const { post, get } = require('./request.js')

function getUrl(port, pathname) {
    return `http://localhost:${port}` + pathname
}

// 这里更像业务层的api文件：
// 把一个个接口写成一个个函数，外部代码调用函数传入payload就行，不需要关注url和请求方法是什么

// 另外因为本服务器是静态+中间层服务器，需要【透传浏览器的cookie】给后端/s3服务器。
// 每个请求都需要createApi，因为每次请求的cookie都不一样
function createApi(reqFromClient) {
    // cookie的获取不要写在闭包里面，否则：
    // 假设先执行A后执行B，A对reqFromClient.headers.cookie做了修改，B正好用到改后的cookie，但是访问的却是旧值（闭包生成的那一刻的值）
    return {
        getFileInfo: (payload) => {
            const cookie = reqFromClient.headers.cookie
            return post(getUrl(3001, '/getFileInfo'), payload, {
                extraHeaders: cookie ? { cookie } : {}
            })
        },
        getAuthCookie: () => {
            const cookie = reqFromClient.headers.cookie
            return get(getUrl(3001, '/getAuthCookie'), null, {
                extraHeaders: cookie ? { cookie } : {}
            })
        },
    }
}


module.exports = createApi
