// ======================二叉树======================

// ============1. 新增节点（左节点 < 父节点 < 右节点）============
// 从根节点开始，从上往下找，找到叶子节点或叶子节点的上一个，也就是【要放的位置是null】的时候停止
// 用一个指针指向当前停留的节点
// 同时记录“当前节点的父节点”和其“在父节点的左还是右”

// ============2. 三个顺序遍历树============
// 前序：中左右
// 中序：左中右
// 后序：左右中

// 用.left进入左边的叶子节点，当前的node为null的时候停止，回去上一层
// 用.right进入右边的叶子节点，当前的node为null的时候停止，回去上一层

// 我们想要什么顺序，取决于我们在哪里打印出节点



class Node {
    constructor(element, parent) {
        this.element = element
        this.parent = parent || null
        this.left = left
        this.right = right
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
        while(curNode !== null) {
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
}

const tree = new Tree()
[10, 8, 19, 6, 15, 22, 20].forEach((i) => tree.add(i))

console.dir(tree, {depth: 10000})


