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
