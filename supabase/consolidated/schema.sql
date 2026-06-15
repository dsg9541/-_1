-- ============================================================
-- 慧解 数据库完整 Schema（整合版）
-- 由 34 个迁移文件按逻辑依赖顺序合并生成
-- 生成时间：2025-02-01
-- ============================================================

-- ============================================================
-- [0001_20241201_init_database.sql]
-- ============================================================

/*
# 初始化慧解数据库

## 1. 新建表

### profiles - 用户信息表
- `id` (uuid, primary key) - 用户ID，关联auth.users
- `phone` (text, unique) - 手机号
- `email` (text) - 邮箱
- `custom_id` (text, unique) - 用户自定义ID
- `role` (user_role, default: 'user') - 用户角色：user/admin/master
- `avatar_url` (text) - 头像URL
- `created_at` (timestamptz, default: now()) - 创建时间

### forum_posts - 论坛帖子表
- `id` (uuid, primary key) - 帖子ID
- `user_id` (uuid, foreign key) - 发帖用户ID
- `title` (text, not null) - 帖子标题
- `content` (text, not null) - 帖子内容
- `view_count` (integer, default: 0) - 浏览次数
- `created_at` (timestamptz, default: now()) - 创建时间
- `updated_at` (timestamptz, default: now()) - 更新时间

### forum_comments - 论坛评论表
- `id` (uuid, primary key) - 评论ID
- `post_id` (uuid, foreign key) - 帖子ID
- `user_id` (uuid, foreign key) - 评论用户ID
- `content` (text, not null) - 评论内容
- `created_at` (timestamptz, default: now()) - 创建时间

### questions - 题目记录表
- `id` (uuid, primary key) - 题目ID
- `user_id` (uuid, foreign key) - 用户ID
- `question_text` (text) - 题目文本
- `question_image` (text) - 题目图片URL
- `answer` (text) - 答案
- `api_used` (text) - 使用的API
- `created_at` (timestamptz, default: now()) - 创建时间

### favorites - 收藏夹表
- `id` (uuid, primary key) - 收藏ID
- `user_id` (uuid, foreign key) - 用户ID
- `question_id` (uuid, foreign key) - 题目ID
- `created_at` (timestamptz, default: now()) - 创建时间

### wrong_questions - 错题本表
- `id` (uuid, primary key) - 错题ID
- `user_id` (uuid, foreign key) - 用户ID
- `question_id` (uuid, foreign key) - 题目ID
- `note` (text) - 笔记
- `created_at` (timestamptz, default: now()) - 创建时间

### api_configs - API配置表
- `id` (uuid, primary key) - 配置ID
- `name` (text, not null) - API名称
- `endpoint` (text, not null) - API端点
- `api_key` (text) - API密钥
- `is_active` (boolean, default: true) - 是否启用
- `description` (text) - 描述
- `created_at` (timestamptz, default: now()) - 创建时间

## 2. 安全策略

### profiles表
- 公开读取所有用户基本信息
- 用户可以更新自己的资料
- 管理员可以修改用户角色

### forum_posts表
- 所有人可以查看帖子
- 登录用户可以创建帖子
- 用户可以编辑和删除自己的帖子
- 管理员可以删除任何帖子

### forum_comments表
- 所有人可以查看评论
- 登录用户可以创建评论
- 用户可以删除自己的评论
- 管理员可以删除任何评论

### questions表
- 用户只能查看和管理自己的题目记录

### favorites表
- 用户只能查看和管理自己的收藏

### wrong_questions表
- 用户只能查看和管理自己的错题

### api_configs表
- 所有人可以查看启用的API配置
- 只有管理员可以管理API配置

## 3. 触发器

- 创建触发器，使第一个注册的用户自动成为master角色
*/

-- 创建用户角色枚举类型
CREATE TYPE user_role AS ENUM ('user', 'admin', 'master');

-- 创建profiles表
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone text UNIQUE,
  email text,
  custom_id text UNIQUE,
  role user_role DEFAULT 'user'::user_role NOT NULL,
  avatar_url text,
  created_at timestamptz DEFAULT now()
);

-- 创建forum_posts表
CREATE TABLE IF NOT EXISTS forum_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  view_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 创建forum_comments表
CREATE TABLE IF NOT EXISTS forum_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES forum_posts(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- 创建questions表
CREATE TABLE IF NOT EXISTS questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  question_text text,
  question_image text,
  answer text,
  api_used text,
  created_at timestamptz DEFAULT now()
);

-- 创建favorites表
CREATE TABLE IF NOT EXISTS favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  question_id uuid REFERENCES questions(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, question_id)
);

-- 创建wrong_questions表
CREATE TABLE IF NOT EXISTS wrong_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  question_id uuid REFERENCES questions(id) ON DELETE CASCADE NOT NULL,
  note text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, question_id)
);

-- 创建api_configs表
CREATE TABLE IF NOT EXISTS api_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  endpoint text NOT NULL,
  api_key text,
  is_active boolean DEFAULT true,
  description text,
  created_at timestamptz DEFAULT now()
);
-- 兼容旧环境：确保 api_configs 所有字段均存在（CREATE TABLE IF NOT EXISTS 若表已存在会跳过建表）
ALTER TABLE api_configs ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE api_configs ADD COLUMN IF NOT EXISTS endpoint text;
ALTER TABLE api_configs ADD COLUMN IF NOT EXISTS api_key text;
ALTER TABLE api_configs ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;
ALTER TABLE api_configs ADD COLUMN IF NOT EXISTS description text;

-- 启用RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE wrong_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_configs ENABLE ROW LEVEL SECURITY;

-- 创建辅助函数：检查是否为管理员或master
CREATE OR REPLACE FUNCTION is_admin_or_master(uid uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = uid AND p.role IN ('admin', 'master')
  );
$$;

-- profiles表策略
CREATE POLICY "所有人可以查看用户基本信息" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "用户可以更新自己的资料" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "管理员可以更新用户角色" ON profiles
  FOR UPDATE USING (is_admin_or_master(auth.uid()));

-- forum_posts表策略
CREATE POLICY "所有人可以查看帖子" ON forum_posts
  FOR SELECT USING (true);

CREATE POLICY "登录用户可以创建帖子" ON forum_posts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的帖子" ON forum_posts
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的帖子" ON forum_posts
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "管理员可以删除任何帖子" ON forum_posts
  FOR DELETE USING (is_admin_or_master(auth.uid()));

-- forum_comments表策略
CREATE POLICY "所有人可以查看评论" ON forum_comments
  FOR SELECT USING (true);

CREATE POLICY "登录用户可以创建评论" ON forum_comments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的评论" ON forum_comments
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "管理员可以删除任何评论" ON forum_comments
  FOR DELETE USING (is_admin_or_master(auth.uid()));

-- questions表策略
CREATE POLICY "用户可以查看自己的题目" ON questions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "用户可以创建题目" ON questions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的题目" ON questions
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的题目" ON questions
  FOR DELETE USING (auth.uid() = user_id);

-- favorites表策略
CREATE POLICY "用户可以查看自己的收藏" ON favorites
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "用户可以添加收藏" ON favorites
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的收藏" ON favorites
  FOR DELETE USING (auth.uid() = user_id);

-- wrong_questions表策略
CREATE POLICY "用户可以查看自己的错题" ON wrong_questions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "用户可以添加错题" ON wrong_questions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的错题" ON wrong_questions
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的错题" ON wrong_questions
  FOR DELETE USING (auth.uid() = user_id);

-- api_configs表策略
CREATE POLICY "所有人可以查看启用的API" ON api_configs
  FOR SELECT USING (is_active = true);

CREATE POLICY "管理员可以管理API配置" ON api_configs
  FOR ALL USING (is_admin_or_master(auth.uid()));

-- 创建触发器函数：第一个用户成为master
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  IF OLD.confirmed_at IS NULL AND NEW.confirmed_at IS NOT NULL THEN
    SELECT COUNT(*) INTO user_count FROM profiles;
    INSERT INTO profiles (id, phone, email, role)
    VALUES (
      NEW.id,
      NEW.phone,
      NEW.email,
      CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'admin'::user_role END
    );
  END IF;
  RETURN NEW;
END;
$$;

-- 绑定触发器
DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- 插入默认API配置
INSERT INTO api_configs (name, endpoint, description, is_active) VALUES
  ('文心一言多模态', '/api/miaoda/runtime/apicenter/source/proxy/erniemultimodalchat', '支持文本和图像输入的多模态大模型，适合解答各类题目', true),
  ('通用文字识别', '/api/miaoda/runtime/apicenter/source/proxy/6KmAKxK9aE29irAwt32QRk', '高精度OCR识别，可识别图片中的文字内容', true),
  ('图像内容理解', '/api/miaoda/runtime/apicenter/source/proxy/imageunderstanding', '深度理解图像内容，适合分析复杂图表和场景', true);


-- ============================================================
-- [0002_20241202_add_question_description.sql]
-- ============================================================

/*
# 添加题目描述字段

## 变更说明
为questions表添加description字段，用于存储AI生成的简短题目描述（10字以内）

## 表结构变更
- questions表
  - 新增字段：description (text) - AI生成的简短题目描述

## 说明
此字段将在保存题目时由AI自动生成，用于在学习记录界面快速预览题目内容
*/

-- 添加description字段到questions表
ALTER TABLE questions ADD COLUMN IF NOT EXISTS description text;


-- ============================================================
-- [0003_20241203_add_favorite_folders.sql]
-- ============================================================

/*
# 添加自定义收藏夹功能

## 1. 新建表

### favorite_folders - 收藏夹表
- `id` (uuid, primary key, default: gen_random_uuid()) - 收藏夹ID
- `user_id` (uuid, foreign key, not null) - 用户ID
- `name` (text, not null) - 收藏夹名称
- `is_default` (boolean, default: false) - 是否为默认收藏夹
- `created_at` (timestamptz, default: now()) - 创建时间
- `updated_at` (timestamptz, default: now()) - 更新时间

## 2. 修改favorites表
- 添加 `folder_id` (uuid, foreign key) - 收藏夹ID，关联favorite_folders表

## 3. 安全策略
- 用户只能查看和管理自己的收藏夹
- 每个用户必须有一个默认收藏夹

## 4. 触发器
- 创建用户时自动创建默认收藏夹
*/

