const dbPathStr = '../dataBase/fileList.json'
const db = require(dbPathStr)
const fs_sync = require('fs').promises
const path = require('path')

class FileData {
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

    // 根据key找到这个文件
    findFileByS3Key(key) {
        if (key === null || key === undefined) return null

        let targetFile = null
        const allFiles = Object.values(db)
        allFiles.forEach((i) => {
            if (i.s3Key === key) {
                targetFile = i
            }
        })
        return targetFile
    }

    // 根据id找到这个文件的孩子（已确认落库的）
    // 数据库记录的是parentId，找到parentId为这个id的所有文件
    findChildrenById(id) {
        if (id === null || id === undefined) return null

        const allChildren = []
        const allFiles = Object.values(db)
        allFiles.forEach((i) => {
            if (i.parentId === id && this.checkConfirmed(i)) {
                allChildren.push(i)
            }
        })
        return allChildren
    }

    // 找到第一层的所有文件（已确认落库的）
    findFirstParentFile() {
        const allFirstParents = []
        const allFiles = Object.values(db)
        allFiles.forEach((i) => {
            if ((i.parentId === null || i.parentId === undefined) && this.checkConfirmed(i)) {
                allFirstParents.push(i)
            }
        })
        return allFirstParents
    }

    // 判断文件的状态是否已确定
    checkConfirmed(data) {
        if (data.status === 'confirmed') return true
        return false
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
        await fs_sync.writeFile(path.join(__dirname, dbPathStr), JSON.stringify(db))
    }

    // 修改一条数据
    async modifyData(data) {
        const id = data.id
        if (!id) throw new Error('没有id不允许修改数据')
        if (!db[id]) throw new Error('没有找到这条数据')
        const oldData = db[id]

        db[id].id = id ?? oldData.id
        db[id].name = data.name ?? oldData.name
        db[id].parentId = data.parentId ?? oldData.parentId
        db[id].isDir = data.isDir ?? oldData.isDir
        db[id].s3Key = data.s3Key ?? oldData.s3Key
        db[id].mimeType = data.mimeType ?? oldData.mimeType
        db[id].size = data.size ?? oldData.size
        db[id].hash = data.hash ?? oldData.hash
        db[id].status = data.status ?? oldData.status
        db[id].createdAt = data.createdAt ?? oldData.createdAt
        db[id].updatedAt = data.updatedAt ?? oldData.updatedAt

        await fs_sync.writeFile(path.join(__dirname, dbPathStr), JSON.stringify(db))
    }
}

module.exports = FileData