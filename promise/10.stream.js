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
    flags: 'r', // 文件open方法的flags参数
    encoding: null, // 创建buffer的编码方式，默认为buffer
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
        this.encoding = options.encoding || 'utf8'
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

        this.midBuffer = Buffer.allocUnsafe(howMuchToRead, this.encoding)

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

    // 第四部分管道的源码
    pipe(ws) {
        // 读取到数据就开始写入，直到缓冲区满了
        this.on('data', (buf) => {
            const canContinue = ws.write(buf)
            if (!canContinue) this.pause()
        })
        // 队列清空之后恢复读取，继续触发data的回调写入
        ws.on('drain', () => {
            this.resume()
        })
        // 数据全部读取完毕之后，手动end结束
        this.on('end', () => {
            ws.end()
        })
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
// 原理是：第一次写文件的一小部分，是真的在从内存往磁盘搬运数据
// 接着继续同步执行write，把数据放入缓存队列，等第一个处理好之后，才从队列逐个取出数据继续写入

const writeStream = fs.createWriteStream(path.resolve(__dirname, './example/toWrite2.txt'), {
    flags: 'w', // 文件open方法的flags参数
    encoding: null, // 创建buffer的编码方式，默认为buffer
    autoClose: true, // 写完之后（用户手动调用end之后）是否默认关闭文件
    start: 0, // 从文件的哪里开始写入
    highWaterMark: 3, // 缓冲区的上限值，可以突破，突破之后实际上还能把数据落盘到文件中
})

writeStream.on('open', () => {
    console.log('可写流-文件打开了')
})

// （1）基本的演示：
// write的入参：需要是string或者buffer
// write的返回值：表示“是否建议继续写入”，
//               本质上表示当前缓存区长度是否小于highWaterMark（大于等于highWaterMark就不建议继续写入了）
let canContinue
canContinue = writeStream.write('1')
canContinue = writeStream.write('1')
console.log('可写流-同步写入两个字节之后，write返回值为:', canContinue)
canContinue = writeStream.write('1')
console.log('可写流-同步写入三个字节之后，write返回值为:', canContinue)

// 如果超过窗口还继续write，最后也是会被写到文件内的
canContinue = writeStream.write('1')


// （2）接下来是控制写入的演示：
let ind = 0
function multipleWrite() {
    let canContinue = true
    while (ind < 10 && canContinue) {
        canContinue = writeStream.write(`${ind++}`)
    }
    if (ind >= 10) {
        // 可写流需要手动调用end方法才会触发close事件，因为程序不知道什么时候写完，用户才知道
        // 可读流不需要手动调用end方法的原因是，文件被读完了，就是关闭文件的时刻，程序自然会知道
        // （调用end之后就不会触发drain事件了）
        writeStream.end()
    }
}

// 满足两个条件，drain才会触发：
// 1、缓存队列被清空了，此时的缓冲区长度肯定为0
// 2、缓冲区曾经大于等于上限阈值
writeStream.on('drain', () => {
    console.log('可写流-缓存队列清空了，缓冲区曾经大于等于上限阈值')
    // 每一次队列清空就继续写
    multipleWrite()
})

// 外面执行一次
multipleWrite()

writeStream.on('close', () => {
    console.log('可写流-文件关闭了')
})



// ============3.2 原理============

// 明确缓冲区和缓存队列的区别：
// 1、缓冲区是针对highWaterMark（缓冲区的上限值）提出的
//      缓冲区包含【缓存队列】和【正在落盘但还没实际落盘成功的数据】，其长度等于这两者之和
// 2、缓存队列是除了正在落盘的数据，其他同步调用write方法传入的数据都放到一个list里面，等待上一个搬运完毕之后才搬运下一个

// Q：为啥要设计缓冲区，而不是只用缓存队列
// A：有一个场景：要写入10个每个200字节的数据，highWaterMark是1024。
// 那么我write方法依次执行，缓存队列涨到2000，后续底层的fs.write陆续完成，队列从10个消费到只剩1个，此时实际未落盘的数据只有200字节
// 如果按照【只设计缓存队列，在缓存队列为空的时候才建议可继续write】，那此时write还是返回false，即使此时未落盘的数据远低于highWaterMark

// 其实实际上来看，同步调用write完毕之后，才会开始进行fs.write落盘，不会出现“边write边落盘完毕”，因为落盘是异步的（同步循环不结束、事件循环不轮转，回调就没机会执行）
// 但普遍的场景是用户在setTimeout里面继续写write，这时之前的几轮fs.write已经落盘完毕了，
// 所以会出现这样的错误：明明实际还剩一点点没落盘，低于highWaterMark，write却返回false告诉我不要继续写了（缓存队列还没清空）


// Q：为啥drain事件的触发时机，不只是缓存队列被清空，还要加上【缓冲区曾经超出上限】的条件
// A：因为如果只是缓存队列被清空，其实会被触发很多次，原因是设计上缓冲区尽可能少次地满足文件的写入，缓冲区曾经超出上限的条件不容易被满足
//    加上这个【缓冲区曾经超出上限】的条件之后，能够更好地服务大size文件。外部用户通过write()的返回值来暂停write，通过drain来恢复


// 需要理解清楚，缓存队列和是否正在落盘的关系，一个是数据【等待被使用】，一个是数据【正在被使用】
// 缓存队列是否有数据不代表这一轮是否开始或结束，因为把数据从队列拿出来进行落盘是需要一定时间的，此时此刻还有数据正在被使用中
// 缓冲区cacheZoneLength和是否有chunk正在落盘isWritting都是用于判断数据是否被占用的

const LinkedList = require('./11.linkedList.js')
class WriteStream extends EventsEmitter {
    constructor(toWriteFilePath, options) {
        super()
        // 外部传入的参数
        this.toWriteFilePath = toWriteFilePath;
        this.openFlags = options.flags || 'w';
        this.encoding = options.encoding || 'utf8';
        this.autoClose = options.autoClose || true;
        this.highWaterMark = options.highWaterMark || 3
        this.start = options.start || 0

        // 内部需要的参数
        this.toWriteFd = null // 要打开的文件fd
        this.startToWritePosition = this.start // 开始写入文件的索引（指针）

        this.cacheList = new LinkedList() // 数据缓存队列
        this.cacheZoneLength = 0 // 此时此刻未落盘的数据总长度（包含“缓存队列数据的长度”和“正在但未完全写入磁盘数据的长度”）

        this.needDrain = false // 缓冲区是否曾经大于等于highWaterMark，即超出上限
        this.isWritting = false // 当前有没有一个chunk正在落盘（用于决定是否真正开始调用fs.read）
        this.ending = false // 用户是否手动调用过end方法

        // 新建实例的时候就打开文件，等到调用write()的时候才开始调度并写入
        this.open()
    }
    open() {
        fs.open(this.toWriteFilePath, this.openFlags, (err, toWriteFd) => {
            if (err) return this.destroy(err)
            this.toWriteFd = toWriteFd
            this.emit('open')
        })
    }

    // 【这个write更多是调度功能，_write才是真正的写入的功能】
    // 这么设计的原因是: 用户在外部会同步调用write方法，write需要做好调度，判断什么时候真正写入，什么时候放入队列
    //                  把调度和实际执行两个功能分离开
    write(chunk, cb = () => { }) {
        // 判断是否已经被手动结束
        if (this.ending) return this.emit('error', new Error('用户已经调用end，不能继续调用write'))

        // 格式化chunk，用户传入的可能是字符串也可能是buffer
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, this.encoding)

        // 因为这里是调度逻辑，_write只是写入，因此写完一个chunk数据之后，交给回调上层也就是write处理下一个数据
        const _writeCb = () => {
            cb()
            this.dealWithNext()
        }

        // 没有一个chunk正在落盘的时候写入，是真的从内存往磁盘搬运数据
        // Q：为啥要用isWritting来控制【是否真正调用read方法而不是放入队列】？不能用this.cacheList.length吗？
        // A：用this.cacheList.length，第一次和第二次的缓存队列长度都是0！
        //    本质上，isWritting是用来标识正在进行落盘操作的（用于在end的时候判断是否还有在执行落盘操作的）
        if (!this.isWritting) {
            this.isWritting = true
            this._write(buffer, _writeCb)
        } else {
            // 有chunk正在落盘的时候写入，就把外部传入的数据放到缓存队列里面
            this.cacheList.add({ data: buffer, cb: _writeCb })
        }

        // 处理返回值，给当前的缓冲区记录上此时的新数据长度，并对比上限阈值，返回是否继续写入的建议
        this.cacheZoneLength += buffer.byteLength
        const canContinue = this.cacheZoneLength < this.highWaterMark
        // 如果曾经超出上限，记录一下
        if (!canContinue) this.needDrain = true
        return canContinue
    }

    // 下面这个_write类似于doWrite方法，是真正写入文件的方法，区别于做调度用的write方法
    _write(buffer, cb) {
        // 因为这是真正写入文件的方法，所以才需要toWriteFd，toWriteFd的判断不要写在_write调度方法
        // 文件还没打开的时候，需要等文件打开才往下操作
        if (!this.toWriteFd) return this.once('open', () => this._write(buffer, cb))

        fs.write(this.toWriteFd, buffer, 0, buffer.byteLength, this.startToWritePosition, (err, writtenBytes) => {
            if (err) return this.destroy(err)

            // 更新下一次写入的指针
            this.startToWritePosition += writtenBytes
            // 更新缓冲区长度
            this.cacheZoneLength -= writtenBytes

            // 把调度逻辑交回给调度函数，这里只是执行回调
            cb()
        })
    }

    // 处理下一次读取的函数
    // Q：为啥要单独独立一个函数出来
    // A：是因为不仅要处理下一个，还要判断缓存队列是否已经清空
    dealWithNext() {
        const nextChunk = this.cacheList.shift()
        if (nextChunk) {
            // 继续用下一个数据执行_write
            this._write(nextChunk.data, nextChunk.cb)
        } else {
            // 队列为空的情况：

            // 如果用户之前调用过end，就需要finish
            if (this.ending) return this._finish()

            // 此时如果队列为空，又是在写入完毕之后判断的，需要复位isWritting，标识落盘结束了
            this.isWritting = false

            // 触发drain事件，条件如下：
            // 1、队列没有数据
            // 2、缓冲区曾经超出上限
            if (this.needDrain) {
                this.emit('drain')
                // 记得要把needDrain复位！
                this.needDrain = false
            }
        }
    }

    // 用户手动调用end，本函数需要承担调度的功能。
    // 分两种情况，一种是队列空且没有正在落盘的写入，一种是队列还有数据或正在落盘中
    end(cb) {
        // 先处理用户给的回调，是结束finish的时候触发
        if (cb) this.once('finish', cb)

        // 做标识，阻止write继续调用，在dealWithNext中判断是否finish
        this.ending = true

        // 队列为空且没有正在落盘的写入
        if (this.cacheList.length === 0 && !this.isWritting) {
            this._finish()
        }
        // 队列还有数据或正在落盘中，等dealWithNext中直接调用finish处理
    }

    // 真正结束的函数，调度在end处实现
    _finish() {
        this.emit('finish')
        this.destroy()
    }

    destroy(err) {
        if (err) this.emit('error', err)
        if (this.autoClose) fs.close(this.toWriteFd, () => this.emit('close'))
    }
}


