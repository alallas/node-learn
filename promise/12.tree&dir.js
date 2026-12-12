// ======================1. 二叉树======================

// ============1.1 新增节点（左节点 < 父节点 < 右节点）============
// 从根节点开始，从上往下找，找到叶子节点或叶子节点的上一个，也就是【要放的位置是null】的时候停止
// 用一个指针指向当前停留的节点
// 同时记录“当前节点的父节点”和其“在父节点的左还是右”


// ============1.2 三个顺序遍历树============
// 前序：中左右
// 中序：左中右
// 后序：左右中

// 用.left进入左边的叶子节点，当前的node为null的时候停止，回去上一层
// 用.right进入右边的叶子节点，当前的node为null的时候停止，回去上一层

// 我们想要什么顺序，取决于我们在哪里打印出节点


// ============1.3 层序遍历树============
// 把左右两个节点分别放入数组的后面，
// 然后shift一个节点出来开始处理左节点，把左节点的左右子节点继续放入数组的后面
// 然后shift一个节点出来开始处理右节点，把右节点的左右子节点继续放入数组的后面

// 考虑性能，使用一个指针，而不是shift的方式



// ============1.4 反转（镜像）二叉树============

// 层序遍历的时候，先按正常的顺序push节点
// 接着让right指向左节点，让left指向右节点
// 然后从数组拿出左节点，先push后交换指针。再拿出右节点，先push后交换指针

// 【其实"先 push 再交换"和"先交换再 push"没有区别】：
// 只要遍历，然后处理完所有节点的左右指针就行。和遍历方向无关。
// 但是不能用中序遍历，处理左子树处理完之后就交换左右子节点，等会处理右子树就乱了




class Node {
    constructor(element, parent) {
        this.element = element
        this.parent = parent || null
        this.left = null
        this.right = null
    }
}


class Tree {
    constructor() {
        this.root = null
    }

    // 原则：左节点 < 父节点 < 右节点
    add(element) {
        // 边界条件处理，数为空
        if (this.root === null) return this.root = new Node(element)

        // （1）创建一个指针，用来指向当前找到的节点
        let curNode = this.root

        // 设定一个中间变量，用来存好curNode的父亲
        // （以便在找到该放的位置时，好让curNode的父亲指向新节点）
        let parent = null
        // 设定一个中间变量，用来存好curNode是父亲的right还是left
        let rightOrLeft = null

        // 如果curNode到了null，那curNode就是新节点要放置的位置
        // 如何放置呢？
        // 让“curNode的父亲”的“left或right”指向新节点
        while (curNode !== null) {
            // 上一次的curNode就是下一次的curNode的parent
            parent = curNode

            // （2）指针移动，往下找新节点应该放置的位置
            if (element > curNode.element) {
                curNode = curNode.right
                rightOrLeft = 'right'
            } else {
                curNode = curNode.left
                rightOrLeft = 'left'
            }
        }

        // curNode为null，此时到了新节点要放置的位置
        // 新建一个节点，在对应的位置把节点挂到parent上去
        const newNode = new Node(element, parent)
        if (rightOrLeft === 'right') {
            parent.right = newNode
        } else if (rightOrLeft === 'left') {
            parent.left = newNode
        }
    }

    // 前序遍历
    preorderTraversal() {
        const traversal = (node) => {
            // 终止条件：节点为null，回到上一级
            if (node === null) return

            // 在这里打印就是前序遍历，中左右的顺序，因为一碰到节点就打印了，
            console.log('在这里打印就是前序遍历：', node.element)

            // 一直进入左边
            traversal(node.left)

            // 左边没节点了就进入右边
            traversal(node.right)
        }
        traversal(this.root)
    }

    // 中序遍历
    inorderTraversal() {
        const traversal = (node) => {
            if (node === null) return
            traversal(node.left)

            // 在这里打印就是中序遍历，左中右的顺序，从左节点出来之后先打印，然后去右。
            console.log('在这里打印就是中序遍历：', node.element)

            traversal(node.right)
        }
        traversal(this.root)
    }

