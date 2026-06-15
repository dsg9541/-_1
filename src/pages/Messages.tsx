import { useState, useEffect } from "react";
import { useAuth } from "miaoda-auth-react";
import { useNavigate } from "react-router-dom";
import { messagesApi } from "@/db/api";
import { privateMessageApi, notificationApi } from "@/db/socialApi";
import { Message, PrivateMessageWithProfile, NotificationWithProfile } from "@/types/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { Mail, CheckCheck, MessageCircle, AtSign, Heart, UserPlus, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";

// 通知图标组件
const NotificationIcon = ({ type }: { type: string }) => {
  switch (type) {
    case 'mention':
      return <AtSign className="w-5 h-5 text-blue-500" />;
    case 'like':
      return <Heart className="w-5 h-5 text-red-500" />;
    case 'follow':
      return <UserPlus className="w-5 h-5 text-green-500" />;
    case 'friend_request':
      return <UserPlus className="w-5 h-5 text-purple-500" />;
    default:
      return <Mail className="w-5 h-5" />;
  }
};

// 私信卡片组件
const PrivateMessageCard = ({ 
  message, 
  currentUserId, 
  onClick, 
  onAvatarClick 
}: { 
  message: PrivateMessageWithProfile; 
  currentUserId: string;
  onClick: () => void;
  onAvatarClick: (userId: string) => void;
}) => {
  const otherUser = message.sender_id === currentUserId ? message.receiver : message.sender;
  const otherUserId = message.sender_id === currentUserId ? message.receiver_id : message.sender_id;
  const isUnread = !message.is_read && message.receiver_id === currentUserId;
  
  return (
    <Card
      className={`cursor-pointer hover:shadow-md transition-shadow ${isUnread ? 'border-primary' : ''}`}
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <Avatar 
            className="w-12 h-12 cursor-pointer hover:ring-2 hover:ring-primary transition-all"
            onClick={(e) => {
              e.stopPropagation();
              onAvatarClick(otherUserId);
            }}
          >
            <AvatarImage src={otherUser?.avatar_url || undefined} />
            <AvatarFallback>{otherUser?.nickname?.[0] || '用'}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold">{otherUser?.nickname || '未知用户'}</h3>
              {isUnread && <Badge variant="destructive" className="text-xs">未读</Badge>}
            </div>
            <p className="text-sm text-muted-foreground truncate">{message.content}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {formatDistanceToNow(new Date(message.created_at), {
                addSuffix: true,
                locale: zhCN
              })}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// 通知卡片组件
const NotificationCard = ({
  notification,
  onClick,
  onAvatarClick
}: {
  notification: NotificationWithProfile;
  onClick: () => void;
  onAvatarClick: (userId: string) => void;
}) => {
  return (
    <Card
      className={`cursor-pointer hover:shadow-md transition-shadow ${!notification.is_read ? 'border-primary' : ''}`}
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <Avatar 
            className="w-12 h-12 cursor-pointer hover:ring-2 hover:ring-primary transition-all"
            onClick={(e) => {
              e.stopPropagation();
              if (notification.related_user_id) {
                onAvatarClick(notification.related_user_id);
              }
            }}
          >
            <AvatarImage src={notification.related_user?.avatar_url || undefined} />
            <AvatarFallback>{notification.related_user?.nickname?.[0] || '用'}</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold">{notification.related_user?.nickname || '未知用户'}</h3>
              {!notification.is_read && <Badge variant="destructive" className="text-xs">未读</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">{notification.content}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {formatDistanceToNow(new Date(notification.created_at), {
                addSuffix: true,
                locale: zhCN
              })}
            </p>
          </div>
          <NotificationIcon type={notification.type} />
        </div>
      </CardContent>
    </Card>
  );
};

// 空状态组件
const EmptyState = ({ icon: Icon, message }: { icon: any; message: string }) => (
  <Card>
    <CardContent className="py-12 text-center">
      <Icon className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
      <p className="text-muted-foreground">{message}</p>
    </CardContent>
  </Card>
);

