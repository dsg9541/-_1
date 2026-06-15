/*
# 添加昵称字段到profiles表

## 1. 新增字段
- `nickname` (text, nullable): 用户昵称，支持中文、英文、数字、特殊字符

## 2. 说明
- 新用户注册时昵称为空，需要在引导流程中设置
- 用户可以跳过昵称设置，系统会自动生成默认昵称
- 昵称可以在个人中心随时修改

*/

-- 添加昵称字段
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nickname text;

-- 为现有用户生成默认昵称（如果昵称为空）
UPDATE profiles 
SET nickname = '用户' || substring(id::text from 1 for 8)
WHERE nickname IS NULL;