    // 后序遍历
    postorderTraversal() {
        const traversal = (node) => {
            if (node === null) return
            traversal(node.left)
            traversal(node.right)

            // 在这里打印就是后序遍历，左右中的顺序，从左节点和右节点出来之后，才打印，中节点在最后。
            console.log('在这里打印就是后序遍历：', node.element)
        }
        traversal(this.root)
    }

    // 层序遍历
    levelOrderTraversal(cb) {
        if (this.root === null) return

        // （1）普通性能版
        // const arr = [this.root]
        // while(arr.length > 0) {
        //     // 从数组的顶端拿一个节点出来
        //     const curNode = arr.shift()
        //     // 把当前的节点给外部回调作为入参，外部可以借此做一些操作，比如修改节点的值
        //     cb(curNode)
        //     // 加入左子节点
        //     if (curNode.left) arr.push(curNode.left)
        //     // 加入右子节点
        //     if (curNode.right) arr.push(curNode.right)
        // }

        // （2）考虑性能版
        const arr = [this.root]
        let ind = 0
        while (ind < arr.length) {
            const curNode = arr[ind++]
            cb(curNode)
            if (curNode.left) arr.push(curNode.left)
            if (curNode.right) arr.push(curNode.right)
        }
    }

    // 反转二叉树
    reverseByLevelOrder() {
        if (this.root === null) return
        const arr = [this.root]
        let ind = 0
        while (ind < arr.length) {
            const curNode = arr[ind++]
            // 拿到节点后先正常push
            if (curNode.left) arr.push(curNode.left)
            if (curNode.right) arr.push(curNode.right)

            // 然后交换指针
            const leftNode = curNode.left
            curNode.left = curNode.right
            curNode.right = leftNode
        }
    }
}


// ======验证开始======
const tree = new Tree();
[10, 8, 19, 6, 15, 22, 20].forEach((i) => tree.add(i))

console.dir(tree, { depth: 10000 })

tree.preorderTraversal()
tree.inorderTraversal()
tree.postorderTraversal()
tree.levelOrderTraversal((node) => {
    console.log('层序遍历：', node.element)
})

tree.reverseByLevelOrder()
console.log('反转后的树：')
console.dir(tree, { depth: 10000 })
// ======验证结束======






// ======================2. 目录操作======================
// 获取文件的属性：fs.stat
// 判断文件是否文件夹：state.isDirectory
// 新建文件夹：fs.mkdir
// 删除文件夹：fs.rmdir
// 获取文件夹下所有文件：fs.readdir
// 删除文件：fs.unlink


// ============2.1 创造深层目录============
const fs = require('fs')
const path = require('path')


// （1）回调函数的写法

// 拿到每个层的目录名字，用一个指针指向当时处理的目录，指针指到最后的时候结束
// 用一个变量累积起每个层的目录，因为目录拿到的只是名字，要拿到路径需要累积

// 使用fs.stat方法，有err就创建当前目录，创建完之后继续下一层（指针移动、变量累积）
//                 没有err就直接进入下一层

function makeDir_cb(filePath, cb) {
    const pathList = filePath.split('/')

    // 用一个变量来累积已建的路径，因为路径的寻找是累积的过程
    let accumPath = ''
    // 指针控制递归进度
    let ind = 0

    // 用递归的写法而不是for循环，因为for是同步的，但是创建目录是一个个异步的，等上一个创建完，下一个才能继续
    function singleMakeDir() {
        // 终止条件：指针指向结束
        if (ind >= pathList.length) return cb()
        // 累积本次处理的目录名
        accumPath = accumPath + '/' + pathList[ind++]

        // 注意这里要用join而不是resolve，否则容易因为空片段或绝对路径产生错误
        // （一旦遇到绝对路径片段，它左边的所有参数全部作废。resolve(__dirname, 'example', '/a') 里，'/a' 是绝对路径，__dirname 和 'example' 直接被丢弃，结果变成盘符根目录下的 D:\a）
        const resolvedPath = path.join(__dirname, 'example', accumPath)

        // 判断文件是否存在
        fs.stat(resolvedPath, (err, state) => {
            if (err) {
                // 没存在的文件需要新建文件夹，新建完之后进入下一层
                fs.mkdir(resolvedPath, (err) => {
                    if (err) return cb(err)
                    singleMakeDir()
                })
            } else {
                // 已经存在的文件，直接进入下一层
                singleMakeDir()
            }
        })
    }
    // 外面执行一次
    singleMakeDir()
}

