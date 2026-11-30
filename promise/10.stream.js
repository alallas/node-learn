// ======================1. 文件拷贝的基本逻辑======================
// 读文件是从磁盘搬运数据到内存
// 写文件是从内存搬运数据到磁盘

// ============1.1 一次性读完整个文件后一次性写入整个文件============
const fs = require('fs')
const path = require('path')

// 假设文件有3g，读文件的时候给内存一次性写入3g，这样对内存占用非常大
fs.readFile(path.resolve(__dirname, './example/beRead.txt'), 'utf8', (err, data) => {
    if (err) return err
    console.log('一次性读取文件成功:', data)

    fs.writeFile(path.resolve(__dirname, './example/toWrite.txt'), data, (err, data) => {
        if (err) return err
        console.log('一次性写入文件成功:', data)
    })
})



// ============1.2 流：读一点文件后写入一点============

// 固定一个窗口用来控制每次读/写的长度，这样内存中只会暂时开辟一块小空间作为文件数据搬运的中转站
// 简单来说就是：读3个字节，写3个字节，再读3个字节，再写3个字节，这样内存中永远只有3个字节

// 其中open方法的flags参数有六个模式如下，分别表示"不存在时行为 / 是否清空 / 写入位置"：
//   r  只读，必须存在         r+ 读写，必须存在，不清空
//   w  只写，创建，清空       w+ 读写，创建，清空
//   a  只写，创建，尾部追加   a+ 读写，创建，尾部追加

function basicStream(beReadFilePath, toWriteFilePath, cb) {
    // 定义好一个窗口大小，并创建一次一个buffer作为窗口
    const STREAM_LENGTH = 3
    const midBuffer = Buffer.alloc(STREAM_LENGTH)

    // 读写文件本身的索引
    let startToReadPosition = 0
    let startToWritePosition = 0

    // 先把两个文件都打开
    fs.open(beReadFilePath, 'r', (err, beReadFd) => {
        if (err) return cb(err)
        fs.open(toWriteFilePath, 'w', (err, toWriteFd) => {
            if (err) return cb(err)

            // 建立一个读写的递归函数
            const readAndWrite = () => {
                // 从beReadFd这个文件里面的startToReadPosition位置处开始搬运数据到midBuffer的0位置处，一次计划搬运STREAM_LENGTH个字节
                fs.read(beReadFd, midBuffer, 0, STREAM_LENGTH, startToReadPosition, (err, bytesRead) => {
                    if (err) return cb(err)

                    // 当没东西读出来就直接停止
                    if (bytesRead === 0) {
                        fs.close(beReadFd)
                        fs.close(toWriteFd)
                        return cb()
                    }

                    // 得到的bytesRead就是本次实际搬运的字节数，下一次从后面继续搬运
                    startToReadPosition += bytesRead

                    // 读完之后可以开始写入了
                    // 从midBuffer的0位置处，一次计划搬运刚才实际读到的bytesRead个字节到toWriteFd这个文件里面的startToWritePosition位置处
                    fs.write(toWriteFd, midBuffer, 0, bytesRead, startToWritePosition, (err, writtenBytes) => {
                        if (err) return cb(err)
                        // 得到的writtenBytes就是本次实际写入的字节数，下一次从后面继续写入
                        startToWritePosition += writtenBytes

                        // 继续读写，每一次读写完之后，下一次读会覆盖midBuffer的全部内容，相当于midBuffer是同一个，但是里面的数据一直在变
                        readAndWrite()
                    })
                })
            }
            // 递归函数在外面执行一次
            readAndWrite()
        })
    })
}

basicStream(path.resolve(__dirname, './example/beRead.txt'), path.resolve(__dirname, './example/toWrite.txt'), (err) => {
    if (err) return console.log('流的方式拷贝失败：', err)
    console.log('普通流的方式拷贝完成')
})



// PS：权限位知识：
// rwx是三个权限标识符号，分别标识可读、可写、可执行。存权限时，用三位比特表示三个权限，有权限就为1，无权限就为0.
// 比如：rw-就是110，表示可读可写但不可执行。

// 一般表示权限用三组：rw-rw-rw-，分别表示“执行时的用户本身，执行时的用户所在的用户组，其他人”
// 在存储时实际为110 110 110，转化成八进制就是0o666





