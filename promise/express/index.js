const express = require('./src/index.js')
const { orderRouter, inventoryRouter } = require('./routers/index.js')
const path = require('path')


const app = express()

app.use((req, res, next) => {
    console.log(' ===================== 第一个中间件执行！')
    next()
    console.log(' ===================== 所有中间件执行完毕！')
})

app.use('/user', (req, res, next) => {
    console.log('user的中间件执行！')
    next()
})

app.use('/order', (req, res, next) => {
    console.log('order的中间件执行！')
    next()
})



// ==================================0、工具中间件==================================
app.use(express.loggerForFirstMw())
app.use(express.fastMethod())


// ==================================1、返回静态资源（静态资源服务器）==================================
app.use(express.static(path.join(__dirname, 'public1')))
app.use(express.static(path.join(__dirname, 'public2')))


// ==================================2、处理接口逻辑（后端服务器）==================================
// （0）中间件部分
app.use(express.bodyParser())


// （1）普通get和post方法
app.get('/user/list', (req, res, next) => {
    res.userList = [1]
    next()
}, (req, res, next) => {
    res.userList.push(2)
    next()
}, (req, res, next) => {
    res.setHeader('Content-Type', 'text/plain;charset=utf-8')
    res.send('get方法的/user/list接口: ' + JSON.stringify(res.userList))
    next()
})
app.get('/user/list', (req, res, next) => {
    console.log('get方法的/user/list执行完毕')
    next()
})

app.post('/user/add', (req, res, next) => {
    console.log('post方法的/user/add执行完毕')
    res.setHeader('Content-Type', 'text/plain;charset=utf-8')
    res.send('post方法的/user/add执行完毕，入参是:' + JSON.stringify(req.body))
    next()
})


// （2）子路由
app.use('/order', orderRouter)
app.use('/inventory', inventoryRouter)



// （3）动态路由
// 访问/user/list会走到下面（写在后面的静态路由会匹配到前面的静态路由）
app.get('/user/:id', (req, res, next) => {
    res.userId = 1
    next()
}, (req, res, next) => {
    res.userId += 1
    if (!res.headersSent) {
        res.setHeader('Content-Type', 'text/plain;charset=utf-8')
        res.send('get方法的/user/:id接口，路由变量的值是: ' + JSON.stringify(res.params))
    }
    console.log('写在后面的:路由会匹配到前面的静态路由: ', res.userId)
    next()
})


// （4）拦截动态路由的参数对参数做处理
app.param('id', (req, res, next, value) => {
    req.params.id += 1
    next()
})
app.param('id', (req, res, next, value) => {
    req.params.id += 1
    next()
})
app.param('name', (req, res, next, value) => {
    req.params.name += (';附加的东西: ' + value)
    next()
})

// 同一个动态路由有两个layer，对id和name的订阅函数的调用只会调用一次
// 也就是两个layer打印的req.params是一样的
app.get('/user/:id/:name', (req, res, next) => {
    res.setHeader('Content-Type', 'text/plain;charset=utf-8')
    res.send('get方法的/user/:id/:name接口，第一个layer，路由变量的值是: ' + JSON.stringify(req.params))
    next()
})
app.get('/user/:id/:name', (req, res, next) => {
    console.log('get方法的/user/:id/:name接口，第二个layer，路由变量的值是: ', JSON.stringify(req.params))
    next()
})



// 内部同时createServer和listen
app.listen(3000, (err) => {
    if (err) return console.error(err)
    console.log('3000端口监听成功!')
})