makeDir_cb('i/b/c/d', (err) => {
    if (err) return console.log('回调函数的形式递归创建文件夹-失败')
    console.log('回调函数的形式递归创建文件夹-成功')
})



// （2）同步的写法
const fs_sync = require('fs').promises

// 直接for循环，等待
async function makeDir_sync(filePath) {
    const filePathList = filePath.split('/')
    for (let i = 0; i < filePathList.length; i++) {
        const resolvedPath = path.join(__dirname, 'example', filePathList.slice(0, i + 1).join('/'))
        try {
            await fs_sync.stat(resolvedPath)
            // 没报错就是文件已经存在，直接进入下一层
        } catch {
            // 报错就是没有文件夹，创建文件夹
            // (如果创建文件夹过程中出错，会在外部的catch里面捕获，这里不用处理)
            await fs_sync.mkdir(resolvedPath)
        }
    }
}

makeDir_sync('e/b/c/d').then(() => {
    console.log('同步函数的形式递归创建文件夹-成功')
}).catch((err) => {
    console.log('同步函数的形式递归创建文件夹-失败', err)
})








// ============2.2 删除深层目录或文件============

// （1）串行-回调函数的形式

// 父子层面：纵向上递归执行deleteDir：
// 【判断文件是否存在->判断是文件夹/文件->分别处理文件夹和文件】，利用cb来通知上层我已经执行完本元素，开始执行上层的下一个元素
// 兄弟层面：横向上递归执行handleSingleLevelDir：
// 【当一个兄弟元素处理完，会执行cb通知调度器，调度器调度下一个兄弟元素继续执行】

function deleteDir(dirPath, cb) {
    // 判断这个路径是否存在
    fs.stat(dirPath, (err, state) => {
        // 要删除的路径不存在，直接退出
        if (err) return cb(err)

        // 判断是文件夹还是文件
        if (state.isDirectory()) {
            // 是文件夹
            fs.readdir(dirPath, (err, dirs) => {
                if (err) return cb(err)
                const dirsPathList = dirs.map(i => path.join(dirPath, i))
                let ind = 0
                // 【横向的兄弟层面的调度器】
                function handleBro(err) {
                    if (err) return cb(err)

                    // 当一个文件夹为空,意味着可以直接删除此文件夹，删除完之后继续执行上层的handleBro（处理上层数组的下一个元素）
                    // 当最后一个文件夹删除完毕，此时的cb就是外层用户写的cb
                    if (ind === dirsPathList.length) return fs.rmdir(dirPath, cb)
                    // 【纵向的父子封面的递归器】，子元素执行完毕，回到调度器继续执行下一个兄弟元素
                    deleteDir(dirsPathList[ind++], handleBro)
                }
                handleBro()
            })
        } else {
            // 是文件，直接删除，删除完之后执行上层的handleBro（处理上层数组的下一个元素）
            fs.unlink(dirPath, cb)
        }
    })
}

// deleteDir(path.join(__dirname, 'example', 'e'), (err) => {
//     if (err) return console.log('串行-回调写法的删除深层文件-失败', err)
//     console.log('串行-回调写法的删除深层文件-成功')
// })



// （2）并行-回调函数的形式

// 父子层：树的深入还是用递归，空文件夹和文件则直接删除
// 兄弟层：用for循环一下开启很多异步任务，每个异步任务做完之后执行cb，cb用于计数器+1，达到目标就可以删除文件夹本身

