const db = require('./dataBase/index.json')
const fs_sync = require('fs').promises
const path = require('path')

class Data {
    constructor() { }

    // 根据id找到这个文件
    findFileById(id) {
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
    findChildrenById(id) {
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
    findFirstParentFile() {
        const allFirstParents = []
        const allFiles = Object.values(db)
        allFiles.forEach((i) => {
            if (i.parentId === null || i.parentId === undefined) {
                allFirstParents.push(i)
            }
        })
        return allFirstParents
    }

    // 添加一条数据
    async addData(data) {
        if (!data.id) throw new Error('没有id不允许添加数据')
        db[data.id] = {
            id: data.id,
            name: data.name ?? null,
            parentId: data.parentId ?? null,
            isDir: data.isDir ?? null,
            s3Key: data.s3Key ?? null,
            mimeType: data.mimeType ?? null,
            size: data.size ?? null,
            hash: data.hash ?? null,
            status: data.status ?? 'confirmed',
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
        }
        await fs_sync.writeFile(path.join(__dirname, './dataBase/index.json'), JSON.stringify(db))
    }
}

module.exports = Data