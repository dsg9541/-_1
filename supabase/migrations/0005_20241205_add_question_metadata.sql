/*
# 添加题目元数据字段

1. 修改表结构
- `questions` 表添加以下字段：
  - `grade` (text) - 年级（如：小学、初中、高中、大学等）
  - `question_type` (text) - 题目类型（如：选择题、填空题、解答题等）
  - `difficulty_stars` (integer) - 难度星级（1-5星）

2. 说明
- 这些字段都是可选的，用于更好地分类和筛选题目
- difficulty_stars 使用1-5的整数表示难度等级
*/

-- 添加年级字段
ALTER TABLE questions ADD COLUMN IF NOT EXISTS grade text;

-- 添加题目类型字段
ALTER TABLE questions ADD COLUMN IF NOT EXISTS question_type text;

-- 添加难度星级字段（1-5星）
ALTER TABLE questions ADD COLUMN IF NOT EXISTS difficulty_stars integer CHECK (difficulty_stars >= 1 AND difficulty_stars <= 5);

-- 添加索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_questions_grade ON questions(grade);
CREATE INDEX IF NOT EXISTS idx_questions_question_type ON questions(question_type);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty_stars ON questions(difficulty_stars);