function deleteDir_all(dirPath, cb) {
    fs.stat(dirPath, (err, state) => {
        if (err) return cb(err)

        if (state.isDirectory()) {
            // 如果是文件夹
            fs.readdir(dirPath, (err, dirs) => {
                if (err) return cb(err)

                const dirsPathList = dirs.map(i => path.join(dirPath, i))
                // 如果一个文件夹本身就是空的，直接删除
                if (dirsPathList.length === 0) return fs.rmdir(dirPath, cb)

                let ind = 0
                // 是否结束（一个失败就算失败）
                let finished = false

                // 兄弟层面的调度器，类似于promise.all，有任务完成就计数器+1
                const scheduler = (err) => {
                    // 如果本层已经结束了，直接return
                    if (finished) return
                    // 有一个错误就整体结束了
                    if (err) {
                        finished = true;
                        return cb(err)
                    }
                    // 完成之后先计数，然后判断是否全部完成
                    ind++
                    if (ind >= dirsPathList.length) {
                        finished = true;
                        // 全部完成之后，直接删除本文件夹，删除完成之后通知上层
                        return fs.rmdir(dirPath, cb)
                    }
                }

                // 并行执行这一层所有子元素的异步任务，每完成一个就执行cb也即是scheduler，给计数器+1
                for (let i = 0; i < dirsPathList.length; i++) {
                    deleteDir_all(dirsPathList[i], scheduler)
                }
            })
        } else {
            // 如果是文件，直接删除
            fs.unlink(dirPath, cb)
        }
    })
}

// deleteDir_all(path.join(__dirname, 'example', 'a'), (err) => {
//     if (err) return console.log('并行-回调写法的删除深层文件-失败', err)
//     console.log('并行-回调写法的删除深层文件-成功')
// })



// （3）串行-async/await的形式
async function deleteDir_await(dirPath) {
    const state = await fs_sync.stat(dirPath)
    if (state.isDirectory()) {
        const dirs = await fs_sync.readdir(dirPath)
        const dirsPathList = dirs.map(i => path.join(dirPath, i))
        // 如果是空文件夹就直接删除，删除完之后直接退出
        // 【这一行不写也行，因为如果没有子元素，for循环不执行，直接到下方的rmdir(dirPath)】
        if (dirsPathList.length === 0) {
            await fs_sync.rmdir(dirPath)
            return
        }
        // 串行删除子元素
        for (const dirsPath of dirsPathList) {
            await deleteDir_await(dirsPath)
        }
        // 所有子元素删除完毕就删除自己本身
        await fs_sync.rmdir(dirPath)
    } else {
        // 如果是文件就直接删除
        await fs_sync.unlink(dirPath)
    }
}

deleteDir_await(path.join(__dirname, 'example', 't7')).then(() => {
    console.log('串行-async/await的形式的删除深层文件-成功')
}).catch((err) => {
    console.log('串行-async/await的形式的删除深层文件-失败', err)
})


// （4）并行-async/await的形式
async function deleteDir_all_await(dirPath) {
    const state = await fs_sync.stat(dirPath)
    if (state.isDirectory()) {
        const dirs = await fs_sync.readdir(dirPath)
        const dirsDirTaskList = dirs.map(i => deleteDir_all_await(path.join(dirPath, i)))
        // 等待本层所有子任务完毕
        await Promise.all(dirsDirTaskList)
        // 然后删除自己
        await fs_sync.rmdir(dirPath)
    } else {
        // 如果是文件立刻删除
        await fs_sync.unlink(dirPath)
    }
}


// deleteDir_all_await(path.join(__dirname, 'example', 'f')).then(() => {
//     console.log('并行-async/await的形式的删除深层文件-成功')
// }).catch((err) => {
//     console.log('并行-async/await的形式的删除深层文件-失败', err)
// })



// （5）串行-广度遍历（层序遍历）

