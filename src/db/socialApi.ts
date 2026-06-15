import { supabase } from './supabase';
import { cache } from '@/utils/cache';
import type { 
  Follow, 
  Friendship, 
  FriendshipWithProfile,
  PrivateMessage, 
  PrivateMessageWithProfile,
  Notification,
  NotificationWithProfile,
  SocialStats,
  Profile
} from '@/types/types';

// 关注相关API
export const followApi = {
  // 关注用户
  async followUser(followingId: string): Promise<void> {
    const { error } = await supabase.rpc('follow_user', {
      p_following_id: followingId
    });
    if (error) throw error;
    
    // 清除相关缓存
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      cache.delete(`following_${user.id}`);
      cache.delete(`followers_${followingId}`);
      cache.delete(`social_stats_${user.id}_${followingId}`);
    }
  },

  // 取消关注
  async unfollowUser(followingId: string): Promise<void> {
    const { error } = await supabase.rpc('unfollow_user', {
      p_following_id: followingId
    });
    if (error) throw error;
    
    // 清除相关缓存
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      cache.delete(`following_${user.id}`);
      cache.delete(`followers_${followingId}`);
      cache.delete(`social_stats_${user.id}_${followingId}`);
    }
  },

  // 检查是否关注
  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('follows')
      .select('id')
      .eq('follower_id', followerId)
      .eq('following_id', followingId)
      .maybeSingle();
    
    if (error) throw error;
    return !!data;
  },

  // 获取关注列表（带缓存）
  async getFollowing(userId: string): Promise<Profile[]> {
    return cache.getOrSet(
      `following_${userId}`,
      async () => {
        const { data, error } = await supabase
          .from('follows')
          .select('following_id, profiles!follows_following_id_fkey(*)')
          .eq('follower_id', userId)
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        if (!Array.isArray(data)) return [];
        return data.map((item: any) => item.profiles as Profile).filter(Boolean);
      },
      2 * 60 * 1000 // 2分钟缓存
    );
  },

  // 获取粉丝列表（带缓存）
  async getFollowers(userId: string): Promise<Profile[]> {
    return cache.getOrSet(
      `followers_${userId}`,
      async () => {
        const { data, error } = await supabase
          .from('follows')
          .select('follower_id, profiles!follows_follower_id_fkey(*)')
          .eq('following_id', userId)
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        if (!Array.isArray(data)) return [];
        return data.map((item: any) => item.profiles as Profile).filter(Boolean);
      },
      2 * 60 * 1000 // 2分钟缓存
    );
  }
};

// 好友相关API
export const friendshipApi = {
  // 发送好友请求
  async sendFriendRequest(friendId: string): Promise<void> {
    const { error } = await supabase.rpc('send_friend_request', {
      p_friend_id: friendId
    });
    if (error) throw error;
  },

  // 接受好友请求
  async acceptFriendRequest(friendId: string): Promise<void> {
    const { error } = await supabase.rpc('accept_friend_request', {
      p_friend_id: friendId
    });
    if (error) throw error;
  },

  // 拒绝好友请求
  async rejectFriendRequest(friendId: string): Promise<void> {
    const { error } = await supabase.rpc('reject_friend_request', {
      p_friend_id: friendId
    });
    if (error) throw error;
  },

  // 删除好友
  async removeFriend(friendId: string): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('未登录');

    const { error } = await supabase
      .from('friendships')
      .delete()
      .or(`and(user_id.eq.${user.id},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${user.id})`);
    
    if (error) throw error;
  },

  // 获取好友列表
  async getFriends(userId: string): Promise<Profile[]> {
    const { data, error } = await supabase
      .from('friendships')
      .select('friend_id, profiles!friendships_friend_id_fkey(*)')
      .eq('user_id', userId)
      .eq('status', 'accepted')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    if (!Array.isArray(data)) return [];
    return data.map((item: any) => item.profiles as Profile).filter(Boolean);
  },

  // 获取好友请求列表
  async getFriendRequests(userId: string): Promise<FriendshipWithProfile[]> {
    const { data, error } = await supabase
      .from('friendships')
      .select(`
        *,
        requester:profiles!friendships_requester_id_fkey(*),
        friend:profiles!friendships_friend_id_fkey(*)
      `)
      .eq('user_id', userId)
      .eq('status', 'pending')
      .neq('requester_id', userId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  // 检查好友状态
  async getFriendshipStatus(userId: string, friendId: string): Promise<Friendship | null> {
    const { data, error } = await supabase
      .from('friendships')
      .select('*')
      .eq('user_id', userId)
      .eq('friend_id', friendId)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  }
};

// 私信相关API
export const privateMessageApi = {
  // 发送私信
  async sendMessage(receiverId: string, content: string, imageUrl?: string, emoji?: string): Promise<string> {
    const { data, error } = await supabase.rpc('send_private_message', {
      p_receiver_id: receiverId,
      p_content: content,
      p_image_url: imageUrl || null,
      p_emoji: emoji || null
    });
    
    if (error) throw error;
    return data;
  },

  // 获取与某人的私信对话
  async getConversation(userId: string, otherUserId: string): Promise<PrivateMessageWithProfile[]> {
    const { data, error } = await supabase
      .from('private_messages')
      .select(`
        *,
        sender:sender_id(id, nickname, avatar_url, bio, role),
        receiver:receiver_id(id, nickname, avatar_url, bio, role)
      `)
      .or(`and(sender_id.eq.${userId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${userId})`)
      .order('created_at', { ascending: true });
    
    if (error) {
      console.error('获取对话消息错误:', error);
      throw error;
    }
    return Array.isArray(data) ? data : [];
  },

  // 获取私信列表（最近联系人）
  async getConversations(userId: string): Promise<PrivateMessageWithProfile[]> {
    const { data, error } = await supabase
      .from('private_messages')
      .select(`
        *,
        sender:sender_id(id, nickname, avatar_url, bio, role),
        receiver:receiver_id(id, nickname, avatar_url, bio, role)
      `)
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('获取私信列表错误:', error);
      throw error;
    }
    
    // 按对话分组，只保留每个对话的最新消息
    const conversations = new Map<string, PrivateMessageWithProfile>();
    if (Array.isArray(data)) {
      data.forEach(msg => {
        const otherUserId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id;
        if (!conversations.has(otherUserId)) {
          conversations.set(otherUserId, msg);
        }
      });
    }
    
    return Array.from(conversations.values());
  },

  // 标记私信为已读
  async markAsRead(messageIds: string[]): Promise<void> {
    const { error } = await supabase
      .from('private_messages')
      .update({ is_read: true })
      .in('id', messageIds);
    
    if (error) throw error;
  },

  // 获取未读私信数
  async getUnreadCount(userId: string): Promise<number> {
    const { count, error } = await supabase
      .from('private_messages')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', userId)
      .eq('is_read', false);
    
    if (error) throw error;
    return count || 0;
  },

  // 检查是否可以发送私信
  async canSendMessage(receiverId: string): Promise<boolean> {
    const { data, error } = await supabase.rpc('can_send_private_message', {
      p_receiver_id: receiverId
    });
    
    if (error) throw error;
    return data;
  }
};

