// 1、protoType是每个函数都有的属性，但一般构造函数才会使用。
// （js不知道哪个函数是构造函数，因此索性一次性给全部函数都加上这属性，但是箭头函数没有这个属性，因为箭头函数无法new）
// 【对象没有protoType的属性】

// [注意！]
// 如果要改函数的protoType，改完之后想要通过函数调用其protoType上的方法，做不到，prototype是给new 函数实例的对象用的，不是给函数本身自己用的
// 如果要利用函数使用protoType上的方法，改函数的__proto__

// 2、__proto__是一个对象的创造者的原型，即创造这个对象的东西的protoType。
//    __proto__本质上就是[[protoType]]，这是js自己带的内部槽，__proto__是暴露这个内部槽的访问器
// 【对象和函数都有__proto__属性(或者说是[[protoType]]内部槽)】

// 可以理解为：实例.__proto__ = 构造函数.protoType


// 3、Object.create()的原理
Object.prototype.create = function (proto, propertiesObject) {
    // 借助构造函数来创造对象：
    function F() { }       // (1)造一个构造函数
    F.protoType = proto    // (2)让构造函数的原型指向目标
    const obj = new F()    // (3)造一个实例，以便让实例继承proto的属性。
    //    即obj.__proto__ = F.protoType = proto

    if (propertiesObject !== undefined) {
        Object.defineProperties(obj, propertiesObject)
    }

    return obj
}


// 4、new 构造函数的原理
function newOperator(F, ...args) {
    // 用create方法做一个对象，目的是处理继承关系
    const obj = Object.create(F)

    // 核心：执行构造函数本身，让构造函数的this指向obj。使得构造函数的属性都挂到obj上了
    const resultFromF = F.apply(obj, args)

    // 如果构造函数返回对象或函数，直接用构造函数的返回值。
    // 否则返回新造的对象
    return ((typeof resultFromF === 'object' && resultFromF !== null) || (typeof resultFromF === 'function')) ? result : obj
}



// 5、class写法的原理
class A extends B {
    constructor() {
        super()
        this.key = 'value'
    }
    static staticFun() { }
    publicFun() { }
}

const _extends = function (A, B) {
    // 1、让A的原型为一个对象，这个对象的__proto__是B.prototype
    // Q：为啥不直接A.prototype = B.prototype
    // A：这样在我想要扩展A的原型的时候直接改了B，不方便
    A.prototype = Object.create(B.prototype)

    // 2、让a自己挂在自己的一个属性上，方便找
    A.prototype.constructor = A
}

function generateA(B) {
    // 1、定义A构造函数
    function A() {
        // （1）执行super函数
        // 执行B构造函数，把A的this给到B使用，让B的属性挂在A的this上。B函数没有返回值就用this
        // 【this本质上是指“函数的使用方”,是运行时引擎根据当时的函数使用方动态改变this的值】
        let _this = B.call(this) || this

        // （2）执行constructor的内部赋值逻辑
        _this.key = 'value'

        // （3）返回处理好的_this
        return _this
    }

    // 2、绑定A的原型，处理原型继承
    _extends(A, B)

    // 3、挂静态方法，挂在构造函数本身上
    A.staticFun = function() {}

    // 4、挂公共方法，挂在原型上（实例共享）
    A.prototype.publicFun = function() {}

    return A
}

// const A = generateA(B)
