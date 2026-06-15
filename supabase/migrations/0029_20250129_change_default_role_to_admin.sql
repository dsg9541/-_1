/*
# 修改默认用户角色为管理员

1. 修改内容
   - 将 profiles 表的 role 字段默认值从 'user' 改为 'admin'
   - 这样新注册的用户默认就是管理员身份

2. 注意事项
   - 此修改只影响新注册的用户
   - 已存在的用户角色不会改变
*/

-- 修改 profiles 表的 role 字段默认值
ALTER TABLE profiles 
ALTER COLUMN role SET DEFAULT 'admin'::user_role;
