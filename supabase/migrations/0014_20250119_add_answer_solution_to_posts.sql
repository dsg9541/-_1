/*
# 添加答案和解题过程字段到帖子表

## 变更说明
为forum_posts表添加answer和solution字段，用于存储题目的答案和解题过程。

## 新增字段
- `answer` (text) - 题目答案
- `solution` (text) - 解题过程

## 注意事项
- 这些字段都是可选的
- 用于分享题目时提供更详细的信息
*/

-- 添加答案字段
ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS answer text;

-- 添加解题过程字段
ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS solution text;
