const FileData = require('../dao/findFileData.js')
const mime = require('mime')
const crypto = require('crypto')

class FileService {
    constructor() {
        this.fileData = new FileData()
    }

    // 统一返回的文件数据
    formatPayload(file, children) {
        return {
            id: file ? file.id : null,
            name: file ? file.name : null,
            s3Key: file ? file.s3Key : null,
            mimeType: file ? file.mimeType : null,
            hash: file ? file.hash : null,
            updatedAt: file ? file.updatedAt : null,
            isDir: file ? file.isDir : null,
            children: children ? children.map(i => ({ id: i.id, name: i.name, isDir: i.isDir })) : null
        }
    }

    // 返回文件或文件列表
    getFiles(id, getFirstParent) {
        // （1）如果有id就找到文件或文件夹子元素返回
        // {id, name, s3Key, mimeType, hash, updatedAt, isDir, children:[{id, name, isDir}]}
        if (id !== null && id !== undefined) {
            // 用id找到文件findFileById之后, 看文件的属性的isDir, 是文件就直接构造数据返回, 不是文件就继续调用findChildrenById
            const targetFile = this.fileData.findFileById(id)
            if (!targetFile) {
                throw new Error('id无效，找不到文件')
            }
            // 如果是文件，就返回{id, name, s3Key, mimeType, isDir, children:null}
            if (!targetFile.isDir) {
                return this.formatPayload(targetFile)
            }
            // 如果是文件夹，就返回{id, name, s3Key, mimeType, isDir, children:[{id, name, isDir}]}
            const children = this.fileData.findChildrenById(id)
            if (!children) {
                throw new Error('文件夹数据有误')
            }
            return this.formatPayload(targetFile, children)

        } else if (getFirstParent) {
            // （2）如果要获取顶层的文件夹，使用findFirstParentFiles
            const parent = this.fileData.findFirstParentFile()
            if (!parent) {
                throw new Error('顶层文件夹有误')
            }
            return this.formatPayload(null, parent)

        } else {
            // （3）什么条件都不满足
            throw new Error('传参有误')
        }
    }

    // 创建一个预签名上传的key
    async getUploadKey(name, size) {
        const s3Key = crypto.randomUUID()
        const id = Math.round(Math.random() * 100000)
        await this.fileData.addData({
            "id": `uuid-${id}`,
            "name": name,
            "parentId": null,
            "isDir": false,
            "s3Key": s3Key,
            "mimeType": mime.getType(name) || null,
            "size": size,
            "hash": null,
            "status": "pending",
            "createdAt": null,
            "updatedAt": null
        })
        return { s3Key, uploadUrl: `http://localhost:3002/upload?key=${s3Key}` }
    }
}

module.exports = FileService
