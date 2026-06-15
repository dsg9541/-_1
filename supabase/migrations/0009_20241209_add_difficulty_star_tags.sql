/*
# 添加难度星级数组字段

## 说明
添加一个新的数组字段用于存储多个难度星级标签。
保留原有的difficulty_stars字段（单个整数）用于向后兼容。

## 修改内容
- 添加 `difficulty_star_tags` (integer[]): 难度星级标签数组

## 注意事项
- 新字段名为difficulty_star_tags（不带s），避免与原字段冲突
- 允许为NULL或空数组
*/

-- 添加难度星级标签数组字段
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS difficulty_star_tags integer[] DEFAULT '{}';

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_questions_difficulty_star_tags ON questions(difficulty_star_tags);
