/*
# 修复favorites表的唯一约束

## 问题
当前favorites表有UNIQUE(user_id, question_id)约束，这会阻止同一个题目被添加到多个收藏夹。

## 解决方案
1. 删除旧的UNIQUE(user_id, question_id)约束
2. 添加新的UNIQUE(user_id, question_id, folder_id)约束

## 影响
- 允许同一个题目存在于多个收藏夹中
- 但同一个题目在同一个收藏夹中只能出现一次
*/

-- 删除旧的唯一约束
ALTER TABLE favorites DROP CONSTRAINT IF EXISTS favorites_user_id_question_id_key;

-- 添加新的唯一约束
ALTER TABLE favorites ADD CONSTRAINT favorites_user_id_question_id_folder_id_key 
  UNIQUE(user_id, question_id, folder_id);
