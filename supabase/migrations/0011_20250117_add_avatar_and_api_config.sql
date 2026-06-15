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
