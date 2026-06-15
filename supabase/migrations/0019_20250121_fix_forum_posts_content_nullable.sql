/*
# 修复forum_posts表的content字段

1. 修改
- 将forum_posts表的content字段改为可空
*/

ALTER TABLE forum_posts ALTER COLUMN content DROP NOT NULL;
