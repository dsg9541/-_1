/*
# 添加示例题目数据

## 说明
添加一些带有标签的示例题目，用于测试标签筛选功能。

## 数据内容
- 创建一个测试用户（如果不存在）
- 添加多个不同年级、知识类型、题目类型和难度的题目
- 每个题目都包含完整的标签数组

## 注意事项
- 标签数组包含多个值，用于测试多标签筛选
*/

-- 在 auth.users 中创建测试用户（profiles.id 外键依赖 auth.users.id）
INSERT INTO auth.users (id, email, email_confirmed_at, created_at, updated_at, raw_app_meta_data)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'test@example.com',
  now(),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}'
)
ON CONFLICT (id) DO NOTHING;

-- 创建测试用户（如果不存在）
INSERT INTO profiles (id, phone, email, role)
VALUES ('00000000-0000-0000-0000-000000000001', NULL, 'test@example.com', 'user')
ON CONFLICT (id) DO NOTHING;

-- 插入示例题目
INSERT INTO questions (
  user_id,
  question_text,
  answer,
  api_used,
  description,
  knowledge_types,
  grade_level,
  grade,
  question_type,
  difficulty_stars,
  grade_tags,
  knowledge_type_tags,
  question_type_tags,
  difficulty_star_tags
) VALUES
-- 八年级数学题目
(
  '00000000-0000-0000-0000-000000000001',
  '解方程：2x + 5 = 13',
  '解：2x = 13 - 5
2x = 8
x = 4',
  'test_api',
  '八年级数学方程题',
  ARRAY['代数', '方程'],
  '初中',
  '八年级上',
  '解答题',
  2,
  ARRAY['八年级上'],
  ARRAY['代数', '方程'],
  ARRAY['解答题'],
  ARRAY[2]
),
-- 九年级数学题目
(
  '00000000-0000-0000-0000-000000000001',
  '计算：(x+2)(x-3)',
  '解：原式 = x² - 3x + 2x - 6 = x² - x - 6',
  'test_api',
  '九年级数学因式分解',
  ARRAY['代数', '多项式'],
  '初中',
  '九年级上',
  '计算题',
  3,
  ARRAY['九年级上'],
  ARRAY['代数', '多项式'],
  ARRAY['计算题'],
  ARRAY[3]
),
-- 八年级几何题目
(
  '00000000-0000-0000-0000-000000000001',
  '已知三角形ABC中，∠A=60°，∠B=80°，求∠C的度数',
  '解：∠C = 180° - ∠A - ∠B = 180° - 60° - 80° = 40°',
  'test_api',
  '八年级几何三角形内角和',
  ARRAY['几何', '三角形'],
  '初中',
  '八年级下',
  '解答题',
  2,
  ARRAY['八年级下'],
  ARRAY['几何', '三角形'],
  ARRAY['解答题'],
  ARRAY[2]
),
-- 高一数学题目
(
  '00000000-0000-0000-0000-000000000001',
  '求函数f(x)=2x+1的定义域',
  '解：函数f(x)=2x+1是一次函数，定义域为R（全体实数）',
  'test_api',
  '高一数学函数定义域',
  ARRAY['函数', '集合'],
  '高中',
  '高一上',
  '解答题',
  3,
  ARRAY['高一上'],
  ARRAY['函数', '集合'],
  ARRAY['解答题'],
  ARRAY[3]
),
-- 七年级数学题目
(
  '00000000-0000-0000-0000-000000000001',
  '计算：(-3) + 5',
  '解：(-3) + 5 = 2',
  'test_api',
  '七年级有理数加法',
  ARRAY['有理数', '运算'],
  '初中',
  '七年级上',
  '计算题',
  1,
  ARRAY['七年级上'],
  ARRAY['有理数', '运算'],
  ARRAY['计算题'],
  ARRAY[1]
),
-- 八年级选择题
(
  '00000000-0000-0000-0000-000000000001',
  '下列哪个数是无理数？A. 0.5  B. √2  C. 1/3  D. -2',
  '答案：B
解析：√2是无理数，其他都是有理数',
  'test_api',
  '八年级数学无理数选择题',
  ARRAY['数与式', '无理数'],
  '初中',
  '八年级上',
  '选择题',
  2,
  ARRAY['八年级上'],
  ARRAY['数与式', '无理数'],
  ARRAY['选择题'],
  ARRAY[2]
),
-- 九年级难题
(
  '00000000-0000-0000-0000-000000000001',
  '已知抛物线y=ax²+bx+c经过点(0,3)，(1,0)，(3,0)，求a、b、c的值',
  '解：将三个点代入方程得到方程组...
最终得：a=-1, b=4, c=3',
  'test_api',
  '九年级二次函数综合题',
  ARRAY['函数', '二次函数'],
  '初中',
  '九年级下',
  '解答题',
  4,
  ARRAY['九年级下'],
  ARRAY['函数', '二次函数'],
  ARRAY['解答题'],
  ARRAY[4]
),
-- 高二数学题目
(
  '00000000-0000-0000-0000-000000000001',
  '求sin30°的值',
  '解：sin30° = 1/2',
  'test_api',
  '高二三角函数基础',
  ARRAY['三角函数'],
  '高中',
  '高二上',
  '填空题',
  2,
  ARRAY['高二上'],
  ARRAY['三角函数'],
  ARRAY['填空题'],
  ARRAY[2]
);
