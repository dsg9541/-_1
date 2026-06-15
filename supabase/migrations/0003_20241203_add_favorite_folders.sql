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