// ======================2. 可读流======================
// 上面1.2流的缺点：
// 1、读和写混在一起，递归的方式写得不优雅
// 2、外部想要在读/写一点之后拿到数据做一些处理，只能通过为basicStream传入额外回调函数的方式，比如finalCb, readCb, writtenCb

// Q：如何解决A和B混在一起写的问题？A做完之后才做B
// A：发布订阅模式，事先订阅，A做完之后发布，B收到之后继续做


// ============2.1 使用方式============
// fs基于stream模块底层扩展了一个文件读写方法
const readStream = fs.createReadStream(path.resolve(__dirname, './example/beRead.txt'), {
    flags: 'r', // 表示为可读流
    encoding: null, // 编码方式，默认是buffer
    autoClose: true, // 是否在读取完成之后自动关闭
    highWaterMark: 3, // 每次读多少字节，默认是64kb，即64 * 1024字节
    start: 0, // 文件读取的开始索引
    end: 19, // 文件读取的结束索引（包含）
})

// 订阅打开文件
readStream.on('open', () => {
    console.log('可读流-文件打开了')
})

// 订阅读数据流
readStream.on('data', (bufChunk) => {
    // 读取默认返回Buffer类型的数据
    console.log('可读流-每次读一段之后，得到的数据：', bufChunk)
    // 读到一次文件之后就暂停
    readStream.pause()
})
// 1500ms之后就恢复读文件
const i = setInterval(() => {
    readStream.resume()
}, 1500)

// 订阅数据流读完
readStream.on('end', () => {
    console.log('可读流-文件读完了')
    clearInterval(i)
})

// 订阅关闭文件
readStream.on('close', () => {
    console.log('可读流-文件关闭了')
})

// 订阅读取文件出现错误
readStream.on('error', () => {
    console.log('可读流-读文件过程中出错了')
})


// PS：实际上，流有很多种，可读流、可写流是其中的一种
// open/close是“文件操控”流独有的订阅方法
// data/end/error和pause/resume是流共有的方法



// ============2.2 原理============
const EventsEmitter = require('events')

class ReadStream extends EventsEmitter {
    constructor(beReadFilePath, options) {
        super()
        // 外部传入的参数进行标准化
        this.beReadFilePath = beReadFilePath
        this.openFlags = options.flags || 'r'
        this.encoding = options.encoding || null
        this.autoClose = options.autoClose || true
        this.highWaterMark = options.highWaterMark || 3
        this.start = options.start || 0
        this.end = options.end || null

        // 内部需要使用的参数
        this.beReadFd = null // 要读取文件的fd
        this.midBuffer = null // 用来读取文件的窗口
        this.startToReadPosition = this.start // 被读取文件每一次开始读取的位置，初始为用户指定的start
        this.flowing = true // 此时文件流是不是正常读取，没有被中断

        // 创建实例的时候，就已经打开文件了，但是还没开始读取文件
        this.open()

        // Q：什么时候开始读？
        // A：等到有data的订阅函数之后才开始读取，防止新建了实例却不用数据，白白浪费内存
        // newListener是只要有on函数调用就会触发，在new实例的时候开始订阅，是为了用户在调用实例.on方法的时候能够触发这里的函数
        this.on('newListener', (type) => {
            if (type === 'data') {
                this.read()
            }
        })
    }
    open() {
        fs.open(this.beReadFilePath, this.openFlags, (err, beReadFd) => {
            if (err) return destroy(err)

            // 保存读取文件的fd
            this.beReadFd = beReadFd
            // 触发open事件
            this.emit('open')
        })
    }
    read() {
        // 在调用read的时候，很有可能此时还没打开文件，即还没拿到beReadFd
        // 方式一（不好的做法）：【open结束之后emit(xx)，然后事先订阅xx，xx的回调函数调用read方法】，这样open和read还是存在耦合
        // 方式二（好的做法）：先判断是否拿到beReadFd，没拿到就订阅一次open事件，等到open触发那一刻调用read方法
        //                   这样的好处是：read的触发和open是解开的，open内部只有open或emit相关事件的逻辑，read的内部只有read方法调用或emit相关事件的逻辑
        if (!this.beReadFd) {
            // 只绑定一次的目的是防止每次open，每次调用本read()的回调函数
            this.once('open', () => {
                this.read()
            })
            return
        }

        // 拿到beReadFd就可以开始读了，先分配一个buffer
        // Q：为啥每次这里需要重新分配一个buffer
        // A1：如果在read外部复用同一个buffer但是改变其中的数据，那么我emit出去给用户使用的.slice(0, bytesRead)数据也会跟着变
        //     slice是返回一个指针，而不是截取并新开一个内存块
        // A2：其实可以用allocUnsafe，更快。
        //     因为每次往buffer写入的长度是bytesRead，截取后给用户使用的也是bytesRead，其他段的数据即使没有清零，用户也看不见

        // 因为用户指定的start和end区间的元素数量有可能小于highWaterMark，因此需要实际计算出计划读取的字节数
        // this.end - this.startToReadPosition + 1用来计算出【此时指针】和【结束指针】位置的差别，再+1，因为俩都是指针，这里需要长度
        const howMuchToRead = typeof this.end === 'number' ?
            Math.min(this.end - this.startToReadPosition + 1, this.highWaterMark) : this.highWaterMark

        this.midBuffer = Buffer.allocUnsafe(howMuchToRead)

        // 开始读
        fs.read(this.beReadFd, this.midBuffer, 0, howMuchToRead, this.startToReadPosition, (err, bytesRead) => {
            // 处理错误
            if (err) return destroy(err)
            // 递归的终止条件，文件读完了，没东西读
            if (bytesRead === 0) {
                this.emit('end')
                this.destroy()
                return
            }

            // 更新下一次读取的位置
            this.startToReadPosition += bytesRead
            // 触发data事件
            this.emit('data', this.midBuffer.slice(0, bytesRead))

            // 递归读取文件（没有被pause的情况下）
            if (this.flowing) this.read()
        })
    }
    destroy(err) {
        if (err) this.emit('error', err)
        if (this.autoClose) fs.close(this.beReadFd, () => this.emit('close'))
    }

