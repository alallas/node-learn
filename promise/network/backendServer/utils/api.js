const { post, get } = require('./request.js')

function getUrl(port, pathname) {
    return `http://localhost:${port}` + pathname
}

// 这里更像业务层的api文件：
// 把一个个接口写成一个个函数，外部代码调用函数传入payload就行，不需要关注url和请求方法是什么
function getMetaDataByKey(payload) {
    return get(getUrl(3002, '/getMetaDataByKey'), payload)
}


module.exports = {
    getMetaDataByKey
}
