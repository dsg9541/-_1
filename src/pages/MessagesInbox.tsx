import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "miaoda-auth-react";
import { privateMessageApi } from "@/db/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MessageCircle, Pin, Trash2, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import type { ConversationWithProfile } from "@/types/types";
import { InfiniteScrollList } from "@/components/common/InfiniteScrollList";

export default function MessagesInbox() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [conversations, setConversations] = useState<ConversationWithProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      loadConversations();
    }
  }, [user]);

  const loadConversations = async () => {
    if (!user?.id) return;
    
    try {
      setIsLoading(true);
      const data = await privateMessageApi.getConversations(user.id);
      
      // 按置顶和时间排序
      const sorted = data.sort((a, b) => {
        if (a.is_pinned && !b.is_pinned) return -1;
        if (!a.is_pinned && b.is_pinned) return 1;
        return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
      });
      
      setConversations(sorted);
    } catch (error) {
      console.error("加载会话列表失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载会话列表",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleTogglePin = async (conversationId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    try {
      await privateMessageApi.toggleConversationPin(conversationId);
      await loadConversations();
      toast({
        title: "操作成功"
      });
    } catch (error) {
      console.error("置顶操作失败:", error);
      toast({
        title: "操作失败",
        variant: "destructive"
      });
    }
  };

  const handleDeleteConversation = async (conversationId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!confirm("确定要删除这个会话吗？")) return;
    
    try {
      await privateMessageApi.deleteConversation(conversationId);
      await loadConversations();
      toast({
        title: "删除成功"
      });
    } catch (error) {
      console.error("删除会话失败:", error);
      toast({
        title: "删除失败",
        variant: "destructive"
      });
    }
  };

  const handleOpenConversation = (conversationId: string) => {
    navigate(`/messages/${conversationId}`);
  };

  if (!user) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">请先登录</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <MessageCircle className="h-8 w-8" />
          私信
        </h1>
        <p className="text-muted-foreground mt-2">
          {conversations.length > 0 ? `共 ${conversations.length} 个会话` : "暂无会话"}
        </p>
      </div>

      {conversations.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <MessageCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg text-muted-foreground">暂无私信会话</p>
            <p className="text-sm text-muted-foreground mt-2">
              你可以在用户主页向其他用户发送私信
            </p>
          </CardContent>
        </Card>
      ) : (
        <InfiniteScrollList
          items={conversations}
          initialCount={10}
          loadMoreCount={10}
          className="space-y-2"
          endMessage="已加载全部会话"
          renderItem={(conversation) => (
            <Card
              key={conversation.id}
              className="cursor-pointer hover:bg-accent/50 transition-colors"
              onClick={() => handleOpenConversation(conversation.id)}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <Avatar 
                    className="h-12 w-12 cursor-pointer hover:ring-2 hover:ring-primary transition-all"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/user/${conversation.other_user.id}`);
                    }}
                  >
                    <AvatarImage src={conversation.other_user.avatar_url || undefined} />
                    <AvatarFallback>
                      {conversation.other_user.nickname?.[0] || "U"}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">
                          {conversation.other_user.nickname || "未命名用户"}
                        </h3>
                        {conversation.is_pinned && (
                          <Pin className="h-4 w-4 text-primary" />
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(conversation.last_message_at), "MM-dd HH:mm", { locale: zhCN })}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <p className="text-sm text-muted-foreground truncate flex-1">
                        {conversation.last_message_content || "暂无消息"}
                      </p>
                      {conversation.unread_count > 0 && (
                        <Badge variant="destructive" className="ml-2">
                          {conversation.unread_count}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={(e) => handleTogglePin(conversation.id, e)}
                    >
                      <Pin className={`h-4 w-4 ${conversation.is_pinned ? "fill-current" : ""}`} />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={(e) => handleDeleteConversation(conversation.id, e)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        />
      )}
    </div>
  );
}