-- 创建收藏夹表
CREATE TABLE IF NOT EXISTS favorite_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 为favorites表添加folder_id字段
ALTER TABLE favorites ADD COLUMN IF NOT EXISTS folder_id uuid REFERENCES favorite_folders(id) ON DELETE SET NULL;

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_favorite_folders_user_id ON favorite_folders(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_folder_id ON favorites(folder_id);

-- 启用RLS
ALTER TABLE favorite_folders ENABLE ROW LEVEL SECURITY;

-- 收藏夹安全策略：用户只能查看和管理自己的收藏夹
CREATE POLICY "用户可以查看自己的收藏夹" ON favorite_folders
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "用户可以创建自己的收藏夹" ON favorite_folders
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的收藏夹" ON favorite_folders
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的收藏夹" ON favorite_folders
  FOR DELETE USING (auth.uid() = user_id AND is_default = false);

-- 创建触发器函数：为新用户自动创建默认收藏夹
CREATE OR REPLACE FUNCTION create_default_favorite_folder()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO favorite_folders (user_id, name, is_default)
  VALUES (NEW.id, '默认收藏夹', true);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建触发器
DROP TRIGGER IF EXISTS on_profile_created_create_folder ON profiles;
CREATE TRIGGER on_profile_created_create_folder
  AFTER INSERT ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION create_default_favorite_folder();

-- 为现有用户创建默认收藏夹
INSERT INTO favorite_folders (user_id, name, is_default)
SELECT id, '默认收藏夹', true
FROM profiles
WHERE NOT EXISTS (
  SELECT 1 FROM favorite_folders WHERE favorite_folders.user_id = profiles.id AND is_default = true
);

-- 更新现有收藏记录，关联到默认收藏夹
UPDATE favorites f
SET folder_id = (
  SELECT id FROM favorite_folders
  WHERE user_id = f.user_id AND is_default = true
  LIMIT 1
)
WHERE folder_id IS NULL;


-- ============================================================
-- [0004_20241204_fix_favorites_unique_constraint.sql]
-- ============================================================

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


-- ============================================================
-- [0005_20241205_add_question_metadata.sql]
-- ============================================================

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


-- ============================================================
-- [0006_20241206_add_wrong_question_folders.sql]
-- ============================================================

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


-- ============================================================
-- [0007_20241207_add_hierarchical_tags.sql]
-- ============================================================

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


-- ============================================================
-- [0008_20241208_update_tags_to_arrays.sql]
-- ============================================================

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


-- ============================================================
-- [0009_20241209_add_difficulty_star_tags.sql]
-- ============================================================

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


-- ============================================================
-- [0010_20250117_add_knowledge_fields.sql]
-- ============================================================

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


-- ============================================================
-- [0011_20250117_add_avatar_and_api_config.sql]
-- ============================================================

/*
# 添加用户头像和API配置功能

## 1. 新增字段
- `profiles` 表
  - `avatar_url` (text, nullable) - 用户头像URL（如果已存在则跳过）

## 2. 新增表
- `api_config`
  - `id` (uuid, primary key) - 配置ID
  - `api_name` (text, not null, unique) - API名称
  - `is_enabled` (boolean, default: true) - 是否启用记录
  - `created_at` (timestamptz, default: now()) - 创建时间
  - `updated_at` (timestamptz, default: now()) - 更新时间

## 3. 存储桶
- 创建 `app-6x826ywhcwe9_avatars` 存储桶用于存储用户头像
- 设置公开访问权限
- 限制文件大小为1MB

## 4. 辅助函数
- `is_master(uid uuid)` - 检查用户是否为Master

## 5. 安全策略
- 用户可以上传和更新自己的头像
- 用户可以查看所有头像（公开访问）
- 只有Master可以管理API配置
- 所有认证用户可以查看API配置

## 6. 说明
- 头像存储在Supabase Storage中
- API配置用于控制哪些API的数据会被记录到题目数据库
- Master可以在数据库管理页面控制API记录开关
*/

-- 添加头像字段到profiles表（如果不存在）
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'avatar_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN avatar_url text;
  END IF;
END $$;

-- 创建is_master辅助函数
CREATE OR REPLACE FUNCTION is_master(uid uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = uid AND p.role = 'master'
  );
$$;

-- 创建API配置表
CREATE TABLE IF NOT EXISTS api_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_name text NOT NULL UNIQUE,
  is_enabled boolean DEFAULT true NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 为API配置表启用RLS
ALTER TABLE api_config ENABLE ROW LEVEL SECURITY;

-- Master可以完全管理API配置
CREATE POLICY "Master can manage api_config" ON api_config
  FOR ALL TO authenticated USING (is_master(auth.uid()));

-- 所有认证用户可以查看API配置
CREATE POLICY "Authenticated users can view api_config" ON api_config
  FOR SELECT TO authenticated USING (true);

-- 创建存储桶
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'app-6x826ywhcwe9_avatars',
  'app-6x826ywhcwe9_avatars',
  true,
  1048576,
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 存储桶策略：用户可以上传自己的头像
CREATE POLICY "Users can upload own avatar" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'app-6x826ywhcwe9_avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- 存储桶策略：用户可以更新自己的头像
CREATE POLICY "Users can update own avatar" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'app-6x826ywhcwe9_avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- 存储桶策略：用户可以删除自己的头像
CREATE POLICY "Users can delete own avatar" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'app-6x826ywhcwe9_avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- 存储桶策略：所有人可以查看头像（公开访问）
CREATE POLICY "Anyone can view avatars" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'app-6x826ywhcwe9_avatars');


-- ============================================================
-- [0012_20250117_create_global_questions_table.sql]
-- ============================================================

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


-- ============================================================
-- [0013_20250117_enhance_forum_posts.sql]
-- ============================================================

/*
# 增强论坛帖子功能

## 说明
为论坛帖子表添加图片上传和题目引用功能，支持用户发布包含图片和引用题目的帖子。

## 1. 新增字段
- `forum_posts`
  - `images` (text[], 可选) - 帖子图片URL数组
  - `referenced_question_id` (uuid, 可选) - 引用的题目ID（来自questions表）
  - `tags` (text[], 可选) - 帖子标签数组

## 2. 安全策略
- 所有用户可以查看帖子（SELECT）
- 已登录用户可以创建帖子（INSERT）
- 用户只能更新和删除自己的帖子（UPDATE, DELETE）
- 管理员和Master可以删除任何帖子

## 3. 索引优化
- 为title和content字段创建全文搜索索引
- 为tags字段创建GIN索引以支持数组搜索
*/

-- 添加新字段到forum_posts表
ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS images text[],
ADD COLUMN IF NOT EXISTS referenced_question_id uuid REFERENCES questions(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS tags text[];

-- 创建全文搜索索引
CREATE INDEX IF NOT EXISTS forum_posts_title_search_idx ON forum_posts USING gin(to_tsvector('simple', title));
CREATE INDEX IF NOT EXISTS forum_posts_content_search_idx ON forum_posts USING gin(to_tsvector('simple', content));

-- 创建标签索引
CREATE INDEX IF NOT EXISTS forum_posts_tags_idx ON forum_posts USING gin(tags);

-- 创建引用题目索引
CREATE INDEX IF NOT EXISTS forum_posts_referenced_question_idx ON forum_posts(referenced_question_id);

-- 启用RLS
ALTER TABLE forum_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_comments ENABLE ROW LEVEL SECURITY;

-- 删除旧策略（如果存在）
DROP POLICY IF EXISTS "Anyone can view posts" ON forum_posts;
DROP POLICY IF EXISTS "Authenticated users can create posts" ON forum_posts;
DROP POLICY IF EXISTS "Users can update own posts" ON forum_posts;
DROP POLICY IF EXISTS "Users can delete own posts" ON forum_posts;
DROP POLICY IF EXISTS "Admins can delete any post" ON forum_posts;

DROP POLICY IF EXISTS "Anyone can view comments" ON forum_comments;
DROP POLICY IF EXISTS "Authenticated users can create comments" ON forum_comments;
DROP POLICY IF EXISTS "Users can update own comments" ON forum_comments;
DROP POLICY IF EXISTS "Users can delete own comments" ON forum_comments;
DROP POLICY IF EXISTS "Admins can delete any comment" ON forum_comments;

-- 帖子策略
CREATE POLICY "Anyone can view posts" ON forum_posts
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can create posts" ON forum_posts
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own posts" ON forum_posts
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own posts" ON forum_posts
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Admins can delete any post" ON forum_posts
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'master')
    )
  );

-- 评论策略
CREATE POLICY "Anyone can view comments" ON forum_comments
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can create comments" ON forum_comments
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own comments" ON forum_comments
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own comments" ON forum_comments
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Admins can delete any comment" ON forum_comments
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'master')
    )
  );


-- ============================================================
-- [0014_20250119_add_answer_solution_to_posts.sql]
-- ============================================================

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


-- ============================================================
-- [0015_20250119_add_messages_reactions_reports.sql]
-- ============================================================

/*
# 添加站内信、点赞点踩、举报功能

## 说明
为慧解平台添加站内信箱、多级评论、点赞点踩和举报功能。

## 1. 新增表

### messages (站内信)
- `id` (uuid, primary key)
- `sender_id` (uuid, 发送者ID，可为null表示系统消息)
- `receiver_id` (uuid, 接收者ID)
- `title` (text, 消息标题)
- `content` (text, 消息内容)
- `type` (text, 消息类型: 'system', 'user', 'report')
- `is_read` (boolean, 是否已读，默认false)
- `related_post_id` (uuid, 相关帖子ID，可选)
- `related_comment_id` (uuid, 相关评论ID，可选)
- `created_at` (timestamptz)

### post_reactions (帖子点赞点踩)
- `id` (uuid, primary key)
- `post_id` (uuid, 帖子ID)
- `user_id` (uuid, 用户ID)
- `reaction_type` (text, 'like' 或 'dislike')
- `created_at` (timestamptz)
- UNIQUE(post_id, user_id) - 每个用户对每个帖子只能有一个反应

### comment_reactions (评论点赞点踩)
- `id` (uuid, primary key)
- `comment_id` (uuid, 评论ID)
- `user_id` (uuid, 用户ID)
- `reaction_type` (text, 'like' 或 'dislike')
- `created_at` (timestamptz)
- UNIQUE(comment_id, user_id) - 每个用户对每个评论只能有一个反应

## 2. 修改forum_comments表
- 添加 `parent_comment_id` (uuid, 可选) - 父评论ID，用于二级评论
- 添加 `images` (text[], 可选) - 评论图片（仅一级评论可用）

## 3. 安全策略
- messages: 用户只能查看自己收到的消息，管理员和master可以查看所有消息
- reactions: 用户可以添加/删除自己的反应，所有人可以查看
- 举报消息自动发送给所有管理员和master

## 4. 索引优化
- 为消息表创建接收者和已读状态索引
- 为反应表创建用户和内容索引
*/

-- 创建站内信表
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  receiver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  type text NOT NULL DEFAULT 'user' CHECK (type IN ('system', 'user', 'report')),
  is_read boolean DEFAULT false,
  related_post_id uuid REFERENCES forum_posts(id) ON DELETE SET NULL,
  related_comment_id uuid REFERENCES forum_comments(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- 创建帖子点赞点踩表
CREATE TABLE IF NOT EXISTS post_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES forum_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reaction_type text NOT NULL CHECK (reaction_type IN ('like', 'dislike')),
  created_at timestamptz DEFAULT now(),
  UNIQUE(post_id, user_id)
);

-- 创建评论点赞点踩表
CREATE TABLE IF NOT EXISTS comment_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES forum_comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reaction_type text NOT NULL CHECK (reaction_type IN ('like', 'dislike')),
  created_at timestamptz DEFAULT now(),
  UNIQUE(comment_id, user_id)
);

