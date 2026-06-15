import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UserPlus, UserCheck, Users } from "lucide-react";
import { followApi } from "@/db/api";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "miaoda-auth-react";
import type { Profile } from "@/types/types";

interface UserSearchCardProps {
  user: Profile;
  onFollowChange?: () => void;
}

/**
 * 用户搜索信息栏组件
 * 
 * 用于在论坛搜索结果页或私信/好友添加界面展示搜索到的用户信息
 * 
 * 功能：
 * 1. 显示用户头像、昵称、个人签名摘要
 * 2. 点击卡片跳转到用户个人主页（无刷新）
 * 3. 关注按钮：动态显示关注状态，支持页面内无刷新操作
 */
export default function UserSearchCard({ user, onFollowChange }: UserSearchCardProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const [followStatus, setFollowStatus] = useState<'none' | 'following' | 'mutual'>('none');
  const [isLoading, setIsLoading] = useState(false);

  // 加载关注状态
  useEffect(() => {
    if (currentUser?.id && user.id && currentUser.id !== user.id) {
      loadFollowStatus();
    }
  }, [currentUser?.id, user.id]);

  const loadFollowStatus = async () => {
    if (!currentUser?.id) return;
    
    try {
      const status = await followApi.getFollowStatus(currentUser.id, user.id);
      setFollowStatus(status);
    } catch (error) {
      console.error("加载关注状态失败:", error);
    }
  };

  // 处理关注/取消关注
  const handleFollowToggle = async (e: React.MouseEvent) => {
    e.stopPropagation(); // 阻止事件冒泡，避免触发卡片点击

    if (!currentUser?.id) {
      toast({
        title: "请先登录",
        variant: "destructive"
      });
      return;
    }

    if (currentUser.id === user.id) {
      return; // 不能关注自己
    }

    setIsLoading(true);
    try {
      if (followStatus === 'none') {
        // 关注
        await followApi.followUser(user.id);
        setFollowStatus('following');
        toast({
          title: "关注成功"
        });
      } else {
        // 取消关注
        await followApi.unfollowUser(user.id);
        setFollowStatus('none');
        toast({
          title: "已取消关注"
        });
      }
      
      // 通知父组件关注状态已改变
      onFollowChange?.();
    } catch (error) {
      console.error("操作失败:", error);
      toast({
        title: "操作失败",
        description: error instanceof Error ? error.message : "请稍后重试",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 跳转到用户主页
  const handleCardClick = () => {
    navigate(`/user/${user.id}`);
  };

  // 获取按钮文字和图标
  const getFollowButtonContent = () => {
    switch (followStatus) {
      case 'mutual':
        return {
          text: '互相关注',
          icon: <Users className="h-4 w-4" />,
          variant: 'secondary' as const
        };
      case 'following':
        return {
          text: '已关注',
          icon: <UserCheck className="h-4 w-4" />,
          variant: 'secondary' as const
        };
      default:
        return {
          text: '关注',
          icon: <UserPlus className="h-4 w-4" />,
          variant: 'default' as const
        };
    }
  };

  const buttonContent = getFollowButtonContent();

  // 截取个人签名摘要（前20字）
  const bioSummary = user.bio 
    ? user.bio.length > 20 
      ? `${user.bio.substring(0, 20)}...` 
      : user.bio
    : '这个人很懒，什么都没写~';

  // 不显示当前用户自己
  const isCurrentUser = currentUser?.id === user.id;

  return (
    <Card 
      className="hover:shadow-md transition-shadow cursor-pointer"
      onClick={handleCardClick}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          {/* 左侧：用户头像 */}
          <Avatar className="h-14 w-14 shrink-0">
            <AvatarImage src={user.avatar_url || undefined} alt={user.nickname || '用户'} />
            <AvatarFallback className="text-lg">
              {user.nickname?.[0] || '用'}
            </AvatarFallback>
          </Avatar>

          {/* 中间：用户信息 */}
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-base truncate">
              {user.nickname || (user.email ? user.email.replace(/@miaoda\.com$/, '') : '匿名用户')}
            </h3>
            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
              {bioSummary}
            </p>
          </div>

          {/* 右侧：关注按钮 */}
          {!isCurrentUser && (
            <Button
              variant={buttonContent.variant}
              size="sm"
              onClick={handleFollowToggle}
              disabled={isLoading}
              className="shrink-0"
            >
              {buttonContent.icon}
              <span className="ml-1">{buttonContent.text}</span>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
