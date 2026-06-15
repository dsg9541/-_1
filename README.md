# 慧解 

## 1. 系统概述

慧解是一套智能解题平台，集成多模态学习、论坛交流、错题管理、用户社交等功能。

核心功能：
- 智能解题接口（支持文本、图片输入）
- 题目收藏夹与错题本管理
- 论坛帖子与评论系统
- 用户关注、私信、好友系统
- 角色权限控制（user / admin / master）
- 管理后台（用户管理、数据库维护）

## 2. 技术栈

| 层级 | 技术 |
|------|------|
| 前端框架 | React 18 + TypeScript |
| 构建工具 | Vite 5 |
| UI 组件库 | shadcn/ui + Radix UI + Tailwind CSS |
| 路由 | React Router v6 |
| 状态管理 | React Context + Hooks |
| 后端存储 | Supabase (PostgreSQL + Auth + Storage) |
| 认证方式 | 用户名 + 密码（基于 Supabase Auth 的 email 模拟） |
| 静态资源 | 图片上传至 Supabase Storage |

## 3. 环境依赖

- Node.js ≥ 20
- pnpm ≥ 8
- Supabase 项目（自托管或云服务）

## 4. 环境变量配置

在项目根目录创建 `.env` 文件：

```env
# Supabase 连接
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>

# 登录方式（固定为 username，不可更改）
VITE_LOGIN_TYPE=username

# 协议策略
VITE_SHOW_POLICY=true
VITE_POLICY_PREFIX=登录即表示同意
VITE_PRIVACY_POLICY_URL=https://<your-domain>/privacy
VITE_USER_POLICY_URL=https://<your-domain>/terms

# 环境标识
VITE_API_ENV=production
VITE_APP_ID=<your-app-id>
```

变量说明：

| 变量 | 必填 | 说明 |
|------|------|------|
| VITE_SUPABASE_URL | 是 | Supabase 项目端点 |
| VITE_SUPABASE_ANON_KEY | 是 | Supabase 客户端 anon key |
| VITE_LOGIN_TYPE | 是 | 必须为 `username` |
| VITE_SHOW_POLICY | 否 | 是否显示用户协议链接 |
| VITE_PRIVACY_POLICY_URL | 否 | 隐私政策页面 URL |
| VITE_USER_POLICY_URL | 否 | 用户协议页面 URL |
| VITE_API_ENV | 否 | 环境标识（development / production） |
| VITE_APP_ID | 否 | 应用 ID（多应用场景使用） |

## 5. 数据库部署

项目使用 Supabase 作为数据库和认证服务，所有表结构和安全策略通过迁移脚本管理。

### 5.1 迁移脚本位置

迁移脚本存储在 `supabase/migrations/` 目录下，按执行顺序排列：

- `01_init_database.sql` - 初始化数据库：用户角色、配置表、题目表、收藏表等
- `02_add_question_description.sql` - 题目描述字段
- `03_add_favorite_folders.sql` - 收藏夹系统
- `04_fix_favorites_unique_constraint.sql` - 收藏唯一约束修复
- `05_add_question_metadata.sql` - 题目元数据字段
- `06_add_wrong_question_folders.sql` - 错题夹系统
- `07_add_hierarchical_tags.sql` - 层级标签
- `08_update_tags_to_arrays.sql` - 标签数组化
- `10_add_difficulty_stars_array.sql` - 难度星级
- `11_add_sample_questions_with_tags.sql` - 示例题目
- `20250117_*.sql` - 头像、知识字段、全局题目、论坛增强
- `20250119_*.sql` - 帖子解答、消息、反应、举报
- `20250120_*.sql` - 社交功能（关注、私信、好友）
- `20250121_*.sql` - 消息系统增强
- `20250122_*.sql` - 论坛和个人中心增强
- `20250123_*.sql` - 隐私和通知设置
- `20250124_*.sql` - 存储空间创建
- `20250125_*.sql` - 强制单一 master
- `20250126_*.sql` - 昵称字段
- `20250127_*.sql` - 多解法支持
- `20250128_*.sql` - 多解法开关
- `20250129_*.sql` - 默认角色调整
- `00032_20250130_switch_to_username_password_auth.sql` - 用户名密码登录切换

