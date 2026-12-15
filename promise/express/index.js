const express = require('./src/index.js')

const app = express()

app.use((req, res, next) => {
    console.log('第一个中间件执行！')
    next()
    console.log('所有中间件执行完毕！')
})

app.use('/user', (req, res, next) => {
    console.log('user的中间件执行！')
    next()
})


// ==================================1、返回静态资源（静态资源服务器）==================================






// ==================================2、处理接口逻辑（后端服务器）==================================

app.get('/user/list', (req, res, next) => {
    res.userList = [1]
    next()
}, (req, res, next) => {
    res.userList.push(2)
    next()
}, (req, res, next) => {
    res.end('get方法的/user/list接口: ' + JSON.stringify(res.userList))
    next()
})

app.get('/user/list', (req, res, next) => {
    console.log('get方法的/user/list执行完毕')
})

app.post('/user/list', (req, res, next) => {
    res.end('post方法的/user/list接口，入参是:' + JSON.stringify(req.param))
})








// 内部同时createServer和listen
app.listen(3000, (err) => {
    if (err) return console.error(err)
    console.log('3000端口监听成功!')
})
