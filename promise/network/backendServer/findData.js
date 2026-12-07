const fs_sync = require('fs').promises
const path = require('path')

class Data {
    constructor() {
        this.dbPath = path.join(__dirname, '/dataBase/index.json')
        this.db = null
    }
    async openDb() {
        try {
            const file = await fs_sync.readFile(this.dbPath)
            this.db = JSON.parse(file)
        } catch (err) {
        }
    }

    // 根据id找到这个文件
    async findFileById(id) {
        if (id === null || id === undefined) return null
        if (!this.db) {
            await this.openDb()
        }

        const target = this.db[id]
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
        if (!this.db) {
            await this.openDb()
        }

        const allChildren = []
        const allFiles = Object.values(this.db)
        allFiles.forEach((i) => {
            if (i.parentId === id) {
                allChildren.push(i)
            }
        })
        return allChildren
    }

    // 找到第一层的所有文件
    async findFirstParentFile() {
        console.log('====服务器===')
        if (!this.db) {
            await this.openDb()
        }
        console.log('能拿到db吗：', this.db)
        const allFirstParents = []
        const allFiles = Object.values(this.db)
        console.log('能拿到allFiles吗：', allFiles)

        allFiles.forEach((i) => {
            if (i.parentId === null || i.parentId === undefined) {
                allFirstParents.push(i)
            }
        })
        return allFirstParents
    }
}

module.exports = Data