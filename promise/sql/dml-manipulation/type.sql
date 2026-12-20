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
    f4 DATETIME, -- 8字节 日期时间 YYYY-MM-DD HH:MM:SS（用的最多）
    f5 TIMESTAMP -- 4字节 日期时间 YYYY-MM-DD HH:MM:SS（在不同的时区展示不同的时间值，比较大小更快）
)

-- 不规范的写法会被转化成规范的写法
INSERT INTO test_date1 (f1) VALUES ("2022"), (2077)

-- 前面的单数字表示过了n天
INSERT INTO
    test_date1 (f2)
VALUES ("2 23:59:59"),
    ("05"),
    (CURTIME())

INSERT INTO
    test_date1 (f3)
VALUES (20220101),
    ("2077-01-01"),
    ("20270101"),
    (CURDATE())

INSERT INTO
    test_date1 (f4)
VALUES (20220101060000),
    ("2077-01-01 00:00:59"),
    (NOW()),
    (CURRENT_TIMESTAMP())

SELECT * FROM test_date1

-- 6. 字符串形式
CREATE TABLE test_char1 (
    f1 CHAR(5), -- 固定M个字符，M默认是1，如果存中文则是M*3个字节。实际长度小于M在右侧填充空格以达到M的长度。检索的时候会去掉空格。
    f2 VARCHAR(5), -- 最大M个字符，如果存中文则最大M*3个字节。实际字节数为：实际长度+1个字节（+1的字节用于记录M的长度）。M最大是65535字节，一个汉字占据3个字节，因此对于M意为最大中文字符长度是65535/3=21845
    f3 TINYTEXT, -- 实际长度+2个字节 存储长文本，单独用表存储
    f4 TEXT, -- 实际长度+2个字节 存储长文本，单独用表存储
    f5 MEDIUMTEXT, -- 实际长度+3个字节 存储长文本，单独用表存储
    f6 LONGTEXT -- 实际长度+4个字节 存储长文本，单独用表存储
)

INSERT INTO test_char1 (f1) VALUES ("你好啊小黑"), ("11111"), ('ab')

INSERT INTO test_char1 (f2) VALUES ("你好啊小黑")

INSERT INTO test_char1 (f4) VALUES ("你好啊小黑")

SELECT * FROM test_char1

-- 7. 枚举形式
CREATE TABLE test_enum1 (f1 ENUM('进行中', '已完成'))

INSERT INTO test_enum1 (f1) VALUES ("进行中"), ("已完成")

-- 使用索引添加
INSERT INTO test_enum1 (f1) VALUES (2)

SELECT * FROM test_enum1

-- 8. 集合形式
CREATE TABLE test_set1 (f1 SET('A', 'B', 'C'))

-- 存入相同的字符会自动去重
INSERT INTO test_set1 (f1) VALUES ("C,B"), ("A,B,C,A")

-- 不能添加不存在的，会报错
INSERT INTO test_set1 (f1) VALUES ("A,D")

-- 使用索引添加
INSERT INTO test_set1 (f1) VALUES (2)

SELECT * FROM test_set1





-- 9. 二进制形式
CREATE TABLE test_binary1 (
    f1 BINARY, -- 固定长度默认是1
    f2 BINARY(3), -- 固定长度
    f3 VARBINARY(3), -- 动态长度
    f4 TINYBLOB, -- 实际长度+1个字节
    f5 BLOB, -- 实际长度+2个字节
    f6 MEDIUMBLOB, -- 实际长度+3个字节
    f7 LONGBLOB -- 实际长度+4个字节
)

INSERT INTO test_binary1 (f2) VALUES ("ab")

INSERT INTO test_binary1 (f3) VALUES ("ab")

SELECT * FROM test_binary1



