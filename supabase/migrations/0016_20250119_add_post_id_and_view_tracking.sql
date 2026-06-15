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
