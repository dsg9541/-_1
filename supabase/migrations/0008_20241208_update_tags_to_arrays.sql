/*
# 更新题目标签为数组结构

## 说明
将题目的标签字段从单个文本改为文本数组，支持每级标签有0到多个值。
同时将难度标签改为星级难度（1-5星）。

## 修改内容
1. 删除旧的单个标签字段
2. 添加新的数组标签字段：
   - `grade_tags` (text[]): 年级标签数组，如["八年级上", "八年级下"]
   - `knowledge_type_tags` (text[]): 知识类型标签数组，如["代数", "函数"]
   - `question_type_tags` (text[]): 题目类型标签数组，如["选择题", "填空题"]
   - `difficulty_stars` (integer[]): 难度星级数组，如[3, 4] 表示3星和4星难度

## 标签层级
1. 一级标签：年级（按人教、同济等教材体系，可分上下学期）
2. 二级标签：知识类型
3. 三级标签：题目类型
4. 四级标签：难度（星级，1-5星）

## 注意事项
- 所有字段都是可选的，允许为NULL或空数组
- 使用数组类型支持多标签
*/

-- 删除旧的单个标签字段和索引
DROP INDEX IF EXISTS idx_questions_grade_tag;
DROP INDEX IF EXISTS idx_questions_knowledge_type_tag;
DROP INDEX IF EXISTS idx_questions_question_type_tag;
DROP INDEX IF EXISTS idx_questions_difficulty_tag;

ALTER TABLE questions 
DROP COLUMN IF EXISTS grade_tag,
DROP COLUMN IF EXISTS knowledge_type_tag,
DROP COLUMN IF EXISTS question_type_tag,
DROP COLUMN IF EXISTS difficulty_tag;

-- 添加新的数组标签字段
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS grade_tags text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS knowledge_type_tags text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS question_type_tags text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS difficulty_stars integer[] DEFAULT '{}';

-- 创建GIN索引以提高数组查询性能（仅对text[]类型）
CREATE INDEX IF NOT EXISTS idx_questions_grade_tags ON questions USING GIN(grade_tags);
CREATE INDEX IF NOT EXISTS idx_questions_knowledge_type_tags ON questions USING GIN(knowledge_type_tags);
CREATE INDEX IF NOT EXISTS idx_questions_question_type_tags ON questions USING GIN(question_type_tags);

-- 对integer数组使用btree索引
CREATE INDEX IF NOT EXISTS idx_questions_difficulty_stars ON questions(difficulty_stars);