-- 修改forum_comments表，添加多级评论和图片支持
ALTER TABLE forum_comments 
ADD COLUMN IF NOT EXISTS parent_comment_id uuid REFERENCES forum_comments(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS images text[];

-- 创建索引
CREATE INDEX IF NOT EXISTS messages_receiver_idx ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS messages_is_read_idx ON messages(is_read);
CREATE INDEX IF NOT EXISTS messages_type_idx ON messages(type);
CREATE INDEX IF NOT EXISTS messages_created_at_idx ON messages(created_at DESC);

CREATE INDEX IF NOT EXISTS post_reactions_post_idx ON post_reactions(post_id);
CREATE INDEX IF NOT EXISTS post_reactions_user_idx ON post_reactions(user_id);

CREATE INDEX IF NOT EXISTS comment_reactions_comment_idx ON comment_reactions(comment_id);
CREATE INDEX IF NOT EXISTS comment_reactions_user_idx ON comment_reactions(user_id);

CREATE INDEX IF NOT EXISTS forum_comments_parent_idx ON forum_comments(parent_comment_id);

-- 启用RLS
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_reactions ENABLE ROW LEVEL SECURITY;

-- 站内信策略
CREATE POLICY "Users can view their own messages" ON messages
  FOR SELECT USING (auth.uid() = receiver_id OR auth.uid() = sender_id);

CREATE POLICY "Admins can view all messages" ON messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'master')
    )
  );

CREATE POLICY "Users can send messages" ON messages
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id OR sender_id IS NULL);

CREATE POLICY "Users can update their received messages" ON messages
  FOR UPDATE USING (auth.uid() = receiver_id);

CREATE POLICY "Users can delete their received messages" ON messages
  FOR DELETE USING (auth.uid() = receiver_id);

-- 帖子点赞点踩策略
CREATE POLICY "Anyone can view post reactions" ON post_reactions
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can add reactions" ON post_reactions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own reactions" ON post_reactions
  FOR DELETE USING (auth.uid() = user_id);

-- 评论点赞点踩策略
CREATE POLICY "Anyone can view comment reactions" ON comment_reactions
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can add reactions" ON comment_reactions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own reactions" ON comment_reactions
  FOR DELETE USING (auth.uid() = user_id);

-- 创建函数：发送举报消息给所有管理员和master
CREATE OR REPLACE FUNCTION send_report_to_admins(
  p_title text,
  p_content text,
  p_sender_id uuid,
  p_related_post_id uuid DEFAULT NULL,
  p_related_comment_id uuid DEFAULT NULL
) RETURNS void AS $$
DECLARE
  admin_record RECORD;
BEGIN
  FOR admin_record IN 
    SELECT id FROM profiles WHERE role IN ('admin', 'master')
  LOOP
    INSERT INTO messages (sender_id, receiver_id, title, content, type, related_post_id, related_comment_id)
    VALUES (p_sender_id, admin_record.id, p_title, p_content, 'report', p_related_post_id, p_related_comment_id);
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================
-- [0016_20250119_add_post_id_and_view_tracking.sql]
-- ============================================================

/*
# 添加帖子ID和观看量追踪功能

## 说明
为论坛帖子添加自增ID和观看量追踪功能，确保帖子ID唯一且连续，删除帖子时ID不重复使用。
同时添加观看量控制，同一用户每天只能为同一帖子增加一次观看量。

## 1. 新增字段和序列
- `forum_posts`
  - `post_id` (integer, 唯一) - 帖子自增ID，从1开始
  - `view_count` (integer, 默认0) - 帖子观看量
  
- post_views表已存在，使用view_date字段

## 2. 序列说明
- 创建序列 `forum_posts_post_id_seq` 用于生成自增ID
- 删除帖子时序列不回退，确保ID不重复使用

## 3. 安全策略
- post_views表：所有用户可以插入和查询自己的观看记录
*/

-- 创建序列
CREATE SEQUENCE IF NOT EXISTS forum_posts_post_id_seq START WITH 1;

-- 添加post_id字段
ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS post_id integer,
ADD COLUMN IF NOT EXISTS view_count integer DEFAULT 0;

-- 为现有记录设置post_id
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM forum_posts WHERE post_id IS NULL LIMIT 1) THEN
    UPDATE forum_posts SET post_id = nextval('forum_posts_post_id_seq') WHERE post_id IS NULL;
  END IF;
END $$;

-- 添加唯一约束
ALTER TABLE forum_posts ADD CONSTRAINT forum_posts_post_id_unique UNIQUE (post_id);

-- 创建post_id索引
CREATE INDEX IF NOT EXISTS forum_posts_post_id_idx ON forum_posts(post_id);

-- 创建post_views表（如果不存在）
CREATE TABLE IF NOT EXISTS post_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES forum_posts(id) ON DELETE CASCADE,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  view_date date NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(post_id, user_id, view_date)
);

-- 启用RLS
ALTER TABLE post_views ENABLE ROW LEVEL SECURITY;

-- 所有认证用户可以插入自己的观看记录
CREATE POLICY "Users can insert own post_views" ON post_views
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- 所有认证用户可以查看自己的观看记录
CREATE POLICY "Users can view own post_views" ON post_views
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- 创建唯一约束（如果不存在）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'post_views_unique_daily_view'
  ) THEN
    CREATE UNIQUE INDEX post_views_unique_daily_view ON post_views(post_id, user_id, view_date);
  END IF;
END $$;

-- 创建函数：记录观看并更新观看量
CREATE OR REPLACE FUNCTION record_post_view(p_post_id uuid, p_user_id uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- 尝试插入观看记录（如果今天已经观看过，会因为唯一约束而失败）
  INSERT INTO post_views (post_id, user_id, view_date)
  VALUES (p_post_id, p_user_id, CURRENT_DATE)
  ON CONFLICT (post_id, user_id, view_date) DO NOTHING;
  
  -- 如果插入成功（即今天第一次观看），更新观看量
  IF FOUND THEN
    UPDATE forum_posts 
    SET view_count = view_count + 1 
    WHERE id = p_post_id;
  END IF;
END;
$$;

-- 创建函数：获取帖子观看量
CREATE OR REPLACE FUNCTION get_post_view_count(p_post_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_count integer;
BEGIN
  SELECT view_count INTO v_count
  FROM forum_posts
  WHERE id = p_post_id;
  
  RETURN COALESCE(v_count, 0);
END;
$$;


-- ============================================================
-- [0017_20250120_add_social_features.sql]
-- ============================================================

/*
# 添加社交功能和个人主页功能

## 说明
为慧解平台添加完整的社交功能，包括关注、好友、私信系统，以及个人主页功能。

## 1. 修改profiles表
添加个人主页相关字段：
- `cover_image` (text) - 封面图URL
- `bio` (text) - 个人签名/简介
- `total_likes` (integer) - 总获赞数
- `followers_count` (integer) - 粉丝数
- `following_count` (integer) - 关注数

## 2. 新增表

### follows (关注关系)
- `id` (uuid, primary key)
- `follower_id` (uuid) - 关注者ID
- `following_id` (uuid) - 被关注者ID
- `created_at` (timestamptz)
- UNIQUE(follower_id, following_id) - 防止重复关注

### friendships (好友关系)
- `id` (uuid, primary key)
- `user_id` (uuid) - 用户ID
- `friend_id` (uuid) - 好友ID
- `status` (text) - 状态: 'pending', 'accepted', 'rejected'
- `requester_id` (uuid) - 发起请求的用户ID
- `created_at` (timestamptz)
- `updated_at` (timestamptz)
- UNIQUE(user_id, friend_id) - 防止重复好友关系

### private_messages (私信)
- `id` (uuid, primary key)
- `sender_id` (uuid) - 发送者ID
- `receiver_id` (uuid) - 接收者ID
- `content` (text) - 私信内容
- `is_read` (boolean) - 是否已读
- `created_at` (timestamptz)

### notifications (通知)
- `id` (uuid, primary key)
- `user_id` (uuid) - 接收通知的用户ID
- `type` (text) - 通知类型: 'mention', 'like', 'follow', 'friend_request'
- `content` (text) - 通知内容
- `related_user_id` (uuid) - 相关用户ID（如点赞者、关注者）
- `related_post_id` (uuid) - 相关帖子ID
- `related_comment_id` (uuid) - 相关评论ID
- `is_read` (boolean) - 是否已读
- `created_at` (timestamptz)

### message_restrictions (私信限制)
- `id` (uuid, primary key)
- `sender_id` (uuid) - 发送者ID
- `receiver_id` (uuid) - 接收者ID
- `message_count` (integer) - 已发送消息数
- `last_message_at` (timestamptz) - 最后一次发送时间
- UNIQUE(sender_id, receiver_id)

## 3. 安全策略
- 所有表启用RLS
- 用户可以查看自己的数据
- 关注和好友关系双方可见
- 私信只有发送者和接收者可见
- 通知只有接收者可见

## 4. 索引优化
- 为所有外键创建索引
- 为查询频繁的字段创建索引
*/

-- 修改profiles表，添加个人主页相关字段
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS cover_image text,
ADD COLUMN IF NOT EXISTS bio text,
ADD COLUMN IF NOT EXISTS total_likes integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS followers_count integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS following_count integer DEFAULT 0;

-- 创建关注关系表
CREATE TABLE IF NOT EXISTS follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(follower_id, following_id),
  CHECK (follower_id != following_id)
);

-- 创建好友关系表
CREATE TABLE IF NOT EXISTS friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  friend_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  requester_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, friend_id),
  CHECK (user_id != friend_id)
);

-- 创建私信表
CREATE TABLE IF NOT EXISTS private_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  CHECK (sender_id != receiver_id)
);

-- 创建通知表
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('mention', 'like', 'follow', 'friend_request')),
  content text NOT NULL,
  related_user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  related_post_id uuid REFERENCES forum_posts(id) ON DELETE CASCADE,
  related_comment_id uuid REFERENCES forum_comments(id) ON DELETE CASCADE,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- 创建私信限制表
CREATE TABLE IF NOT EXISTS message_restrictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  message_count integer DEFAULT 0,
  last_message_at timestamptz DEFAULT now(),
  UNIQUE(sender_id, receiver_id)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS follows_follower_idx ON follows(follower_id);
CREATE INDEX IF NOT EXISTS follows_following_idx ON follows(following_id);

CREATE INDEX IF NOT EXISTS friendships_user_idx ON friendships(user_id);
CREATE INDEX IF NOT EXISTS friendships_friend_idx ON friendships(friend_id);
CREATE INDEX IF NOT EXISTS friendships_status_idx ON friendships(status);

CREATE INDEX IF NOT EXISTS private_messages_sender_idx ON private_messages(sender_id);
CREATE INDEX IF NOT EXISTS private_messages_receiver_idx ON private_messages(receiver_id);
CREATE INDEX IF NOT EXISTS private_messages_created_at_idx ON private_messages(created_at DESC);

CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id);
CREATE INDEX IF NOT EXISTS notifications_type_idx ON notifications(type);
CREATE INDEX IF NOT EXISTS notifications_is_read_idx ON notifications(is_read);
CREATE INDEX IF NOT EXISTS notifications_created_at_idx ON notifications(created_at DESC);

CREATE INDEX IF NOT EXISTS message_restrictions_sender_receiver_idx ON message_restrictions(sender_id, receiver_id);

-- 启用RLS
ALTER TABLE follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_restrictions ENABLE ROW LEVEL SECURITY;

-- 关注关系策略
CREATE POLICY "Anyone can view follows" ON follows
  FOR SELECT USING (true);

CREATE POLICY "Users can follow others" ON follows
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Users can unfollow" ON follows
  FOR DELETE USING (auth.uid() = follower_id);

-- 好友关系策略
CREATE POLICY "Users can view their friendships" ON friendships
  FOR SELECT USING (auth.uid() = user_id OR auth.uid() = friend_id);