// 层序遍历让所有的儿子在父亲后面，如果我们拿到完整层序遍历后的数组，从数组后面开始一个个删除就可以

async function deleteDir_level_await(dirPath) {
    // 定一个数组用来收集层序的文件，isDir默认为true
    let levelArr = [{path: dirPath, isDir: true}]
    // 定一个层序遍历的指针
    let indForLevel = 0

    // 层序收集文件
    while (indForLevel < levelArr.length) {
        const curFile = levelArr[indForLevel++]
        const state = await fs_sync.stat(curFile.path)

        // 如果是一个文件夹，就把子元素放入数组的后面，后续指针会往后继续处理这些子元素
        if (state.isDirectory()) {
            // 先更新下属性
            curFile.isDir = true
            // 然后开始读取子元素，逐一加入数组
            const dirs = await fs_sync.readdir(curFile.path)
            const dirsPathList = dirs.map(i => ({path: path.join(curFile.path, i), isDir: true}))
            levelArr.push(...dirsPathList)
        } else {
            // 如果是一个文件，啥也不用做，只需要更新属性就行。
            // 因为这个文件的path已经在数组里面了
            curFile.isDir = false
        }
    }

    // 此时已经收集好所有的path，从后面往前面删除就行
    // 定一个删除的指针
    let indForDelete = levelArr.length - 1
    while(indForDelete >= 0) {
        const file = levelArr[indForDelete--]
        if (file.isDir) {
            await fs_sync.rmdir(file.path)
        } else {
            await fs_sync.unlink(file.path)
        }
    }
}

deleteDir_level_await(path.join(__dirname, 'example', 'f')).then(() => {
    console.log('串行-广度遍历的删除深层文件-成功')
}).catch((err) => {
    console.log('串行-广度遍历的删除深层文件-失败', err)
})






/*
// 总结下：
// 1、串行：等待一个任务完成才进行下一个

// （1）同步写法：指针调度
// 由指针进行调度，一个任务完成之后，指针移动到下一个
for (let i = 0; i < length; i++) {
    const res = await task()
}

// （2）异步写法：调度器靠cb调度
// 我们用调度器来控制任务走向，当一个异步任务完成会调用cb，即执行调度器本身，由调度器调度下一个任务
// 其中的异步任务类似于node所有api的cb写法
let ind = 0
function scheduler() {
    if ('到达末尾了') return '结束处理' // 任务结束之后，做收尾逻辑
    task(ind++, scheduler) // 异步任务结束之后，调用cb(即scheduler)告诉调度器我干完了，调度器继续调度干下一个任务
}
scheduler()


// 2、并行：多个任务一起执行，每个任务完成之后，计时器加一
// 由计数器来进行调度，计数器达到预期就是所有任务完成了
const arr = []
for (let i = 0; i < length; i++) {
    tasks[i].then((data) => {
        arr.push(data)
        if (arr.length === length) {
            console.log('所有任务完成')
        }
    })
}


// 3、串行执行树结构的任务
// 在树结构里面串行处理异步任务（等子元素处理完再处理父亲元素）
function task(node, cb) {
    if (!node) return cb() // 递归触底了，通知上一级自己做完了，cb就是上一级的“继续做”的按钮

    const childList = node.children
    let ind = 0

    console.log('在这里执行就是先处理父亲，然后再处理子元素')

    // 【兄弟层面】的调度器，调度一层的所有子元素的执行顺序
    const scheduler = () => {
        // 这一层的所有兄弟节点做完了，执行回调告诉树结构的上一层做完了，继续执行上一层的下一个元素
        // 当最后一个元素处理完毕，此时的cb就是外层用户写的cb
        if (ind >= childList.length) {
            console.log('在这里执行就是处理完子元素再处理父元素');
            return cb()
        }
        // 【子元素层面】的递归器，子元素同样执行异步任务，做完之后执行cb即scheduler告诉【兄弟层面】的调度器，要调度下一个兄弟元素了
        task(childList[ind++], scheduler)
    }
    scheduler()
}
*/



