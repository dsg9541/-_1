/*
# 为题目表添加知识信息字段

## 说明
为questions表添加知识相关字段，用于存储题目的知识点类型、年级阶段和教材位置信息。

## 新增字段
- `knowledge_types` (text[]): 知识内容类型数组，如["代数", "方程", "一元二次方程"]
- `grade_level` (text): 年级/阶段，如"初中二年级"、"高中一年级"
- `textbook_location` (text): 教材位置，如"人教版数学九年级上册第21章"

## 注意事项
- 这些字段都是可选的，允许为NULL
- knowledge_types使用数组类型，支持多个知识点标签
*/

-- 添加知识信息字段
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS knowledge_types text[],
ADD COLUMN IF NOT EXISTS grade_level text,
ADD COLUMN IF NOT EXISTS textbook_location text;
