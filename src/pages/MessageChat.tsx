import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "miaoda-auth-react";
import { privateMessageApi, profileApi } from "@/db/socialApi";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, Send, Smile, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import type { PrivateMessageWithProfile, Profile } from "@/types/types";

// 常用表情列表
const EMOJI_LIST = [
  "😀", "😃", "😄", "😁", "😆", "😅", "🤣", "😂",
  "🙂", "🙃", "😉", "😊", "😇", "🥰", "😍", "🤩",
  "😘", "😗", "😚", "😙", "😋", "😛", "😜", "🤪",
  "😝", "🤑", "🤗", "🤭", "🤫", "🤔", "🤐", "🤨",
  "😐", "😑", "😶", "😏", "😒", "🙄", "😬", "🤥",
  "😌", "😔", "😪", "🤤", "😴", "😷", "🤒", "🤕",
  "🤢", "🤮", "🤧", "🥵", "🥶", "😵", "🤯", "🤠",
  "🥳", "😎", "🤓", "🧐", "😕", "😟", "🙁", "☹️",
  "😮", "😯", "😲", "😳", "🥺", "😦", "😧", "😨",
  "😰", "😥", "😢", "😭", "😱", "😖", "😣", "😞",
  "😓", "😩", "😫", "🥱", "😤", "😡", "😠", "🤬",
  "👍", "👎", "👏", "🙌", "👐", "🤝", "🙏", "✌️",
  "🤞", "🤟", "🤘", "🤙", "👌", "🤏", "👈", "👉",
  "💪", "🦾", "🦿", "🦵", "🦶", "👂", "🦻", "👃",
  "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍",
  "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "💘"
];

export default function MessageChat() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [messages, setMessages] = useState<PrivateMessageWithProfile[]>([]);
  const [otherUser, setOtherUser] = useState<Profile | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (conversationId && user?.id) {
      loadMessages();
      // 每5秒刷新一次消息
      const interval = setInterval(loadMessages, 5000);
      return () => clearInterval(interval);
    }
  }, [conversationId, user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const loadMessages = async () => {
    if (!conversationId || !user?.id) return;

    try {
      // conversationId 实际上是对方的 userId
      const otherUserId = conversationId;
      
      // 获取与对方的对话消息
      const data = await privateMessageApi.getConversation(user.id, otherUserId);
      setMessages(data);

      // 获取对方用户信息
      const otherUserProfile = await profileApi.getProfile(otherUserId);
      setOtherUser(otherUserProfile);

      // 标记未读消息为已读
      const unreadMessageIds = data
        .filter(msg => !msg.is_read && msg.receiver_id === user.id)
        .map(msg => msg.id);
      
      if (unreadMessageIds.length > 0) {
        await privateMessageApi.markAsRead(unreadMessageIds);
      }
    } catch (error) {
      console.error("加载消息失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载消息",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !otherUser?.id || !user?.id) return;

    try {
      setIsSending(true);
      await privateMessageApi.sendMessage(otherUser.id, newMessage.trim());
      setNewMessage("");
      await loadMessages();
      
      toast({
        title: "发送成功"
      });
    } catch (error: any) {
      console.error("发送消息失败:", error);
      toast({
        title: "发送失败",
        description: error.message || "无法发送消息",
        variant: "destructive"
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleEmojiSelect = (emoji: string) => {
    setNewMessage(prev => prev + emoji);
    setShowEmojiPicker(false);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center p-8">
          <p className="text-muted-foreground">请先登录</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen md:h-[calc(100vh-4rem)] bg-background">
      {/* 头部 - 固定在顶部 */}
      <div className="flex-shrink-0 border-b bg-card sticky top-0 z-40">
        <div className="flex items-center gap-3 p-4">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => navigate("/messages/inbox")}
            className="flex-shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>

          {otherUser && (
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <Avatar 
                className="h-10 w-10 flex-shrink-0 cursor-pointer hover:ring-2 hover:ring-primary transition-all"
                onClick={() => navigate(`/user/${otherUser.id}`)}
              >
                <AvatarImage src={otherUser.avatar_url || undefined} />
                <AvatarFallback>
                  {otherUser.nickname?.[0] || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <h2 className="font-semibold truncate">
                  {otherUser.nickname || "未命名用户"}
                </h2>
                {otherUser.bio && (
                  <p className="text-xs text-muted-foreground truncate">
                    {otherUser.bio}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 消息列表 - 可滚动区域 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">暂无消息</p>
            <p className="text-sm text-muted-foreground mt-2">
              发送第一条消息开始聊天吧
            </p>
          </div>
        ) : (
          messages.map((message) => {
            const isSender = message.sender_id === user.id;
            
            return (
              <div
                key={message.id}
                className={`flex gap-2 md:gap-3 ${isSender ? "flex-row-reverse" : "flex-row"}`}
              >
                <Avatar className="h-8 w-8 flex-shrink-0">
                  <AvatarImage src={message.sender.avatar_url || undefined} />
                  <AvatarFallback>
                    {message.sender.nickname?.[0] || "U"}
                  </AvatarFallback>
                </Avatar>

                <div className={`flex flex-col gap-1 max-w-[75%] md:max-w-[70%] ${isSender ? "items-end" : "items-start"}`}>
                  <div
                    className={`rounded-2xl px-3 py-2 md:px-4 ${
                      isSender
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted"
                    }`}
                  >
                    {message.emoji && (
                      <div className="text-4xl mb-2">{message.emoji}</div>
                    )}
                    {message.image_url && (
                      <img
                        src={message.image_url}
                        alt="消息图片"
                        className="rounded-lg max-w-full mb-2"
                      />
                    )}
                    <p className="whitespace-pre-wrap break-words text-sm md:text-base">
                      {message.content}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground px-2">
                    {format(new Date(message.created_at), "HH:mm", { locale: zhCN })}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 输入区域 - 固定在底部 */}
      <div className="flex-shrink-0 border-t bg-card p-3 md:p-4">
        <div className="flex gap-2 mb-2">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className="flex-shrink-0"
          >
            <Smile className="h-5 w-5" />
          </Button>
        </div>

        {showEmojiPicker && (
          <div className="mb-2 p-2 border rounded-lg bg-background max-h-48 overflow-y-auto">
            <div className="grid grid-cols-8 gap-2">
              {EMOJI_LIST.map((emoji, index) => (
                <button
                  key={index}
                  className="text-2xl hover:bg-accent rounded p-1 transition-colors"
                  onClick={() => handleEmojiSelect(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <Textarea
            ref={textareaRef}
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入消息... (Shift+Enter 换行)"
            className="min-h-[60px] max-h-[120px] resize-none flex-1"
          />
          <Button
            onClick={handleSendMessage}
            disabled={!newMessage.trim() || isSending}
            className="self-end flex-shrink-0"
            size="icon"
          >
            {isSending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground mt-2">
          {otherUser && (
            <>
              提示：非好友/未关注用户未回复前只能发送一次私信
            </>
          )}
        </p>
      </div>
    </div>
  );
}
