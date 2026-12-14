const dbPathStr = '../dataBase/articleInfo.json'
const db = require(dbPathStr)
const fs_sync = require('fs').promises
const path = require('path')

class ArticleData {
    // 添加一条数据
    async addData(data) {
        if (!data.id) throw new Error('没有id不允许添加数据')
        db[data.id] = {
            id: data.id,
            articleDiscipline: data.articleDiscipline ?? null,
            articleCoreContent: data.articleCoreContent ?? null,
        }
        await fs_sync.writeFile(path.join(__dirname, dbPathStr), JSON.stringify(db))
    }
}

module.exports = ArticleData