CREATE POLICY "Users can send friend requests" ON friendships
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "Users can update their friendships" ON friendships
  FOR UPDATE USING (auth.uid() = user_id OR auth.uid() = friend_id);

CREATE POLICY "Users can delete their friendships" ON friendships
  FOR DELETE USING (auth.uid() = user_id OR auth.uid() = friend_id);

-- 私信策略
CREATE POLICY "Users can view their messages" ON private_messages
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can send messages" ON private_messages
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can update their received messages" ON private_messages
  FOR UPDATE USING (auth.uid() = receiver_id);

-- 通知策略
CREATE POLICY "Users can view their notifications" ON notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can create notifications" ON notifications
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Users can update their notifications" ON notifications
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their notifications" ON notifications
  FOR DELETE USING (auth.uid() = user_id);

-- 私信限制策略
CREATE POLICY "Users can view their restrictions" ON message_restrictions
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "System can manage restrictions" ON message_restrictions
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 创建函数：关注用户
CREATE OR REPLACE FUNCTION follow_user(p_following_id uuid)
RETURNS void AS $$
BEGIN
  -- 插入关注关系
  INSERT INTO follows (follower_id, following_id)
  VALUES (auth.uid(), p_following_id)
  ON CONFLICT (follower_id, following_id) DO NOTHING;
  
  -- 更新关注数和粉丝数
  UPDATE profiles SET following_count = following_count + 1 WHERE id = auth.uid();
  UPDATE profiles SET followers_count = followers_count + 1 WHERE id = p_following_id;
  
  -- 创建涨粉通知
  INSERT INTO notifications (user_id, type, content, related_user_id)
  VALUES (p_following_id, 'follow', '关注了你', auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：取消关注
CREATE OR REPLACE FUNCTION unfollow_user(p_following_id uuid)
RETURNS void AS $$
BEGIN
  -- 删除关注关系
  DELETE FROM follows 
  WHERE follower_id = auth.uid() AND following_id = p_following_id;
  
  -- 更新关注数和粉丝数
  UPDATE profiles SET following_count = GREATEST(following_count - 1, 0) WHERE id = auth.uid();
  UPDATE profiles SET followers_count = GREATEST(followers_count - 1, 0) WHERE id = p_following_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：发送好友请求
CREATE OR REPLACE FUNCTION send_friend_request(p_friend_id uuid)
RETURNS void AS $$
BEGIN
  -- 插入好友关系（双向）
  INSERT INTO friendships (user_id, friend_id, requester_id, status)
  VALUES (auth.uid(), p_friend_id, auth.uid(), 'pending')
  ON CONFLICT (user_id, friend_id) DO NOTHING;
  
  INSERT INTO friendships (user_id, friend_id, requester_id, status)
  VALUES (p_friend_id, auth.uid(), auth.uid(), 'pending')
  ON CONFLICT (user_id, friend_id) DO NOTHING;
  
  -- 创建好友请求通知
  INSERT INTO notifications (user_id, type, content, related_user_id)
  VALUES (p_friend_id, 'friend_request', '向你发送了好友请求', auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：接受好友请求
CREATE OR REPLACE FUNCTION accept_friend_request(p_friend_id uuid)
RETURNS void AS $$
BEGIN
  -- 更新好友关系状态
  UPDATE friendships 
  SET status = 'accepted', updated_at = now()
  WHERE (user_id = auth.uid() AND friend_id = p_friend_id)
     OR (user_id = p_friend_id AND friend_id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：拒绝好友请求
CREATE OR REPLACE FUNCTION reject_friend_request(p_friend_id uuid)
RETURNS void AS $$
BEGIN
  -- 删除好友关系
  DELETE FROM friendships 
  WHERE (user_id = auth.uid() AND friend_id = p_friend_id)
     OR (user_id = p_friend_id AND friend_id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：检查是否可以发送私信
CREATE OR REPLACE FUNCTION can_send_private_message(p_receiver_id uuid)
RETURNS boolean AS $$
DECLARE
  is_friend boolean;
  restriction_count integer;
  has_reply boolean;
BEGIN
  -- 检查是否是好友
  SELECT EXISTS (
    SELECT 1 FROM friendships 
    WHERE status = 'accepted'
      AND ((user_id = auth.uid() AND friend_id = p_receiver_id)
       OR (user_id = p_receiver_id AND friend_id = auth.uid()))
  ) INTO is_friend;
  
  -- 如果是好友，可以发送
  IF is_friend THEN
    RETURN true;
  END IF;
  
  -- 检查对方是否回复过
  SELECT EXISTS (
    SELECT 1 FROM private_messages 
    WHERE sender_id = p_receiver_id AND receiver_id = auth.uid()
  ) INTO has_reply;
  
  -- 如果对方回复过，可以继续发送
  IF has_reply THEN
    RETURN true;
  END IF;
  
  -- 检查已发送消息数
  SELECT COALESCE(message_count, 0) INTO restriction_count
  FROM message_restrictions
  WHERE sender_id = auth.uid() AND receiver_id = p_receiver_id;
  
  -- 非好友未回最多发送一次
  RETURN restriction_count < 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：发送私信
CREATE OR REPLACE FUNCTION send_private_message(p_receiver_id uuid, p_content text)
RETURNS uuid AS $$
DECLARE
  new_message_id uuid;
BEGIN
  -- 检查是否可以发送
  IF NOT can_send_private_message(p_receiver_id) THEN
    RAISE EXCEPTION '非好友未回复前只能发送一次私信';
  END IF;
  
  -- 插入私信
  INSERT INTO private_messages (sender_id, receiver_id, content)
  VALUES (auth.uid(), p_receiver_id, p_content)
  RETURNING id INTO new_message_id;
  
  -- 更新或插入限制记录
  INSERT INTO message_restrictions (sender_id, receiver_id, message_count, last_message_at)
  VALUES (auth.uid(), p_receiver_id, 1, now())
  ON CONFLICT (sender_id, receiver_id) 
  DO UPDATE SET 
    message_count = message_restrictions.message_count + 1,
    last_message_at = now();
  
  RETURN new_message_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：更新用户总获赞数
CREATE OR REPLACE FUNCTION update_user_total_likes()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.reaction_type = 'like' THEN
    -- 增加点赞数
    IF TG_TABLE_NAME = 'post_reactions' THEN
      UPDATE profiles p
      SET total_likes = total_likes + 1
      FROM forum_posts fp
      WHERE fp.id = NEW.post_id AND p.id = fp.user_id;
      
      -- 创建点赞通知
      INSERT INTO notifications (user_id, type, content, related_user_id, related_post_id)
      SELECT fp.user_id, 'like', '赞了你的帖子', NEW.user_id, NEW.post_id
      FROM forum_posts fp
      WHERE fp.id = NEW.post_id AND fp.user_id != NEW.user_id;
    ELSIF TG_TABLE_NAME = 'comment_reactions' THEN
      UPDATE profiles p
      SET total_likes = total_likes + 1
      FROM forum_comments fc
      WHERE fc.id = NEW.comment_id AND p.id = fc.user_id;
      
      -- 创建点赞通知
      INSERT INTO notifications (user_id, type, content, related_user_id, related_comment_id)
      SELECT fc.user_id, 'like', '赞了你的评论', NEW.user_id, NEW.comment_id
      FROM forum_comments fc
      WHERE fc.id = NEW.comment_id AND fc.user_id != NEW.user_id;
    END IF;
  ELSIF TG_OP = 'DELETE' AND OLD.reaction_type = 'like' THEN
    -- 减少点赞数
    IF TG_TABLE_NAME = 'post_reactions' THEN
      UPDATE profiles p
      SET total_likes = GREATEST(total_likes - 1, 0)
      FROM forum_posts fp
      WHERE fp.id = OLD.post_id AND p.id = fp.user_id;
    ELSIF TG_TABLE_NAME = 'comment_reactions' THEN
      UPDATE profiles p
      SET total_likes = GREATEST(total_likes - 1, 0)
      FROM forum_comments fc
      WHERE fc.id = OLD.comment_id AND p.id = fc.user_id;
    END IF;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建触发器：帖子点赞时更新总获赞数
CREATE TRIGGER update_total_likes_on_post_reaction
AFTER INSERT OR DELETE ON post_reactions
FOR EACH ROW
EXECUTE FUNCTION update_user_total_likes();

-- 创建触发器：评论点赞时更新总获赞数
CREATE TRIGGER update_total_likes_on_comment_reaction
AFTER INSERT OR DELETE ON comment_reactions
FOR EACH ROW
EXECUTE FUNCTION update_user_total_likes();


-- ============================================================
-- [0018_20250121_enhance_messaging_system.sql]
-- ============================================================

/*
# 增强私信和通知系统

## 说明
增强私信功能，添加会话管理、图片支持、表情支持，并完善通知系统。

## 1. 新增表

### conversations (私信会话)
- `id` (uuid, primary key)
- `participant1_id` (uuid) - 参与者1
- `participant2_id` (uuid) - 参与者2
- `last_message_at` (timestamptz) - 最后消息时间
- `last_message_content` (text) - 最后消息内容摘要
- `is_pinned_by_participant1` (boolean) - 参与者1是否置顶
- `is_pinned_by_participant2` (boolean) - 参与者2是否置顶
- `is_deleted_by_participant1` (boolean) - 参与者1是否删除
- `is_deleted_by_participant2` (boolean) - 参与者2是否删除
- `is_activated` (boolean) - 会话是否已激活（对方是否回复过）
- `created_at` (timestamptz)
- `updated_at` (timestamptz)
- UNIQUE(participant1_id, participant2_id) - 防止重复会话

## 2. 修改private_messages表
添加字段：
- `conversation_id` (uuid) - 所属会话ID
- `image_url` (text) - 图片URL（可选）
- `emoji` (text) - 表情（可选）

## 3. 修改notifications表
扩展type字段支持更多类型：
- 'reply' - 回复/评论
- 'like' - 点赞
- 'dislike' - 点踩
- 'mention' - @我
- 'follow' - 新粉丝
- 'friend_request' - 好友申请
- 'system' - 系统通知
- 'private_message' - 私信提醒
- 'report_result' - 举报结果

添加字段：
- `title` (text) - 通知标题
- `action_url` (text) - 跳转链接

## 4. 安全策略
- conversations: 参与者双方可见
- 增强private_messages的策略
- 完善notifications的策略

## 5. 索引优化
- 为conversations创建索引
- 优化查询性能
*/

-- 创建会话表
CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant1_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  participant2_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  last_message_at timestamptz DEFAULT now(),
  last_message_content text,
  is_pinned_by_participant1 boolean DEFAULT false,
  is_pinned_by_participant2 boolean DEFAULT false,
  is_deleted_by_participant1 boolean DEFAULT false,
  is_deleted_by_participant2 boolean DEFAULT false,
  is_activated boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CHECK (participant1_id < participant2_id)
);

-- 为conversations创建唯一索引
CREATE UNIQUE INDEX IF NOT EXISTS conversations_participants_idx 
ON conversations(LEAST(participant1_id, participant2_id), GREATEST(participant1_id, participant2_id));

-- 修改private_messages表
ALTER TABLE private_messages 
ADD COLUMN IF NOT EXISTS conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS image_url text,
ADD COLUMN IF NOT EXISTS emoji text;

-- 修改notifications表的type约束
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications 
ADD CONSTRAINT notifications_type_check 
CHECK (type IN ('reply', 'like', 'dislike', 'mention', 'follow', 'friend_request', 'system', 'private_message', 'report_result'));

-- 为notifications添加新字段
ALTER TABLE notifications 
ADD COLUMN IF NOT EXISTS title text,
ADD COLUMN IF NOT EXISTS action_url text;

-- 创建索引
CREATE INDEX IF NOT EXISTS conversations_participant1_idx ON conversations(participant1_id);
CREATE INDEX IF NOT EXISTS conversations_participant2_idx ON conversations(participant2_id);
CREATE INDEX IF NOT EXISTS conversations_last_message_at_idx ON conversations(last_message_at DESC);

CREATE INDEX IF NOT EXISTS private_messages_conversation_idx ON private_messages(conversation_id);

-- 启用RLS
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

-- 会话策略
CREATE POLICY "Users can view their conversations" ON conversations
  FOR SELECT USING (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

CREATE POLICY "Users can create conversations" ON conversations
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

CREATE POLICY "Users can update their conversations" ON conversations
  FOR UPDATE USING (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

CREATE POLICY "Users can delete their conversations" ON conversations
  FOR DELETE USING (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

-- 创建或更新函数：获取或创建会话
CREATE OR REPLACE FUNCTION get_or_create_conversation(p_other_user_id uuid)
RETURNS uuid AS $$
DECLARE
  v_conversation_id uuid;
  v_participant1_id uuid;
  v_participant2_id uuid;
BEGIN
  -- 确保participant1_id < participant2_id
  IF auth.uid() < p_other_user_id THEN
    v_participant1_id := auth.uid();
    v_participant2_id := p_other_user_id;
  ELSE
    v_participant1_id := p_other_user_id;
    v_participant2_id := auth.uid();
  END IF;
  
  -- 查找现有会话
  SELECT id INTO v_conversation_id
  FROM conversations
  WHERE participant1_id = v_participant1_id 
    AND participant2_id = v_participant2_id;
  
  -- 如果不存在，创建新会话
  IF v_conversation_id IS NULL THEN
    INSERT INTO conversations (participant1_id, participant2_id)
    VALUES (v_participant1_id, v_participant2_id)
    RETURNING id INTO v_conversation_id;
  END IF;
  
  RETURN v_conversation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 更新发送私信函数
CREATE OR REPLACE FUNCTION send_private_message(
  p_receiver_id uuid, 
  p_content text,
  p_image_url text DEFAULT NULL,
  p_emoji text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
  new_message_id uuid;
  v_conversation_id uuid;
  is_friend boolean;
  is_following boolean;
  restriction_count integer;
  has_reply boolean;
BEGIN
  -- 获取或创建会话
  v_conversation_id := get_or_create_conversation(p_receiver_id);
  
  -- 检查是否是好友
  SELECT EXISTS (
    SELECT 1 FROM friendships 
    WHERE status = 'accepted'
      AND ((user_id = auth.uid() AND friend_id = p_receiver_id)
       OR (user_id = p_receiver_id AND friend_id = auth.uid()))
  ) INTO is_friend;
  
  -- 检查是否已关注
  SELECT EXISTS (
    SELECT 1 FROM follows 
    WHERE follower_id = auth.uid() AND following_id = p_receiver_id
  ) INTO is_following;
  
  -- 如果是好友或已关注，可以无限发送
  IF is_friend OR is_following THEN
    -- 插入私信
    INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
    VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
    RETURNING id INTO new_message_id;
    
    -- 更新会话
    UPDATE conversations
    SET last_message_at = now(),
        last_message_content = LEFT(p_content, 100),
        is_activated = true,
        updated_at = now()
    WHERE id = v_conversation_id;
    
    -- 创建私信通知
    INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
    SELECT p_receiver_id, 'private_message', '新私信', LEFT(p_content, 50), auth.uid(), '/messages/inbox'
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications 
      WHERE user_id = p_receiver_id 
        AND type = 'private_message' 
        AND related_user_id = auth.uid()
        AND is_read = false
        AND created_at > now() - interval '1 hour'
    );
    
    RETURN new_message_id;
  END IF;
  
  -- 检查对方是否回复过
  SELECT EXISTS (
    SELECT 1 FROM private_messages 
    WHERE conversation_id = v_conversation_id 
      AND sender_id = p_receiver_id 
      AND receiver_id = auth.uid()
  ) INTO has_reply;
  
  -- 如果对方回复过，会话已激活，可以继续发送
  IF has_reply THEN
    INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
    VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
    RETURNING id INTO new_message_id;
    
    -- 更新会话
    UPDATE conversations
    SET last_message_at = now(),
        last_message_content = LEFT(p_content, 100),
        is_activated = true,
        updated_at = now()
    WHERE id = v_conversation_id;
    
    -- 创建私信通知
    INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
    SELECT p_receiver_id, 'private_message', '新私信', LEFT(p_content, 50), auth.uid(), '/messages/inbox'
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications 
      WHERE user_id = p_receiver_id 
        AND type = 'private_message' 
        AND related_user_id = auth.uid()
        AND is_read = false
        AND created_at > now() - interval '1 hour'
    );
    
    RETURN new_message_id;
  END IF;
  
  -- 检查已发送消息数
  SELECT COUNT(*) INTO restriction_count
  FROM private_messages
  WHERE conversation_id = v_conversation_id 
    AND sender_id = auth.uid() 
    AND receiver_id = p_receiver_id;
  
  -- 非好友未回最多发送一次
  IF restriction_count >= 1 THEN
    RAISE EXCEPTION '非好友/未关注用户未回复前只能发送一次私信';
  END IF;
  
  -- 插入私信
  INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
  VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
  RETURNING id INTO new_message_id;
  
  -- 更新会话
  UPDATE conversations
  SET last_message_at = now(),
      last_message_content = LEFT(p_content, 100),
      updated_at = now()
  WHERE id = v_conversation_id;
  
  -- 创建私信通知
  INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
  VALUES (p_receiver_id, 'private_message', '新私信', LEFT(p_content, 50), auth.uid(), '/messages/inbox');
  
  RETURN new_message_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：置顶/取消置顶会话
CREATE OR REPLACE FUNCTION toggle_conversation_pin(p_conversation_id uuid)
RETURNS void AS $$
DECLARE
  v_participant1_id uuid;
  v_participant2_id uuid;
  v_current_pin_status boolean;
BEGIN
  SELECT participant1_id, participant2_id INTO v_participant1_id, v_participant2_id
  FROM conversations
  WHERE id = p_conversation_id;
  
  IF auth.uid() = v_participant1_id THEN
    SELECT is_pinned_by_participant1 INTO v_current_pin_status
    FROM conversations
    WHERE id = p_conversation_id;
    
    UPDATE conversations
    SET is_pinned_by_participant1 = NOT v_current_pin_status,
        updated_at = now()
    WHERE id = p_conversation_id;
  ELSIF auth.uid() = v_participant2_id THEN
    SELECT is_pinned_by_participant2 INTO v_current_pin_status
    FROM conversations
    WHERE id = p_conversation_id;
    
    UPDATE conversations
    SET is_pinned_by_participant2 = NOT v_current_pin_status,
        updated_at = now()
    WHERE id = p_conversation_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：删除会话（软删除）
CREATE OR REPLACE FUNCTION delete_conversation(p_conversation_id uuid)
RETURNS void AS $$
DECLARE
  v_participant1_id uuid;
  v_participant2_id uuid;
BEGIN
  SELECT participant1_id, participant2_id INTO v_participant1_id, v_participant2_id
  FROM conversations
  WHERE id = p_conversation_id;
  
  IF auth.uid() = v_participant1_id THEN
    UPDATE conversations
    SET is_deleted_by_participant1 = true,
        updated_at = now()
    WHERE id = p_conversation_id;
  ELSIF auth.uid() = v_participant2_id THEN
    UPDATE conversations
    SET is_deleted_by_participant2 = true,
        updated_at = now()
    WHERE id = p_conversation_id;
  END IF;
  
  -- 如果双方都删除了，物理删除会话
  DELETE FROM conversations
  WHERE id = p_conversation_id
    AND is_deleted_by_participant1 = true
    AND is_deleted_by_participant2 = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：获取未读私信数
CREATE OR REPLACE FUNCTION get_unread_message_count()
RETURNS integer AS $$
DECLARE
  unread_count integer;
BEGIN
  SELECT COUNT(*) INTO unread_count
  FROM private_messages
  WHERE receiver_id = auth.uid() AND is_read = false;
  
  RETURN unread_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建函数：获取未读通知数（按类型）
CREATE OR REPLACE FUNCTION get_unread_notification_count_by_type(p_type text)
RETURNS integer AS $$
DECLARE
  unread_count integer;
BEGIN
  SELECT COUNT(*) INTO unread_count
  FROM notifications
  WHERE user_id = auth.uid() AND type = p_type AND is_read = false;
  
  RETURN unread_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建触发器：评论时创建通知
CREATE OR REPLACE FUNCTION create_comment_notification()
RETURNS trigger AS $$
DECLARE
  v_post_user_id uuid;
  v_parent_comment_user_id uuid;
BEGIN
  -- 如果是一级评论，通知帖子作者
  IF NEW.parent_comment_id IS NULL THEN
    SELECT user_id INTO v_post_user_id
    FROM forum_posts
    WHERE id = NEW.post_id;
    
    IF v_post_user_id != NEW.user_id THEN
      INSERT INTO notifications (user_id, type, title, content, related_user_id, related_post_id, related_comment_id, action_url)
      VALUES (
        v_post_user_id, 
        'reply', 
        '新评论', 
        '评论了你的帖子', 
        NEW.user_id, 
        NEW.post_id, 
        NEW.id,
        '/forum/' || NEW.post_id
      );
    END IF;
  ELSE
    -- 如果是二级评论，通知父评论作者
    SELECT user_id INTO v_parent_comment_user_id
    FROM forum_comments
    WHERE id = NEW.parent_comment_id;
    
    IF v_parent_comment_user_id != NEW.user_id THEN
      INSERT INTO notifications (user_id, type, title, content, related_user_id, related_post_id, related_comment_id, action_url)
      VALUES (
        v_parent_comment_user_id, 
        'reply', 
        '新回复', 
        '回复了你的评论', 
        NEW.user_id, 
        NEW.post_id, 
        NEW.id,
        '/forum/' || NEW.post_id
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建触发器
DROP TRIGGER IF EXISTS comment_notification_trigger ON forum_comments;
CREATE TRIGGER comment_notification_trigger
AFTER INSERT ON forum_comments
FOR EACH ROW
EXECUTE FUNCTION create_comment_notification();


-- ============================================================
-- [0019_20250121_fix_forum_posts_content_nullable.sql]
-- ============================================================

/*
# 修复forum_posts表的content字段

1. 修改
- 将forum_posts表的content字段改为可空
*/

ALTER TABLE forum_posts ALTER COLUMN content DROP NOT NULL;


-- ============================================================
-- [0020_20250121_fix_send_message_return.sql]
-- ============================================================

/*
# 修复send_private_message函数返回值

## 说明
修改send_private_message函数，使其返回conversation_id而不是message_id，
以便前端可以直接跳转到会话页面。

## 修改内容
- 修改返回值类型说明
- 在所有RETURN语句中返回v_conversation_id
*/

-- 删除旧函数
DROP FUNCTION IF EXISTS send_private_message(uuid, text, text, text);
DROP FUNCTION IF EXISTS send_private_message(uuid, text);

-- 重新创建函数，返回conversation_id
CREATE OR REPLACE FUNCTION send_private_message(
  p_receiver_id uuid, 
  p_content text,
  p_image_url text DEFAULT NULL,
  p_emoji text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
  new_message_id uuid;
  v_conversation_id uuid;
  is_friend boolean;
  is_following boolean;
  restriction_count integer;
  has_reply boolean;
BEGIN
  -- 获取或创建会话
  v_conversation_id := get_or_create_conversation(p_receiver_id);
  
  -- 检查是否是好友
  SELECT EXISTS (
    SELECT 1 FROM friendships 
    WHERE status = 'accepted'
      AND ((user_id = auth.uid() AND friend_id = p_receiver_id)
       OR (user_id = p_receiver_id AND friend_id = auth.uid()))
  ) INTO is_friend;
  
  -- 检查是否已关注
  SELECT EXISTS (
    SELECT 1 FROM follows 
    WHERE follower_id = auth.uid() AND following_id = p_receiver_id
  ) INTO is_following;
  
  -- 如果是好友或已关注，可以无限发送
  IF is_friend OR is_following THEN
    -- 插入私信
    INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
    VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
    RETURNING id INTO new_message_id;
    
    -- 更新会话
    UPDATE conversations
    SET last_message_at = now(),
        last_message_content = LEFT(p_content, 100),
        is_activated = true,
        updated_at = now()
    WHERE id = v_conversation_id;
    
    -- 创建私信通知
    INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
    SELECT p_receiver_id, 'private_message', '新私信', LEFT(p_content, 50), auth.uid(), '/messages/inbox'
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications 
      WHERE user_id = p_receiver_id 
        AND type = 'private_message' 
        AND related_user_id = auth.uid()
        AND is_read = false
        AND created_at > now() - interval '1 hour'
    );
    
    RETURN v_conversation_id;
  END IF;
  
  -- 检查对方是否回复过
  SELECT EXISTS (
    SELECT 1 FROM private_messages 
    WHERE conversation_id = v_conversation_id 
      AND sender_id = p_receiver_id 
      AND receiver_id = auth.uid()
  ) INTO has_reply;
  
  -- 如果对方回复过，会话已激活，可以继续发送
  IF has_reply THEN
    INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
    VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
    RETURNING id INTO new_message_id;
    
    -- 更新会话
    UPDATE conversations
    SET last_message_at = now(),
        last_message_content = LEFT(p_content, 100),
        is_activated = true,
        updated_at = now()
    WHERE id = v_conversation_id;
    
    -- 创建私信通知
    INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
    SELECT p_receiver_id, 'private_message', '新私信', LEFT(p_content, 50), auth.uid(), '/messages/inbox'
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications 
      WHERE user_id = p_receiver_id 
        AND type = 'private_message' 
        AND related_user_id = auth.uid()
        AND is_read = false
        AND created_at > now() - interval '1 hour'
    );
    
    RETURN v_conversation_id;
  END IF;
  
  -- 检查已发送消息数
  SELECT COUNT(*) INTO restriction_count
  FROM private_messages
  WHERE conversation_id = v_conversation_id 
    AND sender_id = auth.uid() 
    AND receiver_id = p_receiver_id;
  
  -- 非好友未回最多发送一次
  IF restriction_count >= 1 THEN
    RAISE EXCEPTION '非好友/未关注用户未回复前只能发送一次私信';
  END IF;
  
  -- 插入私信
  INSERT INTO private_messages (conversation_id, sender_id, receiver_id, content, image_url, emoji)
  VALUES (v_conversation_id, auth.uid(), p_receiver_id, p_content, p_image_url, p_emoji)
  RETURNING id INTO new_message_id;
  
  -- 更新会话
  UPDATE conversations
  SET last_message_at = now(),
      last_message_content = LEFT(p_content, 100),
      updated_at = now()
  WHERE id = v_conversation_id;
  
  -- 创建私信通知
  INSERT INTO notifications (user_id, type, title, content, related_user_id, action_url)
  VALUES (p_receiver_id, 'private_message', '新私信', LEFT(p_content, 50), auth.uid(), '/messages/inbox');
  
  RETURN v_conversation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================
-- [0021_20250122_enhance_forum_and_profile.sql]
-- ============================================================

/*
# 增强论坛和个人主页功能

## 1. 新增字段
- profiles表：
  - cover_image (text): 个人主页封面图
  - bio (text): 个人签名/简介
  - following_list_private (boolean): 关注列表是否私密

## 2. 新增函数
- get_post_stats: 获取帖子的点赞数和评论数
- get_user_stats: 获取用户的统计数据（被点赞数、粉丝数、关注数）
- get_user_posts: 获取用户发布的帖子列表
- search_user_posts: 搜索用户发布的帖子

## 3. 索引优化
- 为forum_posts表添加排序相关索引
*/

-- 1. 扩展profiles表
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS cover_image text,
ADD COLUMN IF NOT EXISTS bio text,
ADD COLUMN IF NOT EXISTS following_list_private boolean DEFAULT false;

-- 2. 创建获取帖子统计数据的函数
CREATE OR REPLACE FUNCTION get_post_stats(post_uuid uuid)
RETURNS TABLE (
  like_count bigint,
  dislike_count bigint,
  comment_count bigint
) LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE((SELECT COUNT(*) FROM post_reactions WHERE post_id = post_uuid AND reaction_type = 'like'), 0) as like_count,
    COALESCE((SELECT COUNT(*) FROM post_reactions WHERE post_id = post_uuid AND reaction_type = 'dislike'), 0) as dislike_count,
    COALESCE((SELECT COUNT(*) FROM forum_comments WHERE post_id = post_uuid), 0) as comment_count;
END;
$$;

-- 3. 创建获取用户统计数据的函数
CREATE OR REPLACE FUNCTION get_user_stats(user_uuid uuid)
RETURNS TABLE (
  total_likes bigint,
  follower_count bigint,
  following_count bigint,
  post_count bigint
) LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT 
    -- 用户所有帖子和评论获得的点赞总数
    COALESCE((
      SELECT COUNT(*) FROM post_reactions pr
      JOIN forum_posts fp ON pr.post_id = fp.id
      WHERE fp.user_id = user_uuid AND pr.reaction_type = 'like'
    ), 0) + COALESCE((
      SELECT COUNT(*) FROM comment_reactions cr
      JOIN forum_comments fc ON cr.comment_id = fc.id
      WHERE fc.user_id = user_uuid AND cr.reaction_type = 'like'
    ), 0) as total_likes,
    -- 粉丝数（关注该用户的人数）
    COALESCE((SELECT COUNT(*) FROM follows WHERE following_id = user_uuid), 0) as follower_count,
    -- 关注数（该用户关注的人数）
    COALESCE((SELECT COUNT(*) FROM follows WHERE follower_id = user_uuid), 0) as following_count,
    -- 发帖数
    COALESCE((SELECT COUNT(*) FROM forum_posts WHERE user_id = user_uuid), 0) as post_count;
END;
$$;

-- 4. 创建获取用户帖子列表的函数
CREATE OR REPLACE FUNCTION get_user_posts(
  user_uuid uuid,
  search_query text DEFAULT NULL,
  limit_count int DEFAULT 20,
  offset_count int DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  title text,
  content text,
  answer text,
  solution text,
  images text[],
  tags text[],
  post_id integer,
  view_count integer,
  created_at timestamptz,
  updated_at timestamptz,
  like_count bigint,
  comment_count bigint
) LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT 
    fp.id,
    fp.user_id,
    fp.title,
    fp.content,
    fp.answer,
    fp.solution,
    fp.images,
    fp.tags,
    fp.post_id,
    fp.view_count,
    fp.created_at,
    fp.updated_at,
    COALESCE((SELECT COUNT(*) FROM post_reactions WHERE post_id = fp.id AND reaction_type = 'like'), 0)::bigint as like_count,
    COALESCE((SELECT COUNT(*) FROM forum_comments WHERE post_id = fp.id), 0)::bigint as comment_count
  FROM forum_posts fp
  WHERE fp.user_id = user_uuid
    AND (search_query IS NULL OR 
         fp.title ILIKE '%' || search_query || '%' OR 
         fp.content ILIKE '%' || search_query || '%')
  ORDER BY fp.created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$;

-- 5. 创建索引以优化查询性能
CREATE INDEX IF NOT EXISTS forum_posts_created_at_idx ON forum_posts(created_at DESC);
CREATE INDEX IF NOT EXISTS forum_posts_user_id_idx ON forum_posts(user_id);
CREATE INDEX IF NOT EXISTS post_reactions_type_idx ON post_reactions(reaction_type);
CREATE INDEX IF NOT EXISTS follows_following_idx ON follows(following_id);
CREATE INDEX IF NOT EXISTS follows_follower_idx ON follows(follower_id);

-- 6. 添加RLS策略
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 允许所有人查看个人资料
CREATE POLICY "Anyone can view profiles" ON profiles
  FOR SELECT USING (true);

-- 用户可以更新自己的资料
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- 注释：以下策略可能已存在，如果报错可以忽略
-- CREATE POLICY "Users can view own profile" ON profiles
--   FOR SELECT USING (auth.uid() = id);


-- ============================================================
-- [0022_20250122_fix_missing_conversation_ids.sql]
-- ============================================================

/*
# 修复缺失的 conversation_id

## 说明
为旧的私信消息补充 conversation_id 字段，确保所有消息都关联到对应的会话。

## 操作步骤
1. 遍历所有 conversation_id 为 NULL 的消息
2. 根据 sender_id 和 receiver_id 查找或创建对应的会话
3. 更新消息的 conversation_id

## 注意事项
- 此迁移是幂等的，可以安全地多次执行
- 使用 LEAST/GREATEST 确保 participant1_id < participant2_id
*/

-- 为所有缺失 conversation_id 的消息补充会话ID
DO $$
DECLARE
  msg_record RECORD;
  v_conversation_id uuid;
  v_participant1_id uuid;
  v_participant2_id uuid;
BEGIN
  -- 遍历所有 conversation_id 为 NULL 的消息
  FOR msg_record IN 
    SELECT id, sender_id, receiver_id 
    FROM private_messages 
    WHERE conversation_id IS NULL
  LOOP
    -- 确保 participant1_id < participant2_id
    IF msg_record.sender_id < msg_record.receiver_id THEN
      v_participant1_id := msg_record.sender_id;
      v_participant2_id := msg_record.receiver_id;
    ELSE
      v_participant1_id := msg_record.receiver_id;
      v_participant2_id := msg_record.sender_id;
    END IF;
    
    -- 查找或创建会话
    SELECT id INTO v_conversation_id
    FROM conversations
    WHERE participant1_id = v_participant1_id 
      AND participant2_id = v_participant2_id;
    
    -- 如果会话不存在，创建新会话
    IF v_conversation_id IS NULL THEN
      INSERT INTO conversations (
        participant1_id, 
        participant2_id,
        last_message_at,
        is_activated,
        created_at,
        updated_at
      )
      VALUES (
        v_participant1_id, 
        v_participant2_id,
        now(),
        true,
        now(),
        now()
      )
      RETURNING id INTO v_conversation_id;
      
      RAISE NOTICE '创建新会话: % (参与者: %, %)', v_conversation_id, v_participant1_id, v_participant2_id;
    END IF;
    
    -- 更新消息的 conversation_id
    UPDATE private_messages
    SET conversation_id = v_conversation_id
    WHERE id = msg_record.id;
    
    RAISE NOTICE '更新消息 % 的 conversation_id 为 %', msg_record.id, v_conversation_id;
  END LOOP;
  
  RAISE NOTICE '完成：所有消息的 conversation_id 已更新';
END $$;

-- 更新会话的最后消息时间和内容
UPDATE conversations c
SET 
  last_message_at = (
    SELECT MAX(created_at)
    FROM private_messages
    WHERE conversation_id = c.id
  ),
  last_message_content = (
    SELECT LEFT(content, 100)
    FROM private_messages
    WHERE conversation_id = c.id
    ORDER BY created_at DESC
    LIMIT 1
  ),
  updated_at = now()
WHERE EXISTS (
  SELECT 1 FROM private_messages WHERE conversation_id = c.id
);


-- ============================================================
-- [0023_20250123_add_privacy_and_notification_settings.sql]
-- ============================================================

/*
# 添加隐私设置和通知设置

## 1. 新增字段到profiles表
- favorites_private (boolean): 收藏夹是否私密，默认false（公开）
- wrong_questions_private (boolean): 错题本是否私密，默认false（公开）
- accept_stranger_messages (boolean): 是否接受非好友私信，默认true（接受）
- notify_reply (boolean): 是否接收回复/评论通知，默认true
- notify_like (boolean): 是否接收点赞/点踩通知，默认true
- notify_follow (boolean): 是否接收新粉丝/好友通知，默认true
- notify_system (boolean): 是否接收系统通知，默认true

## 2. 新增黑名单表
- blacklist表：用于管理用户屏蔽的其他用户

## 3. 新增垃圾箱相关字段
- questions表添加is_deleted字段
- forum_posts表添加is_deleted字段
*/

-- 1. 扩展profiles表，添加隐私设置和通知设置
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS favorites_private boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS wrong_questions_private boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS accept_stranger_messages boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_reply boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_like boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_follow boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_system boolean DEFAULT true;

-- 2. 创建黑名单表
CREATE TABLE IF NOT EXISTS blacklist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  blocked_user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  reason text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, blocked_user_id)
);

-- 3. 为questions表添加is_deleted字段
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS is_deleted boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- 4. 为forum_posts表添加is_deleted字段
ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS is_deleted boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- 5. 创建索引
CREATE INDEX IF NOT EXISTS blacklist_user_id_idx ON blacklist(user_id);
CREATE INDEX IF NOT EXISTS blacklist_blocked_user_id_idx ON blacklist(blocked_user_id);
CREATE INDEX IF NOT EXISTS questions_is_deleted_idx ON questions(is_deleted);
CREATE INDEX IF NOT EXISTS forum_posts_is_deleted_idx ON forum_posts(is_deleted);

-- 6. 添加RLS策略
ALTER TABLE blacklist ENABLE ROW LEVEL SECURITY;

-- 用户可以查看自己的黑名单
CREATE POLICY "Users can view own blacklist" ON blacklist
  FOR SELECT USING (auth.uid() = user_id);

-- 用户可以添加到自己的黑名单
CREATE POLICY "Users can add to own blacklist" ON blacklist
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 用户可以从自己的黑名单中删除
CREATE POLICY "Users can remove from own blacklist" ON blacklist
  FOR DELETE USING (auth.uid() = user_id);

-- 7. 兼容性保证：nickname 字段在 0026 才添加，此处提前确保存在以便函数在任意顺序下均可调用
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nickname text;

-- 7. 创建获取黑名单列表的函数
CREATE OR REPLACE FUNCTION get_blacklist(user_uuid uuid)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  blocked_user_id uuid,
  reason text,
  created_at timestamptz,
  blocked_user_nickname text,
  blocked_user_avatar_url text
) LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT 
    b.id,
    b.user_id,
    b.blocked_user_id,
    b.reason,
    b.created_at,
    p.nickname,
    p.avatar_url
  FROM blacklist b
  JOIN profiles p ON b.blocked_user_id = p.id
  WHERE b.user_id = user_uuid
  ORDER BY b.created_at DESC;
END;
$$;

-- 8. 创建检查是否被拉黑的函数
CREATE OR REPLACE FUNCTION is_blocked(checker_id uuid, target_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM blacklist 
    WHERE user_id = target_id AND blocked_user_id = checker_id
  );
END;
$$;

-- 9. 更新现有查询，过滤已删除的内容
-- 注意：这不会影响现有的查询，只是为了确保新查询能正确过滤已删除内容


-- ============================================================
-- [0024_20250124_create_avatar_bucket.sql]
-- ============================================================

/*
# 创建头像存储桶

## 1. 创建存储桶
- 创建名为 app-6x826ywhcwe9_avatars 的存储桶
- 设置为公开访问
- 文件大小限制为1MB

## 2. 存储策略
- 允许所有认证用户上传头像
- 允许所有人查看头像
*/

-- 1. 创建存储桶
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'app-6x826ywhcwe9_avatars',
  'app-6x826ywhcwe9_avatars',
  true,
  1048576,
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 2. 删除可能存在的旧策略
DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own avatars" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own avatars" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view avatars" ON storage.objects;

-- 3. 允许所有认证用户上传头像
CREATE POLICY "Authenticated users can upload avatars"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'app-6x826ywhcwe9_avatars');

-- 4. 允许所有认证用户更新自己的头像
CREATE POLICY "Users can update own avatars"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'app-6x826ywhcwe9_avatars');

