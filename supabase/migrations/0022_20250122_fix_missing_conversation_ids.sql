/*
# 修复缺失的 conversation_id

## 说明
为旧的私信消息补充 conversation_id 字段，确保所有消息都关联到对应的会话。

## 操作步骤
1. 遍历所有 conversation_id 为 NULL 的消息
2. 根据 sender_id 和 receiver_id 查找或创建对应的会话
3. 更新消息的 conversation_id

## 注意事项
- 此迁移是幂等的，可以安全地多次执行
- 使用 LEAST/GREATEST 确保 participant1_id < participant2_id
*/

-- 为所有缺失 conversation_id 的消息补充会话ID
DO $$
DECLARE
  msg_record RECORD;
  v_conversation_id uuid;
  v_participant1_id uuid;
  v_participant2_id uuid;
BEGIN
  -- 遍历所有 conversation_id 为 NULL 的消息
  FOR msg_record IN 
    SELECT id, sender_id, receiver_id 
    FROM private_messages 
    WHERE conversation_id IS NULL
  LOOP
    -- 确保 participant1_id < participant2_id
    IF msg_record.sender_id < msg_record.receiver_id THEN
      v_participant1_id := msg_record.sender_id;
      v_participant2_id := msg_record.receiver_id;
    ELSE
      v_participant1_id := msg_record.receiver_id;
      v_participant2_id := msg_record.sender_id;
    END IF;
    
    -- 查找或创建会话
    SELECT id INTO v_conversation_id
    FROM conversations
    WHERE participant1_id = v_participant1_id 
      AND participant2_id = v_participant2_id;
    
    -- 如果会话不存在，创建新会话
    IF v_conversation_id IS NULL THEN
      INSERT INTO conversations (
        participant1_id, 
        participant2_id,
        last_message_at,
        is_activated,
        created_at,
        updated_at
      )
      VALUES (
        v_participant1_id, 
        v_participant2_id,
        now(),
        true,
        now(),
        now()
      )
      RETURNING id INTO v_conversation_id;
      
      RAISE NOTICE '创建新会话: % (参与者: %, %)', v_conversation_id, v_participant1_id, v_participant2_id;
    END IF;
    
    -- 更新消息的 conversation_id
    UPDATE private_messages
    SET conversation_id = v_conversation_id
    WHERE id = msg_record.id;
    
    RAISE NOTICE '更新消息 % 的 conversation_id 为 %', msg_record.id, v_conversation_id;
  END LOOP;
  
  RAISE NOTICE '完成：所有消息的 conversation_id 已更新';
END $$;

-- 更新会话的最后消息时间和内容
UPDATE conversations c
SET 
  last_message_at = (
    SELECT MAX(created_at)
    FROM private_messages
    WHERE conversation_id = c.id
  ),
  last_message_content = (
    SELECT LEFT(content, 100)
    FROM private_messages
    WHERE conversation_id = c.id
    ORDER BY created_at DESC
    LIMIT 1
  ),
  updated_at = now()
WHERE EXISTS (
  SELECT 1 FROM private_messages WHERE conversation_id = c.id
);
