import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "miaoda-auth-react";
import { notificationApi, privateMessageApi, messagesApi } from "@/db/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Bell,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  AtSign,
  UserPlus,
  Users,
  AlertCircle,
  Mail,
  Loader2,
  Check,
  Trash2,
  Pin,
  PinOff,
  Flag
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { usePagination } from "@/hooks/usePagination";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import type { NotificationWithProfile, NotificationType, NotificationStats, ConversationWithProfile, Message } from "@/types/types";

// 通知类型配置
const NOTIFICATION_TYPES: {
  key: NotificationType | 'report';
  label: string;
  icon: React.ReactNode;
}[] = [
  { key: "private_message", label: "私信", icon: <Mail className="h-4 w-4" /> },
  { key: "reply", label: "回复/评论", icon: <MessageSquare className="h-4 w-4" /> },
  { key: "like", label: "点赞", icon: <ThumbsUp className="h-4 w-4" /> },
  { key: "dislike", label: "点踩", icon: <ThumbsDown className="h-4 w-4" /> },
  { key: "mention", label: "@我", icon: <AtSign className="h-4 w-4" /> },
  { key: "follow", label: "新粉丝", icon: <UserPlus className="h-4 w-4" /> },
  { key: "system", label: "系统通知", icon: <AlertCircle className="h-4 w-4" /> },
  { key: "report", label: "举报消息", icon: <Flag className="h-4 w-4" /> },
  { key: "report_result", label: "举报结果", icon: <AlertCircle className="h-4 w-4" /> }
];