// ======验证开始======
// const rs1 = new ReadStream(path.resolve(__dirname, './example/beRead.txt'), {
//     highWaterMark: 2
// })
// const ws1 = new WriteStream(path.resolve(__dirname, './example/toWrite4.txt'), {
//     flags: 'w',
//     highWaterMark: 4
// })
// let canContinue2
// rs1.on('data', (bufChunk) => {
//     canContinue2 = ws1.write(bufChunk)
//     if (!canContinue2) {
//         console.log('手写-可读可写流配合示例-暂停读取')
//         rs1.pause()
//     }
// })
// ws1.on('drain', () => {
//     rs1.resume()
// })
// rs1.on('end', () => {
//     console.log('手写-可读可写流配合示例-读取完毕，关闭写入')
//     ws1.end()
// })
// ======验证结束======






// ======================4. 管道======================

// 创建可读和可写流
const rs = fs.createReadStream(path.resolve(__dirname, './example/beRead.txt'), {
    highWaterMark: 2
})
const ws = fs.createWriteStream(path.resolve(__dirname, './example/toWrite3.txt'), {
    flags: 'w',
    highWaterMark: 4
})

// ============4.1 使用方式============
// 本质上是rs读到的数据通过ws写入文件
rs.pipe(ws)


// ============4.2 原理============
// 可读流和可写流一起使用即为管道的原理，可以去看可读流的pipe方法

