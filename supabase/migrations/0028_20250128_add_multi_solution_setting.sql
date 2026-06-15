/*
# 添加多思路功能设置

1. 修改表
- `profiles`
  - 添加 `enable_multi_solutions` (boolean, default: true) - 是否启用多思路功能

2. 说明
- 用户可以在设置中选择是否使用多思路功能
- 默认开启为true
- 如果设置为false，则解题界面不显示思路切换按钮
*/

-- 添加多思路功能开关字段
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS enable_multi_solutions boolean DEFAULT true NOT NULL;

-- 为现有用户设置默认值
UPDATE profiles SET enable_multi_solutions = true WHERE enable_multi_solutions IS NULL;