export default function Mailbox() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<NotificationType | 'report'>("private_message");
  const [allNotifications, setAllNotifications] = useState<NotificationWithProfile[]>([]);
  const [conversations, setConversations] = useState<ConversationWithProfile[]>([]);
  const [reportMessages, setReportMessages] = useState<Message[]>([]);
  const [stats, setStats] = useState<NotificationStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);

  // 使用分页Hook
  const {
    displayedData: notifications,
    isLoadingMore,
    hasMore,
    loadMore,
    setAllData: setNotifications,
    reset
  } = usePagination<NotificationWithProfile>({
    initialData: [],
    pageSize: 10
  });

  // 使用无限滚动Hook
  const { loadMoreRef } = useInfiniteScroll({
    onLoadMore: loadMore,
    hasMore,
    isLoading: isLoadingMore
  });

  useEffect(() => {
    if (user?.id) {
      if (activeTab === "private_message") {
        loadConversations();
      } else if (activeTab === "report") {
        loadReportMessages();
      } else {
        loadNotifications();
      }
      loadStats();
      // 当切换Tab时，自动标记该类别的所有通知为已读
      markCurrentTabAsRead();
    }
  }, [user, activeTab]);

  const loadReportMessages = async () => {
    if (!user?.id) return;
    
    try {
      setIsLoading(true);
      const messages = await messagesApi.getMessages(user.id);
      const reports = messages.filter(m => m.type === 'report');
      setReportMessages(reports);
    } catch (error) {
      console.error("加载举报消息失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载举报消息",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const markCurrentTabAsRead = async () => {
    if (!user?.id) return;
    
    try {
      // 静默标记已读，不显示toast
      if (activeTab === "report") {
        // 标记所有举报消息为已读
        const unreadReports = reportMessages.filter(m => !m.is_read);
        await Promise.all(unreadReports.map(m => messagesApi.markAsRead(m.id)));
      } else if (activeTab !== "private_message") {
        await notificationApi.markAllNotificationsAsRead(user.id, activeTab);
        // 刷新统计数据以更新红点
        await loadStats();
        // 触发Header刷新未读数
        window.dispatchEvent(new Event('notificationRead'));
      }
    } catch (error) {
      console.error("自动标记已读失败:", error);
    }
  };

  const loadNotifications = async () => {
    if (!user?.id || activeTab === "report") return;

    try {
      setIsLoading(true);
      reset(); // 重置分页
      const data = await notificationApi.getNotifications(user.id, activeTab);
      setAllNotifications(data);
      setNotifications(data);
    } catch (error) {
      console.error("加载通知失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载通知",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadConversations = async () => {
    if (!user?.id) return;

    try {
      setIsLoadingConversations(true);
      const data = await privateMessageApi.getConversations(user.id);
      setConversations(data);
    } catch (error) {
      console.error("加载会话列表失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载会话列表",
        variant: "destructive"
      });
    } finally {
      setIsLoadingConversations(false);
    }
  };

  const loadStats = async () => {
    try {
      const data = await notificationApi.getNotificationStats();
      setStats(data);
    } catch (error) {
      console.error("加载统计失败:", error);
    }
  };

  const handleNotificationClick = async (notification: NotificationWithProfile) => {
    try {
      // 标记为已读
      if (!notification.is_read) {
        await notificationApi.markNotificationAsRead(notification.id);
        await loadNotifications();
        await loadStats();
      }

      // 跳转到相关页面
      if (notification.action_url) {
        navigate(notification.action_url);
      } else if (notification.related_post_id) {
        navigate(`/forum/${notification.related_post_id}`);
      } else if (notification.type === "private_message") {
        navigate("/messages/inbox");
      } else if (notification.type === "follow" || notification.type === "friend_request") {
        if (notification.related_user_id) {
          navigate(`/user/${notification.related_user_id}`);
        }
      }
    } catch (error) {
      console.error("处理通知失败:", error);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!user?.id || activeTab === "report") return;

    try {
      await notificationApi.markAllNotificationsAsRead(user.id, activeTab);
      await loadNotifications();
      await loadStats();
      toast({
        title: "操作成功",
        description: "已标记所有通知为已读"
      });
    } catch (error) {
      console.error("标记已读失败:", error);
      toast({
        title: "操作失败",
        variant: "destructive"
      });
    }
  };

  const handleDeleteNotification = async (notificationId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    try {
      await notificationApi.deleteNotification(notificationId);
      await loadNotifications();
      await loadStats();
      toast({
        title: "删除成功"
      });
    } catch (error) {
      console.error("删除通知失败:", error);
      toast({
        title: "删除失败",
        variant: "destructive"
      });
    }
  };

  const handleConversationClick = (conversation: ConversationWithProfile) => {
    // 跳转到与对方用户的对话页面
    navigate(`/messages/${conversation.other_user.id}`);
  };

  const handleAvatarClick = (userId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/user/${userId}`);
  };

  const handleTogglePin = async (conversationId: string, isPinned: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    
    try {
      await privateMessageApi.toggleConversationPin(conversationId);
      await loadConversations();
      toast({
        title: isPinned ? "取消置顶成功" : "置顶成功"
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

  const getNotificationIcon = (type: NotificationType) => {
    const config = NOTIFICATION_TYPES.find(t => t.key === type);
    return config?.icon || <Bell className="h-4 w-4" />;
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

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Bell className="h-8 w-8" />
          消息中心
        </h1>
        <p className="text-muted-foreground mt-2">
          {stats && stats.total > 0 ? `共 ${stats.total} 条未读消息` : "暂无未读消息"}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* 左侧分类导航 */}
        <div className="lg:col-span-1">
          <Card>
            <CardContent className="p-4">
              <div className="space-y-1">
                {NOTIFICATION_TYPES.map((type) => (
                  <Button
                    key={type.key}
                    variant={activeTab === type.key ? "secondary" : "ghost"}
                    className="w-full justify-start"
                    onClick={() => setActiveTab(type.key)}
                  >
                    {type.icon}
                    <span className="ml-2">{type.label}</span>
                    {stats && stats[type.key] > 0 && (
                      <Badge variant="destructive" className="ml-auto">
                        {stats[type.key]}
                      </Badge>
                    )}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 右侧内容区域 */}
        <div className="lg:col-span-3">
          <Card>
            <CardContent className="p-4">
              {/* 私信标签页 - 显示会话列表 */}
              {activeTab === "private_message" ? (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold">私信</h2>
                  </div>

                  {isLoadingConversations ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                  ) : conversations.length === 0 ? (
                    <div className="text-center py-12">
                      <Mail className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                      <p className="text-lg text-muted-foreground">暂无私信会话</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {conversations.map((conversation) => {
                        const otherUser = conversation.other_user;
                        const otherUserId = conversation.other_user.id;
                        const hasUnread = conversation.unread_count > 0;

                        return (
                          <div
                            key={conversation.id}
                            className={`p-4 rounded-lg border cursor-pointer transition-all ${
                              hasUnread
                                ? "bg-accent/20 hover:bg-accent/30 border-primary/50"
                                : "bg-background hover:bg-accent/50"
                            }`}
                            onClick={() => handleConversationClick(conversation)}
                          >
                            <div className="flex items-start gap-3">
                              <Avatar 
                                className="h-12 w-12 flex-shrink-0 cursor-pointer hover:ring-2 hover:ring-primary transition-all"
                                onClick={(e) => handleAvatarClick(otherUserId, e)}
                              >
                                <AvatarImage src={otherUser?.avatar_url || undefined} />
                                <AvatarFallback>
                                  {otherUser?.nickname?.[0] || "用"}
                                </AvatarFallback>
                              </Avatar>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <h3 className={`text-base ${hasUnread ? "font-bold" : "font-semibold"}`}>
                                    {otherUser?.nickname || "未知用户"}
                                  </h3>
                                  <span className={`text-xs whitespace-nowrap ${hasUnread ? "text-primary font-medium" : "text-muted-foreground"}`}>
                                    {conversation.last_message_at
                                      ? formatDistanceToNow(new Date(conversation.last_message_at), {
                                          addSuffix: true,
                                          locale: zhCN
                                        })
                                      : ""}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <p className={`text-sm truncate flex-1 ${hasUnread ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                                    {conversation.last_message_content || "暂无消息"}
                                  </p>
                                  {hasUnread && (
                                    <Badge variant="destructive" className="flex-shrink-0">
                                      {conversation.unread_count > 99 ? "99+" : conversation.unread_count}
                                    </Badge>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-col gap-1 flex-shrink-0">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8"
                                  onClick={(e) => handleTogglePin(conversation.id, conversation.is_pinned, e)}
                                >
                                  {conversation.is_pinned ? (
                                    <PinOff className="h-4 w-4" />
                                  ) : (
                                    <Pin className="h-4 w-4" />
                                  )}
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8"
                                  onClick={(e) => handleDeleteConversation(conversation.id, e)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : activeTab === "report" ? (
                /* 举报消息标签页 */
                <>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold">举报消息</h2>
                    {reportMessages.some(m => !m.is_read) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const unreadReports = reportMessages.filter(m => !m.is_read);
                          await Promise.all(unreadReports.map(m => messagesApi.markAsRead(m.id)));
                          await loadReportMessages();
                          toast({
                            title: "已全部标记为已读"
                          });
                        }}
                      >
                        <Check className="h-4 w-4 mr-2" />
                        全部已读
                      </Button>
                    )}
                  </div>

                  {isLoading ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                  ) : reportMessages.length === 0 ? (
                    <div className="text-center py-12">
                      <Flag className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                      <p className="text-lg text-muted-foreground">暂无举报消息</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {reportMessages.map((message) => (
                        <div
                          key={message.id}
                          className={`p-4 rounded-lg border transition-all ${
                            !message.is_read
                              ? "bg-accent/20 border-primary/50"
                              : "bg-background"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="flex-shrink-0 mt-1">
                              <Flag className="h-5 w-5 text-destructive" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <h3 className={`text-base ${!message.is_read ? "font-bold" : "font-semibold"}`}>
                                  {message.title}
                                </h3>
                                <span className="text-xs text-muted-foreground whitespace-nowrap">
                                  {formatDistanceToNow(new Date(message.created_at), {
                                    addSuffix: true,
                                    locale: zhCN
                                  })}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                                {message.content}
                              </p>
                              {(message.related_post_id || message.related_comment_id) && (
                                <div className="mt-2 flex gap-2">
                                  {message.related_post_id && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => navigate(`/forum/${message.related_post_id}`)}
                                    >
                                      查看相关帖子
                                    </Button>
                                  )}
                                </div>
                              )}
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 flex-shrink-0"
                              onClick={async () => {
                                await messagesApi.deleteMessage(message.id);
                                await loadReportMessages();
                                toast({
                                  title: "已删除"
                                });
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                /* 其他通知标签页 - 显示通知列表 */
                <>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold">
                      {NOTIFICATION_TYPES.find(t => t.key === activeTab)?.label || "通知"}
                    </h2>
                    {notifications.some(n => !n.is_read) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleMarkAllAsRead}
                      >
                        <Check className="h-4 w-4 mr-2" />
                        全部已读
                      </Button>
                    )}
                  </div>

                  {isLoading ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="text-center py-12">
                      <Bell className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                      <p className="text-lg text-muted-foreground">暂无通知</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {notifications.map((notification) => (
                        <div
                          key={notification.id}
                          className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                            notification.is_read
                              ? "bg-background hover:bg-accent/50"
                              : "bg-accent/30 hover:bg-accent/50"
                          }`}
                          onClick={() => handleNotificationClick(notification)}
                        >
                          <div className="flex items-start gap-3">
                            {notification.related_user && (
                              <Avatar 
                                className="h-10 w-10 flex-shrink-0 cursor-pointer hover:ring-2 hover:ring-primary transition-all"
                                onClick={(e) => handleAvatarClick(notification.related_user_id!, e)}
                              >
                                <AvatarImage src={notification.related_user.avatar_url || undefined} />
                                <AvatarFallback>
                                  {notification.related_user.nickname?.[0] || "U"}
                                </AvatarFallback>
                              </Avatar>
                            )}

                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2 mb-1">
                                <div className="flex items-center gap-2">
                                  {getNotificationIcon(notification.type)}
                                  {notification.title && (
                                    <span className="font-semibold">
                                      {notification.title}
                                    </span>
                                  )}
                                </div>
                                <span className="text-xs text-muted-foreground whitespace-nowrap">
                                  {format(new Date(notification.created_at), "MM-dd HH:mm", { locale: zhCN })}
                                </span>
                              </div>

                              <p className="text-sm text-muted-foreground">
                                {notification.related_user && (
                                  <span className="font-medium text-foreground">
                                    {notification.related_user.nickname || "未命名用户"}
                                  </span>
                                )}{" "}
                                {notification.content}
                              </p>
                            </div>

                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 flex-shrink-0"
                              onClick={(e) => handleDeleteNotification(notification.id, e)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}

                      {/* 无限滚动触发器 */}
                      {hasMore && (
                        <div ref={loadMoreRef} className="py-4 text-center">
                          {isLoadingMore && (
                            <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
                          )}
                        </div>
                      )}

                      {/* 已加载全部提示 */}
                      {!hasMore && notifications.length > 10 && (
                        <div className="py-4 text-center text-sm text-muted-foreground">
                          已加载全部通知
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
