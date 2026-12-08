const db = require('./dataBase/index.json')

class Data {
    constructor() {}

    // 根据id找到这个文件
    async findFileById(id) {
        if (id === null || id === undefined) return null

        const target = db[id]
        if (target) {
            return target
        } else {
            return null
        }
    }

    // 根据id找到这个文件的孩子
    // 数据库记录的是parentId，找到parentId为这个id的所有文件
    async findChildrenById(id) {
        if (id === null || id === undefined) return null

        const allChildren = []
        const allFiles = Object.values(db)
        allFiles.forEach((i) => {
            if (i.parentId === id) {
                allChildren.push(i)
            }
        })
        return allChildren
    }

    // 找到第一层的所有文件
    async findFirstParentFile() {
        const allFirstParents = []
        const allFiles = Object.values(db)
        allFiles.forEach((i) => {
            if (i.parentId === null || i.parentId === undefined) {
                allFirstParents.push(i)
            }
        })
        return allFirstParents
    }
}

module.exports = Data