function runPipe(rs, ws) {
    // 读到数据就开始写入
    rs.on('data', (bufChunk) => {
        // 读了文件拿到buffer数据之后就开始写入
        const canContinue = ws.write(bufChunk)

        // 超出缓冲区上限之后先暂停读取
        if (!canContinue) {
            console.log('管道示例-暂停读取')
            rs.pause()
        }
    })

    // 等到所有缓存清空完毕且没有正在落盘的数据就继续读取，然后触发data执行继续写入
    ws.on('drain', () => {
        rs.resume()
    })

    // 等到要读取的文件没有数据了，一定要手动关闭
    rs.on('end', () => {
        console.log('管道示例-读取完毕，关闭写入')
        ws.end()
    })
}

runPipe(rs, ws)





// ======================5. 流的知识拓展======================

const {Readable, Writable, Duplex, Transform} = require('stream')

// ============5.1 可读流和可写流============
// 可读流和可写流其实是继承于stream模块的Readable和Writable两个父类

// 可读流：在有消费需求的时候（on('data')的时候，或者缓冲区低于highWaterMark的时候）
//        会不断调用父类Readable的read方法，而父类的read方法会调用子类的_read方法

// 可写流：用户调用父类Writable的write方法，而父类的write方法负责调度，调度后会调用子类的_write方法

