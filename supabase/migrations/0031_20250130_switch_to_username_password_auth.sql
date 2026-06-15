/*
  # 切换到用户名+密码登录模式
  
  - 触发器改为 AFTER INSERT（立即创建 profile，不再等待 phone confirmed_at）
  - 默认角色改为 admin
  - 保留 phone 字段供历史数据兼容
*/

-- 1. 删除旧的 UPDATE 触发器
DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- 2. 重写触发器函数：AFTER INSERT，不再检查 confirmed_at
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
BEGIN
  SELECT COUNT(*) INTO user_count FROM profiles;
  INSERT INTO profiles (id, phone, email, role)
  VALUES (
    NEW.id,
    NEW.phone,
    NEW.email,
    CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'admin'::user_role END
  );
  RETURN NEW;
END;
$$;

-- 3. 绑定新触发器（AFTER INSERT）
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();