-- 5. 允许所有认证用户删除自己的头像
CREATE POLICY "Users can delete own avatars"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'app-6x826ywhcwe9_avatars');

-- 6. 允许所有人查看头像（因为bucket是public的，这个策略主要是为了明确权限）
CREATE POLICY "Anyone can view avatars"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'app-6x826ywhcwe9_avatars');


-- ============================================================
-- [0025_20250125_enforce_single_master.sql]
-- ============================================================

/*
# 强制单一Master权限约束

## 1. 功能说明
本迁移文件实现系统中只能存在一位Master的约束，确保权限管理的唯一性和安全性。

## 2. 实现内容

### 2.1 创建唯一索引
- 在profiles表上创建部分唯一索引
- 仅对role='master'的记录生效
- 确保数据库层面只能存在一个Master

### 2.2 创建触发器函数
- 创建检查函数prevent_master_role_change
- 防止将现有Master降级
- 防止创建多个Master
- 允许Master自己修改其他字段（但不能修改role）

### 2.3 创建触发器
- 在INSERT和UPDATE操作前触发
- 自动检查Master角色的唯一性
- 阻止违反规则的操作

## 3. 安全规则
- 系统中只能存在一位Master
- 不能将Master降级为其他角色
- 不能将其他用户升级为Master（如果已存在Master）
- Master可以修改自己的其他信息，但不能修改role字段

## 4. 注意事项
- 此约束在数据库层面强制执行
- 即使绕过前端验证，数据库也会拒绝违规操作
- 确保数据一致性和权限安全性
*/