// 因此用户可以自己写一个子类继承Readable或Writable，重写_read方法或_write方法，实现自定义逻辑


// （1）可读流
class MyReadStream extends Readable {
    constructor() {
        super()
        this.ind = 0
    }
    _read() {
        // 手动控制结束，push(null)会标记没有新数据了，类似emit('end')
        if (this.ind === 5) return this.push(null)

        // push在父类类似emit('data')，让data回调能够触发
        this.push(this.ind++ + '')
    }
}
const myReadStream = new MyReadStream()
myReadStream.on('data', (data) => {
    console.log('myReadStream-data:', data)
})
myReadStream.on('end', () => {
    console.log('myReadStream-end')
})


// （2）可写流
class MyWriteStream extends Writable {
    constructor() {
        super()
    }
    _write(chunk) {
        console.log('手动写的_write打印chunk:', chunk)
    }
}
const myWriteStream = new MyWriteStream()
myWriteStream.write('111')
myWriteStream.write('222')
myWriteStream.write('333')
myWriteStream.end()


// ============5.2 双工流============
// 同时拥有可读流和可写流的能力

class MyDuplex extends Duplex {
    constructor() {
        super()
    }
    _write() {

    }
    _read() {

    }
}


// ============5.3 转化流============
// 类似于流的中间件，在流的过程中对数据进行【压缩或转码】

// （1）普通写法
process.stdin.on('data', (data) => {
    console.log('读取到stdin的数据，想要做一些处理之后stdout')
    data = data.toString().toUpperCase()
    process.stdout.write(data)
})


// （2）转化流写法
class MyTransform extends Transform {
    constructor() {
        super()
    }
    _transform(chunk, encoding, cb) {
        // 中间做自己的逻辑
        chunk = chunk.toString().toUpperCase()
        // 类似于emit('data')
        this.push(chunk)
        cb()
    }
}

const myTransform = new MyTransform()
// 先把myTransform加入管道，然后绑定好ws流
process.stdin.pipe(myTransform).pipe(process.stdout)




