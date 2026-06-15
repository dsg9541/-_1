/*
# 强制单一Master权限约束

## 1. 功能说明
本迁移文件实现系统中只能存在一位Master的约束，确保权限管理的唯一性和安全性。

## 2. 实现内容

### 2.1 创建唯一索引
- 在profiles表上创建部分唯一索引
- 仅对role='master'的记录生效
- 确保数据库层面只能存在一个Master

### 2.2 创建触发器函数
- 创建检查函数prevent_master_role_change
- 防止将现有Master降级
- 防止创建多个Master
- 允许Master自己修改其他字段（但不能修改role）

### 2.3 创建触发器
- 在INSERT和UPDATE操作前触发
- 自动检查Master角色的唯一性
- 阻止违反规则的操作

## 3. 安全规则
- 系统中只能存在一位Master
- 不能将Master降级为其他角色
- 不能将其他用户升级为Master（如果已存在Master）
- Master可以修改自己的其他信息，但不能修改role字段

## 4. 注意事项
- 此约束在数据库层面强制执行
- 即使绕过前端验证，数据库也会拒绝违规操作
- 确保数据一致性和权限安全性
*/

-- 创建部分唯一索引，确保只能有一个Master
-- 部分索引只对role='master'的记录生效
CREATE UNIQUE INDEX IF NOT EXISTS profiles_single_master_idx 
ON profiles (role) 
WHERE role = 'master';

-- 创建触发器函数，防止Master角色被修改或创建多个Master
CREATE OR REPLACE FUNCTION prevent_master_role_change()
RETURNS TRIGGER AS $$
DECLARE
  existing_master_count INTEGER;
  old_role user_role;
BEGIN
  -- 对于UPDATE操作，检查是否试图修改Master的角色
  IF TG_OP = 'UPDATE' THEN
    -- 获取旧的角色
    old_role := OLD.role;
    
    -- 如果原来是Master，不允许修改角色
    IF old_role = 'master' AND NEW.role != 'master' THEN
      RAISE EXCEPTION '不能将Master降级为其他角色';
    END IF;
    
    -- 如果试图将其他角色改为Master，检查是否已存在Master
    IF old_role != 'master' AND NEW.role = 'master' THEN
      SELECT COUNT(*) INTO existing_master_count
      FROM profiles
      WHERE role = 'master' AND id != NEW.id;
      
      IF existing_master_count > 0 THEN
        RAISE EXCEPTION '系统只能存在一位Master，不能将其他用户设置为Master';
      END IF;
    END IF;
  END IF;
  
  -- 对于INSERT操作，检查是否试图创建新的Master
  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'master' THEN
      SELECT COUNT(*) INTO existing_master_count
      FROM profiles
      WHERE role = 'master';
      
      IF existing_master_count > 0 THEN
        RAISE EXCEPTION '系统只能存在一位Master，不能创建新的Master账户';
      END IF;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 创建触发器
DROP TRIGGER IF EXISTS enforce_single_master ON profiles;
CREATE TRIGGER enforce_single_master
  BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION prevent_master_role_change();

-- 添加注释
COMMENT ON INDEX profiles_single_master_idx IS '确保系统中只能存在一个Master角色';
COMMENT ON FUNCTION prevent_master_role_change() IS '防止Master角色被修改或创建多个Master';
