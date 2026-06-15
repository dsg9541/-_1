/*
# 修复 handle_new_user 触发器函数的默认角色

1. 问题
   - 触发器函数 handle_new_user 中硬编码了 'user' 角色
   - 导致新注册用户始终是普通用户，而不是管理员

2. 修改内容
   - 将触发器函数中的默认角色从 'user' 改为 'admin'
   - 第一个用户依然是 'master'
   - 后续用户都是 'admin'

3. 注意事项
   - 此修改只影响新注册的用户
   - 已存在的用户角色不会改变
*/

-- 修改 handle_new_user 触发器函数
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  IF OLD.confirmed_at IS NULL AND NEW.confirmed_at IS NOT NULL THEN
    SELECT COUNT(*) INTO user_count FROM profiles;
    INSERT INTO profiles (id, phone, email, role)
    VALUES (
      NEW.id,
      NEW.phone,
      NEW.email,
      CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'admin'::user_role END
    );
  END IF;
  RETURN NEW;
END;
$$;
