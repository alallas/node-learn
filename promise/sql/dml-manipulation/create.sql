USE study

SHOW TABLES

DESC users

SELECT * FROM users;
SELECT * FROM users_copy;
SELECT * FROM test1;
SELECT * FROM orders;

-- 添加数据
-- 普通添加
INSERT INTO users (username, email, age, gender)
VALUES
('zyl', 'zyl@gamil.com', 28, 2),
('zxq', 'zxq12@qq.com', 20, 3);

INSERT INTO orders (user_id, amount, status)
VALUES
(1, 56000, 1),
(2, 2200, 0);

INSERT INTO test1 (aa, bb)
VALUES
(1, 2),
(20, 3);


-- 从A表筛选数据插入B表
-- A表的数据的数据约束范围要小于B表的数据约束范围
INSERT INTO users (username, email, age, gender)
SELECT username, email, age, gender  -- 这里查询的字段和添加到表的字段一一对应
FROM users_copy
WHERE age >= 30 AND username != '李四'


-- 更新数据
UPDATE users
SET created_at = CURDATE(), age = 4
WHERE id = 4



-- 删除数据
DELETE FROM users_copy
WHERE username = '李四'

