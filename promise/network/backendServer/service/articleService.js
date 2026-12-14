const ArticleData = require('../dao/findArticleData.js')
const FileData = require('../dao/findFileData.js')
const { getMetaDataByKey } = require('../utils/api.js')


class ArticleService {
    constructor() {
        this.articleData = new ArticleData()
        this.fileData = new FileData()
    }

    // 创建一条文章数据
    async createArticle(articleDiscipline, articleCoreContent, articleKey) {
        // 先去向s3求证：文件是否确实上传了，且拿回hash/mtime/size存在自己的数据库
        const { data: fileMetaData } = await getMetaDataByKey({ key: articleKey })
        const file = this.fileData.findFileByS3Key(articleKey)
        await this.fileData.modifyData({ id: file.id, updatedAt: fileMetaData.mtime, size: fileMetaData.size, hash: fileMetaData.hash, status: 'confirmed' })

        // 把表单数据存入数据库
        await this.articleData.addData({ articleDiscipline, articleCoreContent, id: file.id })

        // 返回业务数据
        return { articleDiscipline, articleCoreContent, articleName: file.name }
    }

}

module.exports = ArticleService