### 5.2 部署步骤

使用 Supabase CLI 执行迁移：

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

或通过 Supabase 控制台的 SQL 编辑器按顺序逐个粘贴执行迁移脚本。

### 5.3 必要的认证配置

迁移完成后，进入 Supabase 控制台 **Authentication → Settings** ，完成以下设置：

- 关闭 **Email Confirmations** 选项（用户名密码模式下无需邮箱验证）
- 关闭 **Phone Confirmations** 选项（如果之前启用过）

### 5.4 存储空间创建

在 Supabase 控制台 **Storage → New Bucket** 创建 `avatars` bucket，并配置 RLS 策略允讨认证用户上传和读取。

## 6. 管理员账号初始化

系统使用角色分级系统：user / admin / master。

第一个注册的用户自动分配 `master` 角色，后续注册的用户自动分配 `admin` 角色。

初始化方式：

1. 访问应用注册页面
2. 注册一个用户名（如 `1`）
3. 账号自动拥有 `master` 权限

ps.目前注册默认存有一个test账户,因部分问题导致目前存在测试账号争夺权限的可能。

## 7. 前端构建与部署

### 7.1 依赖安装

```bash
pnpm install
```

### 7.2 代码检查

```bash
pnpm run lint
```

该命令执行 TypeScript 类型检查、循环依赖分析和 AST 扫描。

### 7.3 生产构建

```bash
pnpm exec vite build --mode production
```

构建输出至 `dist/` 目录，包含静态资源和 `index.html`。

### 7.4 部署方式

本项目为纯前端 SPA，可部署到任意静态网站托管服务或 CDN：

- Vercel / Netlify / Cloudflare Pages
- Nginx / Apache 自建服务器
- 对象存储静态网站功能

部署时需要配置所有请求重定向到 `index.html`，以支持前端路由。

**Nginx 配置示例：**

```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/app/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass https://your-supabase-endpoint;
    }
}
```

## 8. 供应商依赖对接

系统主要依赖以下第三方服务：

| 服务 | 用途 | 配置位置 |
|------|------|----------|
| Supabase Auth | 用户注册登录 | `.env` 中的 Supabase URL 和 Anon Key |
| Supabase Database | 数据持久化 | SQL 迁移脚本 |
| Supabase Storage | 头像等图片存储 | 控制台手动创建 avatars bucket |
| Supabase Realtime | 实时数据更新 | 控制台启用 Realtime |
| 百度 OCR | 图片文字识别 | 系统直接调用云端 API |
| 百度文心一言 | 多模态解题 | 系统直接调用云端 API |

## 9. 运维注意事项

- 定期备份 Supabase 数据库
- 监控第三方 API 调用频率和费用
- 存储空间管理：定期清理未使用的头像文件
- 用户协议和隐私政策页面需单独维护，应与法务确认后上线

## 10. 常见问题排查

| 现象 | 可能原因 | 处理方法 |
|------|----------|----------|
| 登录页面为空白 | 环境变量未配置 | 检查 `.env` 中 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY` |
| 注册后重复弹出引导页 | Supabase 数据同步延迟 | 系统已通过 `sessionStorage` 标记绕过延迟窗口，属正常设计 |
| 头像上传失败 | Storage bucket 未创建 | 在 Supabase 控制台创建 `avatars` bucket 并配置 RLS |
| 论坛图片加载失败 | 图片超级连接过期 | 检查 Supabase Storage 图片超级连接设置 |
| 验证码发送失败 | 之前配置了手机验证 | 确认认证设置中已关闭邮箱和手机验证 |
