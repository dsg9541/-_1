/*
# 修复send_private_message函数返回值

## 说明
修改send_private_message函数，使其返回conversation_id而不是message_id，
以便前端可以直接跳转到会话页面。

## 修改内容
- 修改返回值类型说明
- 在所有RETURN语句中返回v_conversation_id
*/

-- 删除旧函数
DROP FUNCTION IF EXISTS send_private_message(uuid, text, text, text);
DROP FUNCTION IF EXISTS send_private_message(uuid, text);

-- 重新创建函数，返回conversation_id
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
    
    RETURN v_conversation_id;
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
    
    RETURN v_conversation_id;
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
  
  RETURN v_conversation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
