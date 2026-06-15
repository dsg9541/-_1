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
