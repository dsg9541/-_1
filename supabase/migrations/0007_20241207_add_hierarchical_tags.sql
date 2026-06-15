/*
# 为题目表添加分层标签字段

## 说明
为questions表添加分层标签字段，用于实现知识类型的分层筛选功能。

## 新增字段
- `grade_tag` (text): 年级标签，如"八年级上"、"八年级下"、"高一上"、"高一下"、"大一上"、"大一下"
- `knowledge_type_tag` (text): 题目知识类型标签，如"代数"、"几何"、"函数"
- `question_type_tag` (text): 题目类型标签，如"选择题"、"填空题"、"解答题"、"证明题"
- `difficulty_tag` (text): 题目难度标签，如"简单"、"中等"、"困难"

## 标签层级
1. 顶级标签：年级（按人教、同济等教材体系，分上下学期）
2. 二级标签：题目知识类型
3. 三级标签：题目类型
4. 四级标签：题目难度

## 注意事项
- 这些字段都是可选的，允许为NULL
- 标签值应该标准化，便于筛选和统计
*/

-- 添加分层标签字段
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS grade_tag text,
ADD COLUMN IF NOT EXISTS knowledge_type_tag text,
ADD COLUMN IF NOT EXISTS question_type_tag text,
ADD COLUMN IF NOT EXISTS difficulty_tag text;

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_questions_grade_tag ON questions(grade_tag);
CREATE INDEX IF NOT EXISTS idx_questions_knowledge_type_tag ON questions(knowledge_type_tag);
CREATE INDEX IF NOT EXISTS idx_questions_question_type_tag ON questions(question_type_tag);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty_tag ON questions(difficulty_tag);