-- 创建部分唯一索引，确保只能有一个Master
-- 部分索引只对role='master'的记录生效
CREATE UNIQUE INDEX IF NOT EXISTS profiles_single_master_idx 
ON profiles (role) 
WHERE role = 'master';

-- 创建触发器函数，防止Master角色被修改或创建多个Master
CREATE OR REPLACE FUNCTION prevent_master_role_change()
RETURNS TRIGGER AS $$
DECLARE
  existing_master_count INTEGER;
  old_role user_role;
BEGIN
  -- 对于UPDATE操作，检查是否试图修改Master的角色
  IF TG_OP = 'UPDATE' THEN
    -- 获取旧的角色
    old_role := OLD.role;
    
    -- 如果原来是Master，不允许修改角色
    IF old_role = 'master' AND NEW.role != 'master' THEN
      RAISE EXCEPTION '不能将Master降级为其他角色';
    END IF;
    
    -- 如果试图将其他角色改为Master，检查是否已存在Master
    IF old_role != 'master' AND NEW.role = 'master' THEN
      SELECT COUNT(*) INTO existing_master_count
      FROM profiles
      WHERE role = 'master' AND id != NEW.id;
      
      IF existing_master_count > 0 THEN
        RAISE EXCEPTION '系统只能存在一位Master，不能将其他用户设置为Master';
      END IF;
    END IF;
  END IF;
  
  -- 对于INSERT操作，检查是否试图创建新的Master
  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'master' THEN
      SELECT COUNT(*) INTO existing_master_count
      FROM profiles
      WHERE role = 'master';
      
      IF existing_master_count > 0 THEN
        RAISE EXCEPTION '系统只能存在一位Master，不能创建新的Master账户';
      END IF;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建触发器
