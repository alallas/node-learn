// 格式化给服务器传递的cookie，服务器不关注path/domain等属性，只要key/value
function formatCookie(cookieList) {
    const formatCookieList = []
    cookieList.forEach((cookie) => {
        const keyValue = cookie.split('; ')[0]
        formatCookieList.push(keyValue)
    })
    return formatCookieList.join('; ')
}



module.exports = {
    formatCookie
}

