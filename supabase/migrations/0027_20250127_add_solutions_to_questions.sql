/*
# 添加多思路支持

1. 修改表结构
- 在 `questions` 表中添加 `solutions` 字段（jsonb类型）
- 用于存储多个解题思路，每个思路包含answer和process

2. 字段说明
- `solutions`: jsonb数组，格式为 [{"answer": "答案", "process": "解题过程"}]
- 允许为null，表示没有多思路或只有单一解答

3. 注意事项
- 不影响现有数据
- 向后兼容，现有题目的solutions字段为null
*/

ALTER TABLE questions
ADD COLUMN IF NOT EXISTS solutions jsonb DEFAULT NULL;