DROP TRIGGER IF EXISTS enforce_single_master ON profiles;
CREATE TRIGGER enforce_single_master
  BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION prevent_master_role_change();

-- 添加注释
COMMENT ON INDEX profiles_single_master_idx IS '确保系统中只能存在一个Master角色';
COMMENT ON FUNCTION prevent_master_role_change() IS '防止Master角色被修改或创建多个Master';


-- ============================================================
-- [0026_20250126_add_nickname_to_profiles.sql]
-- ============================================================

/*
# 添加昵称字段到profiles表

## 1. 新增字段
- `nickname` (text, nullable): 用户昵称，支持中文、英文、数字、特殊字符

## 2. 说明
- 新用户注册时昵称为空，需要在引导流程中设置
- 用户可以跳过昵称设置，系统会自动生成默认昵称
- 昵称可以在个人中心随时修改

*/

-- 添加昵称字段
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nickname text;

-- 为现有用户生成默认昵称（如果昵称为空）
UPDATE profiles 
SET nickname = '用户' || substring(id::text from 1 for 8)
WHERE nickname IS NULL;


-- ============================================================
-- [0027_20250127_add_solutions_to_questions.sql]
-- ============================================================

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


-- ============================================================
-- [0028_20250128_add_multi_solution_setting.sql]
-- ============================================================

/*
# 添加多思路功能设置

1. 修改表
- `profiles`
  - 添加 `enable_multi_solutions` (boolean, default: true) - 是否启用多思路功能

2. 说明
- 用户可以在设置中选择是否使用多思路功能
- 默认开启为true
- 如果设置为false，则解题界面不显示思路切换按钮
*/

-- 添加多思路功能开关字段
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS enable_multi_solutions boolean DEFAULT true NOT NULL;

-- 为现有用户设置默认值
UPDATE profiles SET enable_multi_solutions = true WHERE enable_multi_solutions IS NULL;


-- ============================================================
-- [0029_20250129_change_default_role_to_admin.sql]
-- ============================================================

/*
# 修改默认用户角色为管理员

1. 修改内容
   - 将 profiles 表的 role 字段默认值从 'user' 改为 'admin'
   - 这样新注册的用户默认就是管理员身份

2. 注意事项
   - 此修改只影响新注册的用户
   - 已存在的用户角色不会改变
*/

