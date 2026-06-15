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
