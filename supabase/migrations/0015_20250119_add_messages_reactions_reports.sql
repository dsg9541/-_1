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