    // 一个开关就可以实现pause和resume的功能
    pause() {
        if (this.flowing) {
            this.flowing = false
        }
    }
    resume() {
        if (!this.flowing) {
            this.flowing = true
            this.read()
        }
    }
}

// ======验证开始======
// const readStream1 = new ReadStream(path.resolve(__dirname, './example/beRead.txt'), {
//     flags: 'r',
//     encoding: null,
//     autoClose: true,
//     highWaterMark: 3,
//     start: 0,
//     end: 19,
// })
// readStream1.on('open', () => {
//     console.log('手写可读流-文件打开了')
// })
// readStream1.on('data', (bufChunk) => {
//     console.log('手写可读流-每次读一段之后，得到的数据：', bufChunk)
//     readStream1.pause()
// })
// const i2 = setInterval(() => {
//     readStream1.resume()
// }, 2000)
// readStream1.on('end', () => {
//     console.log('手写可读流-文件读完了')
//     clearInterval(i2)
// })
// readStream1.on('close', () => {
//     console.log('手写可读流-文件关闭了')
// })
// readStream1.on('error', () => {
//     console.log('手写可读流-读文件过程中出错了')
// })
// ======验证结束======




// ======================3. 可写流======================

// ============3.1 使用方式============
// （1）基本使用方法

// 原理是：第一次写文件的一小部分，是真的在从内存往磁盘搬运数据
// 接着继续同步执行write，把数据放入缓存队列，等第一个处理好之后，才从队列逐个取出数据继续写入


const writeStream = fs.createWriteStream(path.resolve(__dirname, './example/toWrite2.txt'), {
    flags: 'w',
    encoding: null,
    autoClose: true,
    highWaterMark: 3,
    start: 0,
})

writeStream.on('open', () => {
    console.log('可写流-文件打开了')
})

let flag
flag = writeStream.write(1)
flag = writeStream.write(1)
flag = writeStream.write(1)
console.log('可写流-同步写入三个字节之后，flag变为:', flag)
flag = writeStream.write(1)
console.log('可写流-同步写入四个字节之后，flag变为:', flag)

// 每次缓存队列被清空了，此时的数据也写入完毕，才会触发drain
writeStream.on('drain', () => {
    console.log('可写流-缓存清空了，此时也写入完毕')
})

writeStream.on('close', () => {
    console.log('可写流-文件关闭了')
})















