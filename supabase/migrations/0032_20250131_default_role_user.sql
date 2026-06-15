-- 后续注册用户默认角色改为 user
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
    CASE WHEN user_count = 0 THEN 'master'::user_role ELSE 'user'::user_role END
  );
  RETURN NEW;
END;
$$;