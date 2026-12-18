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

-- 新建数据表
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) UNIQUE,
    age INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) COMMENT '用户表';


-- 查看表的属性
SHOW CREATE TABLE users;

-- 查看表的字段的类型
DESC users


-- 基于现有的表创建一个新表(新表的变动不影响被基于的旧表)
-- 新表包含原表的数据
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



