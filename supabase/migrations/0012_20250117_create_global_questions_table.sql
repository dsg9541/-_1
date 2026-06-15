/*
# 创建全局题目数据库

## 1. 功能说明
创建一个存储所有用户询问过的题目的全局数据库，用于数据管理和分析。

## 2. 表结构

### global_questions 表
- `id` (uuid, 主键): 题目唯一标识
- `question_text` (text): 题目文本内容
- `question_image` (text): 压缩后的题目图片URL
- `answer` (text): 题目答案
- `description` (text): 解题过程
- `knowledge_types` (text[]): 知识类型标签数组
- `grade` (text): 年级信息
- `question_type` (text): 题目类型（选择题、填空题等）
- `difficulty_stars` (integer): 难度星级(1-5)
- `user_id` (uuid): 提问用户ID
- `original_question_id` (uuid): 原始题目ID（关联questions表）
- `created_at` (timestamptz): 创建时间

## 3. 权限设计
- Master: 完全访问权限（查看、下载、管理、删除）
- 管理员: 只读权限（仅查看，不能下载或修改）
- 普通用户: 无权限

## 4. RLS策略
- Master可以执行所有操作（SELECT, INSERT, UPDATE, DELETE）
- 管理员只能SELECT查看数据
- 普通用户无法访问此表
*/

-- 创建全局题目表
CREATE TABLE IF NOT EXISTS global_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_text text,
  question_image text,
  answer text,
  description text,
  knowledge_types text[],
  grade text,
  question_type text,
  difficulty_stars integer CHECK (difficulty_stars >= 0 AND difficulty_stars <= 5),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  original_question_id uuid,
  created_at timestamptz DEFAULT now()
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_global_questions_user_id ON global_questions(user_id);
CREATE INDEX IF NOT EXISTS idx_global_questions_created_at ON global_questions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_global_questions_knowledge_types ON global_questions USING GIN(knowledge_types);
CREATE INDEX IF NOT EXISTS idx_global_questions_grade ON global_questions(grade);

-- 启用RLS
ALTER TABLE global_questions ENABLE ROW LEVEL SECURITY;

-- Master可以执行所有操作
CREATE POLICY "Master has full access to global questions" ON global_questions
  FOR ALL TO authenticated USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'master'::user_role
    )
  );

-- 管理员只能查看
CREATE POLICY "Admins can view global questions" ON global_questions
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'::user_role
    )
  );
