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
