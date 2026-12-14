const { sendErrorToClient } = require('../utils/netUtil.js')

// 为啥要用工厂函数，因为每个服务器的authService都是唯一的（内部有sessions数据库，每次new都是一个独一无二的空间）
// 这里用工厂函数便于生产带有不同闭包的中间件
function createAuthMiddleware(authService) {
    return (req, res, next) => {
        const userId = authService.verifyCookie(req.headers['cookie'], authService.sessions, authService.signKey)
        // 校验失败：不会走下一步
        if (!userId) return sendErrorToClient(res, '后端鉴权失败', 403)

        // 挂到req上面，后面可以用
        // (在中间件这里挂属性，不要在controller那边挂：这里负责中间件逻辑(比如挂属性供后续使用等)，controller负责组装)
        req.userId = userId
        // 校验成功：告诉外部要走下一步
        next()
    }
}

module.exports = createAuthMiddleware