const mataData = require('./dataBase/meta.json')
const fs_sync = require('fs').promises
const path = require('path')

class MetaData {
    constructor() { }

    // 根据key找到这个文件的属性
    findMetaByKey(key) {
        if (key === null || key === undefined) return null

        const target = mataData[key]
        if (target) {
            return target
        } else {
            return null
        }
    }

    // 添加一条数据
    async addMetaData(data) {
        if (!data.key) throw new Error('没有key不允许添加数据')
        mataData[data.key] = {
            hash: data.hash ?? null,
            size: data.size ?? null,
            mtime: data.mtime ?? null,
        }
        await fs_sync.writeFile(path.join(__dirname, './dataBase/meta.json'), JSON.stringify(mataData))
    }
}

module.exports = MetaData