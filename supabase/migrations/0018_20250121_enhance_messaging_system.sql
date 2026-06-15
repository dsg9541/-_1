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
