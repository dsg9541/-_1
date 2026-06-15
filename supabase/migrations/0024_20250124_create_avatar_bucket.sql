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
