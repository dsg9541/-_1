/*
# 添加题目描述字段

## 变更说明
为questions表添加description字段，用于存储AI生成的简短题目描述（10字以内）

## 表结构变更
- questions表
  - 新增字段：description (text) - AI生成的简短题目描述

## 说明
此字段将在保存题目时由AI自动生成，用于在学习记录界面快速预览题目内容
*/

-- 添加description字段到questions表
ALTER TABLE questions ADD COLUMN IF NOT EXISTS description text;
