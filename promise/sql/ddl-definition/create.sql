-- 展示目前的数据库有哪些？
SHOW DATABASES;

-- 新建数据库：
CREATE DATABASE IF NOT EXISTS study CHARACTER SET utf8mb4;

-- 查看数据库的属性:
SHOW CREATE DATABASE study;

-- 进入目标数据库，在目标数据库下操作：
USE study;

-- 展示目前的数据库下有哪些表？
SHOW TABLES;

-- CREATE
-- 新建数据表

-- 普通新建
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) UNIQUE,
    age INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) COMMENT '用户表';


CREATE TABLE orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    status TINYINT DEFAULT 0 COMMENT '0=未支付, 1=已支付',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
) COMMENT '订单表';

-- 有一个计算列，意思是这个字段是由其他字段计算而来
CREATE TABLE IF NOT EXISTS test1 (
    id INT PRIMARY KEY AUTO_INCREMENT,
    aa INT,
    bb INT,
    cc INT GENERATED ALWAYS AS (aa + bb) VIRTUAL
);

-- 查看表的属性
SHOW CREATE TABLE users;

-- 查看表的字段的类型
DESC users


-- 基于现有的表创建一个新表(新表的变动不影响被基于的旧表)
-- 新表包含原表的数据，但是只复制数据，不复制约束和索引
CREATE TABLE IF NOT EXISTS users_copy
AS
SELECT username, email, age
FROM users;

-- 定义的别名就是新表的列名
CREATE TABLE IF NOT EXISTS users_copy2
AS
SELECT u.username AS user_name, o.amount AS amo
FROM users AS u LEFT JOIN orders AS o
ON u.id = o.user_id;

-- 如果不希望新表有旧表数据，那就加一个错误的筛选(WHERE 1 = 2)
CREATE TABLE IF NOT EXISTS users_copy3
AS
SELECT username, email, age
FROM users
WHERE 1 = 2

SELECT * FROM users_copy3;


-- ALTER
-- 修改表（的列）
-- 添加字段
ALTER TABLE users_copy3
ADD COLUMN gender TINYINT DEFAULT 0 COMMENT '0=女, 1=男, 2=未知, 3=其他'

DESC users_copy3


-- 删除字段
ALTER TABLE users_copy3
DROP COLUMN email;

DESC users_copy3


-- 重命名字段
ALTER TABLE users_copy3
RENAME COLUMN username TO user_name


-- 改字段类型
ALTER TABLE users_copy3
MODIFY user_name VARCHAR(100)


-- 改名字+改类型
ALTER TABLE users_copy3
CHANGE user_name username VARCHAR(500)

-- RENAME
-- 重命名表
RENAME TABLE users_copy3 TO users_copy25

SHOW TABLES

-- DROP
-- 删除表
DROP TABLE users_copy25


-- TRUNCATE
-- 清空表
-- (无法回滚，而DELETE FROM方式清空表可以回滚)
TRUNCATE TABLE users_copy2

SELECT * FROM users_copy2




