/*
# 添加错题夹功能

## 说明
为错题本添加文件夹分类功能，允许用户创建多个错题夹来组织错题。

## 新增表
1. `wrong_question_folders` - 错题夹表
   - `id` (uuid, 主键)
   - `user_id` (uuid, 外键关联profiles)
   - `name` (text, 错题夹名称)
   - `is_default` (boolean, 是否为默认错题夹)
   - `created_at` (timestamptz, 创建时间)
   - `updated_at` (timestamptz, 更新时间)

## 表结构修改
1. `wrong_questions` 表
   - 添加 `folder_id` 字段 (uuid, 外键关联wrong_question_folders)
   - 修改唯一约束，允许同一题目存在于多个错题夹

## 安全策略
- 启用RLS
- 用户只能访问自己的错题夹
- 用户只能访问自己的错题记录

## 索引
- 为folder_id创建索引以提高查询性能
*/

-- 创建错题夹表
CREATE TABLE IF NOT EXISTS wrong_question_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_default boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- 为wrong_questions表添加folder_id字段
ALTER TABLE wrong_questions ADD COLUMN IF NOT EXISTS folder_id uuid REFERENCES wrong_question_folders(id) ON DELETE CASCADE;

-- 删除旧的唯一约束（如果存在）
ALTER TABLE wrong_questions DROP CONSTRAINT IF EXISTS wrong_questions_user_id_question_id_key;

-- 创建新的唯一约束：同一用户的同一题目可以在不同错题夹中
CREATE UNIQUE INDEX IF NOT EXISTS wrong_questions_user_question_folder_unique 
  ON wrong_questions(user_id, question_id, COALESCE(folder_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- 为folder_id创建索引
CREATE INDEX IF NOT EXISTS idx_wrong_questions_folder_id ON wrong_questions(folder_id);
CREATE INDEX IF NOT EXISTS idx_wrong_question_folders_user_id ON wrong_question_folders(user_id);

-- 启用RLS
ALTER TABLE wrong_question_folders ENABLE ROW LEVEL SECURITY;

-- 错题夹访问策略
CREATE POLICY "用户可以查看自己的错题夹" ON wrong_question_folders
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "用户可以创建自己的错题夹" ON wrong_question_folders
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的错题夹" ON wrong_question_folders
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的错题夹" ON wrong_question_folders
  FOR DELETE USING (auth.uid() = user_id);

-- 为每个现有用户创建默认错题夹
INSERT INTO wrong_question_folders (user_id, name, is_default)
SELECT id, '默认错题夹', true
FROM profiles
WHERE NOT EXISTS (
  SELECT 1 FROM wrong_question_folders 
  WHERE wrong_question_folders.user_id = profiles.id 
  AND wrong_question_folders.is_default = true
);

-- 将现有的错题记录关联到默认错题夹
UPDATE wrong_questions wq
SET folder_id = (
  SELECT id FROM wrong_question_folders wqf
  WHERE wqf.user_id = wq.user_id AND wqf.is_default = true
  LIMIT 1
)
WHERE folder_id IS NULL;
