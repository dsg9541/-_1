-- 0. 确保 api_configs 表存在 is_active 字段（兼容旧环境或手动建表场景）
ALTER TABLE api_configs ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;

-- 1. 给 api_configs 加 user_id 字段（NULL = 全局默认）
ALTER TABLE api_configs ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- 2. 为快速按用户查询建索引
CREATE INDEX IF NOT EXISTS idx_api_configs_user_id ON api_configs(user_id);

-- 3. 启用 RLS
ALTER TABLE api_configs ENABLE ROW LEVEL SECURITY;

-- 4. 删除旧策略（如存在）
DROP POLICY IF EXISTS "api_configs_select" ON api_configs;
DROP POLICY IF EXISTS "api_configs_insert" ON api_configs;
DROP POLICY IF EXISTS "api_configs_update" ON api_configs;
DROP POLICY IF EXISTS "api_configs_delete" ON api_configs;

-- 5. 所有已登录用户可读：自己的私有 API + 全局默认 API
CREATE POLICY "api_configs_select" ON api_configs
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      user_id = auth.uid() OR user_id IS NULL
    )
  );

-- 6. 所有已登录用户可插入自己的私有 API（user_id 必须等于自己）
CREATE POLICY "api_configs_insert" ON api_configs
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

-- 7. 用户只能更新/删除自己的 API；全局默认 API 通过 SECURITY DEFINER 函数由 master 修改
CREATE POLICY "api_configs_update" ON api_configs
  FOR UPDATE USING (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

CREATE POLICY "api_configs_delete" ON api_configs
  FOR DELETE USING (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

-- 8. master 管理全局默认 API 的 SECURITY DEFINER 函数
CREATE OR REPLACE FUNCTION upsert_global_api_config(
  p_id uuid,
  p_name text,
  p_endpoint text,
  p_api_key text,
  p_is_active boolean,
  p_description text
)
RETURNS api_configs
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_role user_role;
  v_result api_configs;
BEGIN
  SELECT role INTO v_role FROM profiles WHERE id = auth.uid();
  IF v_role <> 'master' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO api_configs(name, endpoint, api_key, is_active, description, user_id)
    VALUES(p_name, p_endpoint, p_api_key, p_is_active, p_description, NULL)
    RETURNING * INTO v_result;
  ELSE
    UPDATE api_configs SET
      name = p_name,
      endpoint = p_endpoint,
      api_key = p_api_key,
      is_active = p_is_active,
      description = p_description
    WHERE id = p_id AND user_id IS NULL
    RETURNING * INTO v_result;
  END IF;

  RETURN v_result;
END;
$$;

-- 9. master 删除全局默认 API 的 SECURITY DEFINER 函数
CREATE OR REPLACE FUNCTION delete_global_api_config(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_role user_role;
BEGIN
  SELECT role INTO v_role FROM profiles WHERE id = auth.uid();
  IF v_role <> 'master' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  DELETE FROM api_configs WHERE id = p_id AND user_id IS NULL;
END;
$$;

-- 10. master 切换全局默认 API 激活状态
CREATE OR REPLACE FUNCTION toggle_global_api_active(p_id uuid, p_is_active boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_role user_role;
BEGIN
  SELECT role INTO v_role FROM profiles WHERE id = auth.uid();
  IF v_role <> 'master' THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  UPDATE api_configs SET is_active = p_is_active WHERE id = p_id AND user_id IS NULL;
END;
$$;