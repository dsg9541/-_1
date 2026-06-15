import { useState, useEffect } from "react";
import { useAuth } from "miaoda-auth-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, UserX, Trash2 } from "lucide-react";
import { blacklistApi } from "@/db/api";
import type { BlacklistWithProfile } from "@/types/types";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function Blacklist() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [blacklist, setBlacklist] = useState<BlacklistWithProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      loadBlacklist();
    }
  }, [user]);

  const loadBlacklist = async () => {
    if (!user?.id) return;

    try {
      setIsLoading(true);
      const data = await blacklistApi.getBlacklist(user.id);
      setBlacklist(data);
    } catch (error) {
      console.error("加载黑名单失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载黑名单",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveFromBlacklist = async (blockedUserId: string) => {
    if (!user?.id) return;

    try {
      await blacklistApi.removeFromBlacklist(user.id, blockedUserId);
      toast({
        title: "移除成功",
        description: "已从黑名单中移除"
      });
      setBlacklist(prev => prev.filter(item => item.blocked_user_id !== blockedUserId));
    } catch (error) {
      console.error("移除黑名单失败:", error);
      toast({
        title: "移除失败",
        description: "无法从黑名单中移除",
        variant: "destructive"
      });
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-6">
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="mb-4"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回
        </Button>
        <h1 className="text-3xl font-bold mb-2">黑名单管理</h1>
        <p className="text-muted-foreground">管理已屏蔽的用户</p>
      </div>

      {blacklist.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <UserX className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">黑名单为空</p>
            <p className="text-sm text-muted-foreground mt-2">
              您还没有屏蔽任何用户
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {blacklist.map((item) => (
            <Card key={item.id}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1">
                    <Avatar 
                      className="h-12 w-12 cursor-pointer"
                      onClick={() => navigate(`/user/${item.blocked_user_id}`)}
                    >
                      <AvatarImage src={item.blocked_user.avatar_url || undefined} />
                      <AvatarFallback>
                        {item.blocked_user.nickname?.[0] || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 
                          className="font-semibold cursor-pointer hover:underline"
                          onClick={() => navigate(`/user/${item.blocked_user_id}`)}
                        >
                          {item.blocked_user.nickname || '未命名用户'}
                        </h3>
                      </div>
                      <div className="space-y-1 mt-1">
                        <p className="text-sm text-muted-foreground">
                          屏蔽时间：{format(new Date(item.created_at), 'PPP', { locale: zhCN })}
                        </p>
                        {item.reason && (
                          <p className="text-sm text-muted-foreground">
                            原因：{item.reason}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        移除
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>确认移除</AlertDialogTitle>
                        <AlertDialogDescription>
                          确定要将 {item.blocked_user.nickname || '该用户'} 从黑名单中移除吗？
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>取消</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => handleRemoveFromBlacklist(item.blocked_user_id)}
                        >
                          确定移除
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
