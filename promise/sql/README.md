
# DCL control: 权限

创建用户并配置权限：
- 用户：
用户名是study
允许其访问的网域是localhost
密码是Study@123

- 权限：
*.*表示所有数据库的所有表
WITH GRANT OPTION表示这个账号能够给别的赋予权限


```sql
CREATE USER 'study'@'localhost' IDENTIFIED BY 'Study@123';

GRANT ALL PRIVILEGES ON *.* TO 'study'@'localhost' WITH GRANT OPTION;

FLUSH PRIVILEGES;
```

# DDL definition: 定义表结构本身


# DML manipulation: 操纵表里的数据

## 查
sql内部执行的顺序是：

- FROM 找到表
- WHERE 先筛选出需要的行，去掉无用的行
- GROUP BY 根据某个列值，把行分组
- HAVING 筛选出符合条件的组，去掉无用的组
- SELECT 筛选出需要的列，去掉无用的列
- ORDER BY 排序
- LIMIT 分页

## 数据类型
1. 整数：
（无比特表示符号）
- TINYINT 1字节（0-255或者-128-127的范围）
- SMALLINT 2字节
- MEDIUMINT 3字节
- INT 4字节
- BIGINT 8字节

2. 浮点数：
（用一个比特表示符号）
- FLOAT 单精度 4字节 (M=整数+小数位, D=小数位)
- DOUBLE 双精度 8字节 (M=整数+小数位, D=小数位)
用来运算会有精度问题


3. 定点数：DECIMAL
(M=整数+小数位, D=小数位)
M+2字节
比浮点数精准，因为内部用字符串来进行存储


4. 位：BIT
存储0和1
默认只能存储一位，可以指定上限的位数


5. 日期时间:
- YEAR 1字节 年 YYYY或YY(少用)
- TIME 3字节 时间 HH:MM:SS
- DATE 3字节 日期 YYYY-MM-DD
- DATETIME 8字节 日期时间 YYYY-MM-DD HH:MM:SS（用的最多）
- TIMESTAMP 4字节 日期时间 YYYY-MM-DD HH:MM:SS（在不同的时区展示不同的时间值，比较大小更快）


6. 文本类型：
- CHAR(M) 固定M个字符，M默认是1，如果存中文则是M*3个字节。实际长度小于M在右侧填充空格以达到M的长度。检索的时候会去掉空格。
- VARCHAR(M) 最大M个字符，如果存中文则最大M*3个字节。实际字节数为：实际长度+1个字节（+1的字节用于记录M的长度）。M最大是65535字节，一个汉字占据3个字节，因此对于M意为最大中文字符长度是65535/3=21845
- TINYTEXT 实际长度+2个字节 存储长文本，单独用表存储
- TEXT 实际长度+2个字节 存储长文本，单独用表存储
- MEDIUMTEXT 实际长度+3个字节 存储长文本，单独用表存储
- LONGTEXT 实际长度+4个字节 存储长文本，单独用表存储


7. 枚举类型：ENUM
1或2个字节



8. 集合类型：SET
1,2,3,4或8个字节
成员上限64个


9. 二进制字符串类型：
（少用，文件存在s3）
- BINARY 固定长度，默认是1
- VARBINARY(M) 动态长度
- TINYBLOB 实际长度+1个字节（存图片/音频/视频）
- BLOB 实际长度+2个字节（存图片/音频/视频）
- MEDIUMBLOB 实际长度+3个字节（存图片/音频/视频）
- LONGBLOB 实际长度+4个字节（存图片/音频/视频）