-- 修改 profiles 表的 role 字段默认值
ALTER TABLE profiles 
ALTER COLUMN role SET DEFAULT 'admin'::user_role;


-- ============================================================
-- [0030_20250129_fix_handle_new_user_default_role.sql]
-- ============================================================

/*
# 修复 handle_new_user 触发器函数的默认角色

1. 问题
   - 触发器函数 handle_new_user 中硬编码了 'user' 角色
   - 导致新注册用户始终是普通用户，而不是管理员

2. 修改内容
   - 将触发器函数中的默认角色从 'user' 改为 'admin'
   - 第一个用户依然是 'master'
   - 后续用户都是 'admin'

3. 注意事项
   - 此修改只影响新注册的用户
   - 已存在的用户角色不会改变
*/

-- 修改 handle_new_user 触发器函数
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  IF OLD.confirmed_at IS NULL AND NEW.confirmed_at IS NOT NULL THEN
    SELECT COUNT(*) INTO user_count FROM profiles;
    INSERT INTO profiles (id, phone, email, role)
    VALUES (
      NEW.id,
      NEW.phone,
      NEW.email,
      CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'admin'::user_role END
    );
  END IF;
  RETURN NEW;
END;
$$;


-- ============================================================
-- [0031_20250130_switch_to_username_password_auth.sql]
-- ============================================================

/*
  # 切换到用户名+密码登录模式
  
  - 触发器改为 AFTER INSERT（立即创建 profile，不再等待 phone confirmed_at）
  - 默认角色改为 admin
  - 保留 phone 字段供历史数据兼容
*/

-- 1. 删除旧的 UPDATE 触发器
DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- 2. 重写触发器函数：AFTER INSERT，不再检查 confirmed_at
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  SELECT COUNT(*) INTO user_count FROM profiles;
  INSERT INTO profiles (id, phone, email, role)
  VALUES (
    NEW.id,
    NEW.phone,
    NEW.email,
    CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'admin'::user_role END
  );
  RETURN NEW;
END;
$$;

-- 3. 绑定新触发器（AFTER INSERT）
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();


-- ============================================================
-- [0032_20250131_default_role_user.sql]
-- ============================================================

-- 后续注册用户默认角色改为 user
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  SELECT COUNT(*) INTO user_count FROM profiles;
  INSERT INTO profiles (id, phone, email, role)
  VALUES (
    NEW.id,
    NEW.phone,
    NEW.email,
    CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'user'::user_role END
  );
  RETURN NEW;
END;
$$;

-- ============================================================
-- [0033_20250201_api_configs_per_user.sql]
-- ============================================================

-- 0. 确保 api_configs 表存在 is_active 字段（兼容旧环境或手动建表场景）
ALTER TABLE api_configs ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;

-- 1. 给 api_configs 加 user_id 字段（NULL = 全局默认）
ALTER TABLE api_configs ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- 2. 为快速按用户查询建索引
CREATE INDEX IF NOT EXISTS idx_api_configs_user_id ON api_configs(user_id);

-- 3. 启用 RLS
ALTER TABLE api_configs ENABLE ROW LEVEL SECURITY;

-- 4. 删除旧策略（如存在）
DROP POLICY IF EXISTS "api_configs_select" ON api_configs;
DROP POLICY IF EXISTS "api_configs_insert" ON api_configs;
DROP POLICY IF EXISTS "api_configs_update" ON api_configs;
DROP POLICY IF EXISTS "api_configs_delete" ON api_configs;

-- 5. 所有已登录用户可读：自己的私有 API + 全局默认 API
CREATE POLICY "api_configs_select" ON api_configs
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      user_id = auth.uid() OR user_id IS NULL
    )
  );

-- 6. 所有已登录用户可插入自己的私有 API（user_id 必须等于自己）
CREATE POLICY "api_configs_insert" ON api_configs
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

-- 7. 用户只能更新/删除自己的 API；全局默认 API 通过 SECURITY DEFINER 函数由 master 修改
CREATE POLICY "api_configs_update" ON api_configs
  FOR UPDATE USING (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

CREATE POLICY "api_configs_delete" ON api_configs
  FOR DELETE USING (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

-- 8. master 管理全局默认 API 的 SECURITY DEFINER 函数
CREATE OR REPLACE FUNCTION upsert_global_api_config(
  p_id uuid,
  p_name text,
  p_endpoint text,
  p_api_key text,
  p_is_active boolean,
  p_description text
)
RETURNS api_configs
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_role user_role;
  v_result api_configs;
BEGIN
  SELECT role INTO v_role FROM profiles WHERE id = auth.uid();
  IF v_role <> 'master' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO api_configs(name, endpoint, api_key, is_active, description, user_id)
    VALUES(p_name, p_endpoint, p_api_key, p_is_active, p_description, NULL)
    RETURNING * INTO v_result;
  ELSE
    UPDATE api_configs SET
      name = p_name,
      endpoint = p_endpoint,
      api_key = p_api_key,
      is_active = p_is_active,
      description = p_description
    WHERE id = p_id AND user_id IS NULL
    RETURNING * INTO v_result;
  END IF;

  RETURN v_result;
END;
$$;

-- 9. master 删除全局默认 API 的 SECURITY DEFINER 函数
CREATE OR REPLACE FUNCTION delete_global_api_config(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_role user_role;
BEGIN
  SELECT role INTO v_role FROM profiles WHERE id = auth.uid();
  IF v_role <> 'master' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  DELETE FROM api_configs WHERE id = p_id AND user_id IS NULL;
END;
$$;

-- 10. master 切换全局默认 API 激活状态
CREATE OR REPLACE FUNCTION toggle_global_api_active(p_id uuid, p_is_active boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_role user_role;
BEGIN
  SELECT role INTO v_role FROM profiles WHERE id = auth.uid();
  IF v_role <> 'master' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  UPDATE api_configs SET is_active = p_is_active WHERE id = p_id AND user_id IS NULL;
END;
$$;

-- ============================================================
-- [0034_20241210_add_sample_questions_with_tags.sql]
-- ============================================================

/*
# 添加示例题目数据

## 说明
添加一些带有标签的示例题目，用于测试标签筛选功能。

## 数据内容
- 创建一个测试用户（如果不存在）
- 添加多个不同年级、知识类型、题目类型和难度的题目
- 每个题目都包含完整的标签数组

## 注意事项
- 标签数组包含多个值，用于测试多标签筛选
*/

-- 在 auth.users 中创建测试用户（profiles.id 外键依赖 auth.users.id）
INSERT INTO auth.users (id, email, email_confirmed_at, created_at, updated_at, raw_app_meta_data)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'test@example.com',
  now(),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}'
)
ON CONFLICT (id) DO NOTHING;

-- 创建测试用户（如果不存在）
INSERT INTO profiles (id, phone, email, role)
VALUES ('00000000-0000-0000-0000-000000000001', NULL, 'test@example.com', 'user')
ON CONFLICT (id) DO NOTHING;

-- 插入示例题目
INSERT INTO questions (
  user_id,
  question_text,
  answer,
  api_used,
  description,
  knowledge_types,
  grade_level,
  grade,
  question_type,
  difficulty_stars,
  grade_tags,
  knowledge_type_tags,
  question_type_tags,
  difficulty_star_tags
) VALUES
-- 八年级数学题目
(
  '00000000-0000-0000-0000-000000000001',
  '解方程：2x + 5 = 13',
  '解：2x = 13 - 5
2x = 8
x = 4',
  'test_api',
  '八年级数学方程题',
  ARRAY['代数', '方程'],
  '初中',
  '八年级上',
  '解答题',
  2,
  ARRAY['八年级上'],
  ARRAY['代数', '方程'],
  ARRAY['解答题'],
  ARRAY[2]
),
-- 九年级数学题目
(
  '00000000-0000-0000-0000-000000000001',
  '计算：(x+2)(x-3)',
  '解：原式 = x² - 3x + 2x - 6 = x² - x - 6',
  'test_api',
  '九年级数学因式分解',
  ARRAY['代数', '多项式'],
  '初中',
  '九年级上',
  '计算题',
  3,
  ARRAY['九年级上'],
  ARRAY['代数', '多项式'],
  ARRAY['计算题'],
  ARRAY[3]
),
-- 八年级几何题目
(
  '00000000-0000-0000-0000-000000000001',
  '已知三角形ABC中，∠A=60°，∠B=80°，求∠C的度数',
  '解：∠C = 180° - ∠A - ∠B = 180° - 60° - 80° = 40°',
  'test_api',
  '八年级几何三角形内角和',
  ARRAY['几何', '三角形'],
  '初中',
  '八年级下',
  '解答题',
  2,
  ARRAY['八年级下'],
  ARRAY['几何', '三角形'],
  ARRAY['解答题'],
  ARRAY[2]
),
-- 高一数学题目
(
  '00000000-0000-0000-0000-000000000001',
  '求函数f(x)=2x+1的定义域',
  '解：函数f(x)=2x+1是一次函数，定义域为R（全体实数）',
  'test_api',
  '高一数学函数定义域',
  ARRAY['函数', '集合'],
  '高中',
  '高一上',
  '解答题',
  3,
  ARRAY['高一上'],
  ARRAY['函数', '集合'],
  ARRAY['解答题'],
  ARRAY[3]
),
-- 七年级数学题目
(
  '00000000-0000-0000-0000-000000000001',
  '计算：(-3) + 5',
  '解：(-3) + 5 = 2',
  'test_api',
  '七年级有理数加法',
  ARRAY['有理数', '运算'],
  '初中',
  '七年级上',
  '计算题',
  1,
  ARRAY['七年级上'],
  ARRAY['有理数', '运算'],
  ARRAY['计算题'],
  ARRAY[1]
),
-- 八年级选择题
(
  '00000000-0000-0000-0000-000000000001',
  '下列哪个数是无理数？A. 0.5  B. √2  C. 1/3  D. -2',
  '答案：B
解析：√2是无理数，其他都是有理数',
  'test_api',
  '八年级数学无理数选择题',
  ARRAY['数与式', '无理数'],
  '初中',
  '八年级上',
  '选择题',
  2,
  ARRAY['八年级上'],
  ARRAY['数与式', '无理数'],
  ARRAY['选择题'],
  ARRAY[2]
),
-- 九年级难题
(
  '00000000-0000-0000-0000-000000000001',
  '已知抛物线y=ax²+bx+c经过点(0,3)，(1,0)，(3,0)，求a、b、c的值',
  '解：将三个点代入方程得到方程组...
最终得：a=-1, b=4, c=3',
  'test_api',
  '九年级二次函数综合题',
  ARRAY['函数', '二次函数'],
  '初中',
  '九年级下',
  '解答题',
  4,
  ARRAY['九年级下'],
  ARRAY['函数', '二次函数'],
  ARRAY['解答题'],
  ARRAY[4]
),
-- 高二数学题目
(
  '00000000-0000-0000-0000-000000000001',
  '求sin30°的值',
  '解：sin30° = 1/2',
  'test_api',
  '高二三角函数基础',
  ARRAY['三角函数'],
  '高中',
  '高二上',
  '填空题',
  2,
  ARRAY['高二上'],
  ARRAY['三角函数'],
  ARRAY['填空题'],
  ARRAY[2]
);