export default function Messages() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [privateMessages, setPrivateMessages] = useState<PrivateMessageWithProfile[]>([]);
  const [notifications, setNotifications] = useState<NotificationWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("private");

  useEffect(() => {
    if (user) {
      loadAllMessages();
    }
  }, [user]);

  const loadAllMessages = async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const [systemMessages, privateMessagesData, notificationsData] = await Promise.all([
        messagesApi.getMessages(user.id),
        privateMessageApi.getConversations(user.id),
        notificationApi.getNotifications(user.id)
      ]);
      
      setMessages(systemMessages);
      setPrivateMessages(privateMessagesData);
      setNotifications(notificationsData);
    } catch (error) {
      console.error("加载消息失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载消息列表",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!user) return;
    
    try {
      if (activeTab === "system") {
        await messagesApi.markAllAsRead(user.id);
      } else if (activeTab !== "private") {
        await notificationApi.markAllAsRead(user.id);
      }
      
      toast({
        title: "操作成功",
        description: "已将所有消息标记为已读"
      });
      
      await loadAllMessages();
    } catch (error) {
      console.error("标记已读失败:", error);
      toast({
        title: "操作失败",
        variant: "destructive"
      });
    }
  };

  const handlePrivateMessageClick = (message: PrivateMessageWithProfile) => {
    const otherUserId = message.sender_id === user?.id ? message.receiver_id : message.sender_id;
    // 跳转到具体的对话页面
    navigate(`/messages/${otherUserId}`);
  };

  const handleNotificationClick = async (notification: NotificationWithProfile) => {
    try {
      // 标记为已读
      await notificationApi.markAsRead([notification.id]);
      
      // 根据通知类型跳转
      if (notification.related_post_id) {
        navigate(`/forum/${notification.related_post_id}`);
      } else if (notification.related_user_id) {
        navigate(`/user/${notification.related_user_id}`);
      } else {
        console.warn("通知缺少跳转目标:", notification);
        toast({
          title: "无法跳转",
          description: "该通知缺少相关信息",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error("处理通知失败:", error);
      toast({
        title: "操作失败",
        variant: "destructive"
      });
    }
  };

  const handleAvatarClick = (userId: string) => {
    navigate(`/user/${userId}`);
  };

  // 计算未读数量
  const unreadPrivateCount = privateMessages.filter(msg => 
    !msg.is_read && msg.receiver_id === user?.id
  ).length;
  
  const unreadNotificationCount = notifications.filter(n => !n.is_read).length;
  const unreadSystemCount = messages.filter(m => !m.is_read).length;

  // 按类型过滤通知
  const mentionNotifications = notifications.filter(n => n.type === 'mention');
  const likeNotifications = notifications.filter(n => n.type === 'like');
  const followNotifications = notifications.filter(n => n.type === 'follow');

  const unreadMentionCount = mentionNotifications.filter(n => !n.is_read).length;
  const unreadLikeCount = likeNotifications.filter(n => !n.is_read).length;
  const unreadFollowCount = followNotifications.filter(n => !n.is_read).length;

  if (!user) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">请先登录</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 pb-24">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Mail className="w-8 h-8" />
            消息中心
          </h1>
          <p className="text-muted-foreground mt-2">
            {(unreadPrivateCount + unreadNotificationCount + unreadSystemCount) > 0 
              ? `您有 ${unreadPrivateCount + unreadNotificationCount + unreadSystemCount} 条未读消息` 
              : '暂无未读消息'}
          </p>
        </div>
        {activeTab !== "private" && (
          <Button onClick={handleMarkAllAsRead} variant="outline">
            <CheckCheck className="mr-2 h-4 w-4" />
            全部标记为已读
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="private" className="relative">
            <MessageCircle className="w-4 h-4 mr-2" />
            私信
            {unreadPrivateCount > 0 && (
              <Badge variant="destructive" className="ml-2 px-1.5 py-0 text-xs">
                {unreadPrivateCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="mention" className="relative">
            <AtSign className="w-4 h-4 mr-2" />
            @我
            {unreadMentionCount > 0 && (
              <Badge variant="destructive" className="ml-2 px-1.5 py-0 text-xs">
                {unreadMentionCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="like" className="relative">
            <Heart className="w-4 h-4 mr-2" />
            点赞
            {unreadLikeCount > 0 && (
              <Badge variant="destructive" className="ml-2 px-1.5 py-0 text-xs">
                {unreadLikeCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="follow" className="relative">
            <UserPlus className="w-4 h-4 mr-2" />
            涨粉
            {unreadFollowCount > 0 && (
              <Badge variant="destructive" className="ml-2 px-1.5 py-0 text-xs">
                {unreadFollowCount}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* 私信列表 */}
        <TabsContent value="private" className="space-y-4">
          {privateMessages.length === 0 ? (
            <EmptyState icon={MessageCircle} message="暂无私信" />
          ) : (
            <div className="grid gap-4">
              {privateMessages.map((message) => (
                <PrivateMessageCard
                  key={message.id}
                  message={message}
                  currentUserId={user.id}
                  onClick={() => handlePrivateMessageClick(message)}
                  onAvatarClick={handleAvatarClick}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* @我 */}
        <TabsContent value="mention" className="space-y-4">
          {mentionNotifications.length === 0 ? (
            <EmptyState icon={AtSign} message="暂无@消息" />
          ) : (
            <div className="grid gap-4">
              {mentionNotifications.map((notification) => (
                <NotificationCard
                  key={notification.id}
                  notification={notification}
                  onClick={() => handleNotificationClick(notification)}
                  onAvatarClick={handleAvatarClick}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* 点赞 */}
        <TabsContent value="like" className="space-y-4">
          {likeNotifications.length === 0 ? (
            <EmptyState icon={Heart} message="暂无点赞消息" />
          ) : (
            <div className="grid gap-4">
              {likeNotifications.map((notification) => (
                <NotificationCard
                  key={notification.id}
                  notification={notification}
                  onClick={() => handleNotificationClick(notification)}
                  onAvatarClick={handleAvatarClick}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* 涨粉 */}
        <TabsContent value="follow" className="space-y-4">
          {followNotifications.length === 0 ? (
            <EmptyState icon={UserPlus} message="暂无涨粉消息" />
          ) : (
            <div className="grid gap-4">
              {followNotifications.map((notification) => (
                <NotificationCard
                  key={notification.id}
                  notification={notification}
                  onClick={() => handleNotificationClick(notification)}
                  onAvatarClick={handleAvatarClick}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
