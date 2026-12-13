const CONTENT_TYPE_STRATEGY = {
    'json': {
        typeName: 'json',
        contentType: 'application/json',
        serialization: (payload) => JSON.stringify(payload),
        deserialization: (data) => JSON.parse(data)
    },
    'default': {
        typeName: 'default',
        contentType: null,
        serialization: (payload) => payload,
        deserialization: (data) => data
    }
}

// 自己封装的XMLHttpRequest请求方法
function myFetch(urlStr, method, payload, contentTypeStrategy = CONTENT_TYPE_STRATEGY['json']) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        // （1）设置请求行
        xhr.open(method, urlStr)

        // （2）设置请求头等属性（需要xhr先open之后才能设置）
        // 1、【请求头】
        contentTypeStrategy.contentType && xhr.setRequestHeader('Content-Type', contentTypeStrategy.contentType)
        // 2、【期望响应格式】，目的是：浏览器自动帮你解析，拿到返参之后xhr.response直接是对象
        xhr.responseType = 'json'
        // 3、【是否在跨域请求里面携带cookie，也能够解析后端的set-Cookie响应头】，默认是关闭的
        xhr.withCredentials = true

        // （3）拿到数据做处理（提前订阅）
        xhr.onload = (() => {
            if (xhr.status !== 200) {
                return reject({
                    code: xhr.status,
                    error: '服务端返回不是200',
                    data: null
                })
            }
            resolve({
                code: xhr.status,
                data: xhr.response,
                error: null
            })
        })

        // （4）出错和超时处理
        xhr.onerror = ((err) => {
            return reject({
                code: xhr.status,
                error: err && err.message ? err.message : '请求出错',
                data: null
            })
        })
        xhr.onabort = ((err) => {
            return reject({
                code: xhr.status,
                error: err && err.message ? err.message : '用户取消',
                data: null
            })
        })
        // （5）发送请求
        xhr.send(contentTypeStrategy.serialization(payload))
    })
}

// 自己封装的文件上传逻辑
function uploadFile(file, urlStr, onProgress) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('PUT', urlStr)
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
        xhr.responseType = 'json'
        xhr.withCredentials = true

        // 【处理上传进度】
        // 上传中，更新进度条数字
        xhr.upload.onprogress = ((e) => {
            if (e.lengthComputable) {
                const percent = Math.round((e.loaded / e.total) * 100)
                onProgress(percent)
            }
        })
        // 上传完毕
        xhr.upload.onload = () => onProgress(100)


        // 订阅正常/异常回调函数
        xhr.onload = (() => {
            if (xhr.status !== 200) {
                return reject({
                    code: xhr.status,
                    error: '服务端返回不是200',
                    data: null
                })
            }
            onProgress(100)
            resolve({
                code: xhr.status,
                data: xhr.response,
                error: null
            })
        })
        xhr.onerror = ((err) => {
            return reject({
                code: xhr.status,
                error: err && err.message ? err.message : '请求出错',
                data: null
            })
        })
        xhr.onabort = ((err) => {
            return reject({
                code: xhr.status,
                error: err && err.message ? err.message : '用户取消',
                data: null
            })
        })

        // 发送请求
        xhr.send(file)
    })

}

let uploadedArticleKey = null

document.getElementById('article').addEventListener('change', async (e) => {
    e.preventDefault()
    try {
        const file = e.target.files[0]
        console.log('====', e.target.files)

        // 1、获取预签名
        // 定义好返回的数据是：{ s3Key, uploadUrl: `http://localhost:3002/upload?key=${s3Key}` }
        const { data: preLoadData } = await myFetch('http://localhost:3001/getUploadKey', 'POST', {
            name: file.name,
            size: file.size
        })

        // 2、向s3上传文件
        // 定义好返回的数据是：{ key, size, hash, mtime }
        const { data: uploadedData } = await uploadFile(file, preLoadData.uploadUrl, (percent) => {
            document.querySelector('.progress').style.width = `${percent}%`
        })
        document.querySelector('.fileContent').textContent = `名称：${file.name}，大小：${uploadedData.size}`

        // 上传后更新uploadedArticleKey，点击提交才能向后端发送业务接口
        uploadedArticleKey = preLoadData.s3Key

    } catch (err) {
        console.error('文件上传出错', err)
    }
})

document.getElementById('btnSubmit').addEventListener('click', async (e) => {
    // 阻止浏览器的默认行为，比如表单提交后整个页面刷新等
    e.preventDefault()
    try {
        const articleDisciplineValue = document.getElementById('articleDiscipline').value
        const articleCoreContentValue = document.getElementById('articleCoreContent').value
        if (articleDisciplineValue && articleCoreContentValue && uploadedArticleKey) {
            const form = new FormData()
            form.append('articleDiscipline', articleDisciplineValue)
            form.append('articleCoreContent', articleCoreContentValue)
            form.append('articleKey', uploadedArticleKey)

            // 1、向后端提交表单数据
            // 返回的数据格式是:{articleDiscipline, articleCoreContent, articleName}
            const { data } = await myFetch('http://localhost:3001/createArticle', 'POST', form, CONTENT_TYPE_STRATEGY['default'])
            alert(`提交成功，文章名字为：${data.articleName}，文章学科分类为：${data.articleDiscipline}，文章主要内容为：${data.articleCoreContent}`)

            // 2、清空表单的值
            // 输入框的值清空
            document.getElementById('articleForm').reset()
            // 内存里的 key 清空
            uploadedArticleKey = null
            // 界面上的反馈清空
            document.querySelector('.progress').style.width = '0%'
            document.querySelector('.fileContent').textContent = ''
        }
    } catch (err) {
        console.error('表单提交出错', err)
    }
})