// 通知相关API
export const notificationApi = {
  // 获取通知列表
  async getNotifications(userId: string, type?: string): Promise<NotificationWithProfile[]> {
    let query = supabase
      .from('notifications')
      .select(`
        *,
        related_user:profiles!notifications_related_user_id_fkey(*)
      `)
      .eq('user_id', userId);
    
    if (type) {
      query = query.eq('type', type);
    }
    
    const { data, error } = await query.order('created_at', { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  // 标记通知为已读
  async markAsRead(notificationIds: string[]): Promise<void> {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .in('id', notificationIds);
    
    if (error) throw error;
  },

  // 标记所有通知为已读
  async markAllAsRead(userId: string): Promise<void> {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false);
    
    if (error) throw error;
  },

  // 删除通知
  async deleteNotification(notificationId: string): Promise<void> {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId);
    
    if (error) throw error;
  },

  // 获取未读通知数
  async getUnreadCount(userId: string, type?: string): Promise<number> {
    let query = supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false);
    
    if (type) {
      query = query.eq('type', type);
    }
    
    const { count, error } = await query;
    
    if (error) throw error;
    return count || 0;
  }
};

// 社交统计API
export const socialStatsApi = {
  // 获取用户社交统计（带缓存）
  async getSocialStats(currentUserId: string, targetUserId: string): Promise<SocialStats> {
    return cache.getOrSet(
      `social_stats_${currentUserId}_${targetUserId}`,
      async () => {
        // 检查是否关注对方
        const isFollowing = await followApi.isFollowing(currentUserId, targetUserId);
        
        // 检查对方是否关注我
        const isFollowedBy = await followApi.isFollowing(targetUserId, currentUserId);
        
        // 检查好友状态
        const friendship = await friendshipApi.getFriendshipStatus(currentUserId, targetUserId);
        
        // 检查是否可以发送私信
        const canSendMessage = await privateMessageApi.canSendMessage(targetUserId);
        
        return {
          is_following: isFollowing,
          is_followed_by: isFollowedBy,
          is_friend: friendship?.status === 'accepted',
          friendship_status: friendship?.status || null,
          can_send_message: canSendMessage
        };
      },
      1 * 60 * 1000 // 1分钟缓存
    );
  }
};

// 个人主页API
export const profileApi = {
  // 更新个人资料
  async updateProfile(userId: string, updates: Partial<Profile>): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId);
    
    if (error) throw error;
    
    // 清除相关缓存
    cache.delete(`profile_${userId}`);
    cache.delete(`user_stats_${userId}`);
  },

  // 获取用户资料（带缓存）
  async getProfile(userId: string): Promise<Profile | null> {
    return cache.getOrSet(
      `profile_${userId}`,
      async () => {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        
        if (error) throw error;
        return data;
      },
      3 * 60 * 1000 // 3分钟缓存
    );
  },

  // 获取用户统计数据（带缓存）
  async getUserStats(userId: string): Promise<{ total_likes: number; follower_count: number; following_count: number; post_count: number }> {
    return cache.getOrSet(
      `user_stats_${userId}`,
      async () => {
        const { data, error } = await supabase.rpc('get_user_stats', {
          user_uuid: userId
        });
        
        if (error) throw error;
        
        return data?.[0] || { total_likes: 0, follower_count: 0, following_count: 0, post_count: 0 };
      },
      2 * 60 * 1000 // 2分钟缓存
    );
  },

  // 上传封面图片
  async uploadCoverImage(userId: string, file: File): Promise<string> {
    const fileExt = file.name.split('.').pop();
    const fileName = `${userId}/cover.${fileExt}`;
    
    // 删除旧封面
    await supabase.storage
      .from('app-6x826ywhcwe9_avatars')
      .remove([fileName]);
    
    // 上传新封面
    const { error: uploadError } = await supabase.storage
      .from('app-6x826ywhcwe9_avatars')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: true
      });
    
    if (uploadError) throw uploadError;
    
    // 获取公开URL
    const { data } = supabase.storage
      .from('app-6x826ywhcwe9_avatars')
      .getPublicUrl(fileName);
    
    return data.publicUrl;
  }
};
