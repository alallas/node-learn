USE study

-- 指明表的字符集, 或者指定字段的字符集
CREATE TABLE temp1 (
    id INT,
    name VARCHAR(10) CHARACTER SET 'gbk'
) CHARACTER SET 'utf8';

SELECT * FROM temp1

-- 1. 整数形式
CREATE TABLE test_int1 (
    f1 TINYINT, -- 1个字节,正常范围是-128-127,无符号范围是0-255(八个比特,第一个比特固定表示-128,其他七个比特还是正常的二进制,省去一个比特表示符号)
    f2 SMALLINT, -- 2个字节
    f3 MEDIUMINT, -- 3个字节
    f4 INTEGER, -- 4个字节
    f5 BIGINT, -- 8个字节
    f41 INTEGER UNSIGNED, -- 无符号
    f42 INTEGER(5), -- [最好不用]限定显示的宽度,五个宽度(不限制数据本身)
    f43 INTEGER(5) ZEROFILL -- [最好不用]限定显示的宽度,五个宽度,小于5宽度的就补充0(不限制数据本身).但是会自动加上unsigned,默认是正数
)

INSERT INTO test_int1 (f42, f43) VALUES (123456, 123)

SELECT * FROM test_int1

-- 2. 浮点数形式
CREATE TABLE test_double1 (
    f1 FLOAT, -- 4个字节
    f2 FLOAT(5, 2), -- 4个字节，5=整数位+小数位，2=小数位
    f3 DOUBLE, -- 8个字节
    f4 DOUBLE(5, 2) -- 8个字节，5=整数位+小数位，2=小数位
)

-- 超出小数位存储，会自动四舍五入
-- 超出整数位存储，报错
INSERT INTO test_double1 (f1, f2) VALUES (123, 123.2345)

-- 计算出来的值有误差
INSERT INTO test_double1 (f4) VALUES (1.1), (1.2)

SELECT SUM(f4), SUM(f4) = 2.3 FROM test_double1 WHERE f4 < 2

SELECT * FROM test_double1

-- 3. 定点数形式
CREATE TABLE test_decimal1 (
    f1 DECIMAL, -- 10+2个字节，默认是：10=整数位+小数位，0=小数位
    f2 DECIMAL(5, 2) -- 5+2字节，5=整数位+小数位，2=小数位
)

INSERT INTO test_decimal1 (f1, f2) VALUES (123.999, 123.689)

INSERT INTO test_decimal1 (f2) VALUES (1.1), (1.2)

SELECT SUM(f2), SUM(f2) = 2.3 FROM test_decimal1 WHERE f2 < 2

SELECT * FROM test_decimal1

-- 4. 位形式
CREATE TABLE test_bit1 (
    f1 BIT, -- 默认只能存储一位
    f2 BIT(5), -- 最大只能存储5位，最大值是31
    f3 BIT(64) -- 最大只能存储64位
)

INSERT INTO test_bit1 (f1) VALUES (1), (0)

-- 会报错
INSERT INTO test_bit1 (f2) VALUES (31), (32)

-- 把数值转化成对应的进制数
-- +0可以显示为十进制
SELECT BIN(f2), HEX(f2), f2 + 0 FROM test_bit1

SELECT * FROM test_bit1




-- 5. 日期时间形式
CREATE TABLE test_date1 (
    f1 YEAR, -- 1字节 年 YYYY或YY(少用)
    f2 TIME, -- 3字节 时间 HH:MM:SS
    f3 DATE, -- 3字节 日期 YYYY-MM-DD
    f4 DATETIME, -- 8字节 日期时间 YYYY-MM-DD HH:MM:SS
    f5 TIMESTAMP -- 4字节 日期时间 YYYY-MM-DD HH:MM:SS（在不同的时区展示不同的时间值，比较大小更快）
)

-- 不规范的写法会被转化成规范的写法
INSERT INTO test_date1 (f1) VALUES ("2022"), (2077)

-- 前面的单数字表示过了n天
INSERT INTO test_date1 (f2) VALUES ("2 23:59:59"), ("05"), (CURTIME())

INSERT INTO test_date1 (f3) VALUES (20220101), ("2077-01-01"), ("20270101"), (CURDATE())

INSERT INTO test_date1 (f4) VALUES (20220101060000), ("2077-01-01 00:00:59"), (NOW()), (CURRENT_TIMESTAMP())

SELECT * FROM test_date1



