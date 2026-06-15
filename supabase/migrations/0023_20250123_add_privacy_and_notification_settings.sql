/*
# 添加隐私设置和通知设置

## 1. 新增字段到profiles表
- favorites_private (boolean): 收藏夹是否私密，默认false（公开）
- wrong_questions_private (boolean): 错题本是否私密，默认false（公开）
- accept_stranger_messages (boolean): 是否接受非好友私信，默认true（接受）
- notify_reply (boolean): 是否接收回复/评论通知，默认true
- notify_like (boolean): 是否接收点赞/点踩通知，默认true
- notify_follow (boolean): 是否接收新粉丝/好友通知，默认true
- notify_system (boolean): 是否接收系统通知，默认true

## 2. 新增黑名单表
- blacklist表：用于管理用户屏蔽的其他用户

## 3. 新增垃圾箱相关字段
- questions表添加is_deleted字段
- forum_posts表添加is_deleted字段
*/

-- 1. 扩展profiles表，添加隐私设置和通知设置
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS favorites_private boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS wrong_questions_private boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS accept_stranger_messages boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_reply boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_like boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_follow boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notify_system boolean DEFAULT true;

-- 2. 创建黑名单表
CREATE TABLE IF NOT EXISTS blacklist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  blocked_user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  reason text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, blocked_user_id)
);

-- 3. 为questions表添加is_deleted字段
ALTER TABLE questions 
ADD COLUMN IF NOT EXISTS is_deleted boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- 4. 为forum_posts表添加is_deleted字段
ALTER TABLE forum_posts 
ADD COLUMN IF NOT EXISTS is_deleted boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- 5. 创建索引
CREATE INDEX IF NOT EXISTS blacklist_user_id_idx ON blacklist(user_id);
CREATE INDEX IF NOT EXISTS blacklist_blocked_user_id_idx ON blacklist(blocked_user_id);
CREATE INDEX IF NOT EXISTS questions_is_deleted_idx ON questions(is_deleted);
CREATE INDEX IF NOT EXISTS forum_posts_is_deleted_idx ON forum_posts(is_deleted);

-- 6. 添加RLS策略
ALTER TABLE blacklist ENABLE ROW LEVEL SECURITY;

-- 用户可以查看自己的黑名单
CREATE POLICY "Users can view own blacklist" ON blacklist
  FOR SELECT USING (auth.uid() = user_id);

-- 用户可以添加到自己的黑名单
CREATE POLICY "Users can add to own blacklist" ON blacklist
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 用户可以从自己的黑名单中删除
CREATE POLICY "Users can remove from own blacklist" ON blacklist
  FOR DELETE USING (auth.uid() = user_id);

-- 7. 兼容性保证：nickname 字段在 0026 才添加，此处提前确保存在以便函数在任意顺序下均可调用
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nickname text;

-- 7. 创建获取黑名单列表的函数
CREATE OR REPLACE FUNCTION get_blacklist(user_uuid uuid)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  blocked_user_id uuid,
  reason text,
  created_at timestamptz,
  blocked_user_nickname text,
  blocked_user_avatar_url text
) LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  SELECT 
    b.id,
    b.user_id,
    b.blocked_user_id,
    b.reason,
    b.created_at,
    p.nickname,
    p.avatar_url
  FROM blacklist b
  JOIN profiles p ON b.blocked_user_id = p.id
  WHERE b.user_id = user_uuid
  ORDER BY b.created_at DESC;
END;
$$;

-- 8. 创建检查是否被拉黑的函数
CREATE OR REPLACE FUNCTION is_blocked(checker_id uuid, target_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM blacklist 
    WHERE user_id = target_id AND blocked_user_id = checker_id
  );
END;
$$;

-- 9. 更新现有查询，过滤已删除的内容
-- 注意：这不会影响现有的查询，只是为了确保新查询能正确过滤已删除内容
