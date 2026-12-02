// ======================链表======================

// 链表和数组的区别
// 1、链表是非连续的，好操作不好查。数组是连续的，好查不好操作
// 2、头尾插入/删除的操作：双向链表比数组的消耗小（单向链表也是从头开始找，性能和数组差不多为O(n)）


// ============1. 单向链表============
// （1）新增
// 找到index - 1的节点，让index-1的节点的next指向新节点，新节点的next指向原本inedx-1的节点的next
// 如果放在头的位置（index-1为负数），直接让头指针指向新节点，新节点的next指向原版的头节点

// （2）删除
// 找到index - 1的节点，让index-1的节点的next指向其next.next节点
// 如果删除头的位置（index-1为负数），直接让头指针指向原本头指针的下一个节点

// （3）反转链表
// 方法1：只看两个节点，摸透两个节点规律之后，遍历这个操作
// 如何反转两个节点？
// 改第一个节点：让第一个的next指向null
// 改第二个节点：让第一个的下一个的next指向第一个
// 如何遍历？
// 从后往前遍历，先深度递归到最底部，然后逐步往前递进处理两个节点

// 方法2：用两个指针
// 一个前一个后，用后节点指向前节点
// 前节点到头之后（为null），后指针指向的就是新的头


class Node {
    constructor(element, next) {
        this.element = element
        this.next = next
    }
}


class LinkedList {
    constructor() {
        this.head = null
        this.length = 0 // 链表的长度 
    }
    findNode(index) {
        if (index < 0 || index >= this.length) throw new Error('索引不能超出长度')
        if (this.head === null) throw new Error('链表为空')

        let curNode = this.head
        let ind = 0
        // 这里不能写ind <= index，是因为：
        // curNode一开始就是第0个节点，进了循环又会自动进入下一个节点，比当前ind指向的节点实际快一个，因此写少一个=条件
        while (ind < index) {
            curNode = curNode.next
            ind++
        }
        return curNode
    }

    // 对于push的场景：
    // 【单向链表的性能和数组差不多，都是从头开始找到尾巴，用双向链表（有this.tail指针的）性能更好】
    // index表示这个节点要放在index的索引上，从0开始
    add(element, index = this.length) {
        // 边界条件处理
        if (this.head === null && index !== 0) throw new Error('链表为空, 只允许从头开始添加节点')

        // 从头开始
        if (index === 0) {
            const nextNode = this.head
            this.head = new Node(element, nextNode)
        } else {
            // 找到前一个节点
            const prevNode = this.findNode(index - 1)
            // 让新节点的next指向前节点的下一个
            // 让前节点的next指向新节点
            prevNode.next = new Node(element, prevNode.next)
        }
        // 记得最后length++
        this.length++
    }
    remove(index) {
        // 边界条件处理
        if (this.head === null) throw new Error('链表已空，无法再删除')
        if (index < 0 || index >= this.length) throw new Error('索引不能超出长度，无法删除')

        // 返回被删除的节点
        let removedNode = null
        // 从头开始
        if (index === 0) {
            removedNode = this.head
            this.head = this.head.next
        } else {
            // 找到前一个节点
            const prevNode = this.findNode(index - 1)
            removedNode = prevNode.next
            prevNode.next = prevNode.next.next
        }
        // 记得最后length--
        this.length--
        return removedNode
    }

    reverse_fromTwoNode() {
        const dealWithTwoNode = (node) => {
            // 终止条件是：node为最后一个节点
            if (node === null || node.next === null) return node

            // 先继续往下遍历，到达node为倒数第二个节点为止
            // 函数返回的node就是最后一个节点
            const lastNode = dealWithTwoNode(node.next)

            // 第一个节点指向null，第二个节点的next指向第一个节点
            // node是“第一个节点”，因为会遍历到node.next.next为null就停止，node就是第一个节点即倒数第二个节点
            node.next.next = node // 第二个节点的next指向第一个节点
            node.next = null // 第一个节点指向null

            // 把最后一个节点原封不动返回去
            return lastNode
        }
        // 外部执行一次
        this.head = dealWithTwoNode(this.head)
        return this.head
    }

    reverse_fromTwoPointer() {
        let fast = this.head
        let slow = null
        while (fast !== null) {
            // 先保存下一个节点
            const nextFast = fast.next
            // 让后的next指向前
            fast.next = slow
            // 快慢指针都前进一步（先让慢指针往前走一步，防止fast被赋值覆盖掉了）
            slow = fast
            fast = nextFast
        }
        this.head = slow
        return slow
    }

    // 移除队列里面的第一个，返回节点的元素值
    shift() {
        if (this.head === null) return undefined
        return this.remove(0).element
    }
}

module.exports = LinkedList