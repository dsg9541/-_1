import { supabase } from "./supabase";
import { cache } from "@/utils/cache";
import type {
  Profile,
  ForumPost,
  ForumComment,
  Question,
  Favorite,
  FavoriteFolder,
  WrongQuestion,
  WrongQuestionFolder,
  ApiConfig,
  ApiRecordConfig,
  ForumPostWithProfile,
  ForumCommentWithProfile,
  UserRole,
  GlobalQuestion,
  Message,
  MessageType,
  ReactionType,
  Conversation,
  ConversationWithProfile,
  PrivateMessage,
  PrivateMessageWithProfile,
  Notification,
  NotificationWithProfile,
  NotificationType,
  NotificationStats,
  PrivacySettings,
  NotificationSettings,
  Blacklist,
  BlacklistWithProfile
} from "@/types/types";

export const profileApi = {
  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async updateProfile(userId: string, updates: Partial<Profile>): Promise<Profile | null> {
    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", userId)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async getAllProfiles(): Promise<Profile[]> {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async updateUserRole(userId: string, role: UserRole): Promise<Profile | null> {
    const { data, error } = await supabase
      .from("profiles")
      .update({ role })
      .eq("id", userId)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async uploadAvatar(userId: string, file: File): Promise<string> {
    const fileExt = file.name.split('.').pop();
    const fileName = `${userId}/avatar.${fileExt}`;
    
    // 删除旧头像
    await supabase.storage
      .from('app-6x826ywhcwe9_avatars')
      .remove([fileName]);
    
    // 上传新头像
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
  },

  async updateAvatar(userId: string, avatarUrl: string): Promise<Profile | null> {
    return this.updateProfile(userId, { avatar_url: avatarUrl });
  },

  async getUserStats(userId: string): Promise<{ total_likes: number; follower_count: number; following_count: number; post_count: number }> {
    const { data, error } = await supabase.rpc('get_user_stats', {
      user_uuid: userId
    });
    
    if (error) throw error;
    
    return data?.[0] || { total_likes: 0, follower_count: 0, following_count: 0, post_count: 0 };
  },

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
  },

  // 搜索用户（根据ID或昵称）
  async searchUsers(searchTerm: string): Promise<Profile[]> {
    const trimmedTerm = searchTerm.trim().toLowerCase();
    
    if (!trimmedTerm) {
      return [];
    }
    
    // 只搜索昵称（因为ID是UUID，不适合用户搜索）
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .ilike('nickname', `%${trimmedTerm}%`)
      .order('created_at', { ascending: false })
      .limit(20);
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  }
};

// 关注相关API
export const followApi = {
  // 关注用户
  async followUser(followingId: string): Promise<void> {
    const { error } = await supabase.rpc('follow_user', {
      p_following_id: followingId
    });
    
    if (error) throw error;
  },

  // 取消关注
  async unfollowUser(followingId: string): Promise<void> {
    const { error } = await supabase.rpc('unfollow_user', {
      p_following_id: followingId
    });
    
    if (error) throw error;
  },

  // 检查是否关注某用户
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

  // 检查是否互相关注
  async isMutualFollow(userId1: string, userId2: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('follows')
      .select('id')
      .or(`and(follower_id.eq.${userId1},following_id.eq.${userId2}),and(follower_id.eq.${userId2},following_id.eq.${userId1})`);
    
    if (error) throw error;
    return Array.isArray(data) && data.length === 2;
  },

  // 获取关注状态（用于显示按钮文字）
  async getFollowStatus(currentUserId: string, targetUserId: string): Promise<'none' | 'following' | 'mutual'> {
    if (currentUserId === targetUserId) {
      return 'none';
    }

    const { data, error } = await supabase
      .from('follows')
      .select('follower_id, following_id')
      .or(`and(follower_id.eq.${currentUserId},following_id.eq.${targetUserId}),and(follower_id.eq.${targetUserId},following_id.eq.${currentUserId})`);
    
    if (error) throw error;
    
    if (!data || data.length === 0) {
      return 'none';
    }
    
    const isFollowing = data.some(f => f.follower_id === currentUserId && f.following_id === targetUserId);
    const isFollowedBy = data.some(f => f.follower_id === targetUserId && f.following_id === currentUserId);
    
    if (isFollowing && isFollowedBy) {
      return 'mutual';
    } else if (isFollowing) {
      return 'following';
    }
    
    return 'none';
  },

  // 获取用户的关注列表
  async getFollowing(userId: string): Promise<Profile[]> {
    const { data, error } = await supabase
      .from('follows')
      .select('following_id, profiles!follows_following_id_fkey(*)')
      .eq('follower_id', userId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    if (!Array.isArray(data)) return [];
    
    return data
      .map((f: any) => f.profiles)
      .filter((p: any): p is Profile => p !== null && p !== undefined);
  },

  // 获取用户的粉丝列表
  async getFollowers(userId: string): Promise<Profile[]> {
    const { data, error } = await supabase
      .from('follows')
      .select('follower_id, profiles!follows_follower_id_fkey(*)')
      .eq('following_id', userId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    if (!Array.isArray(data)) return [];
    
    return data
      .map((f: any) => f.profiles)
      .filter((p: any): p is Profile => p !== null && p !== undefined);
  }
};

export const forumApi = {
  async getPosts(limit = 20, offset = 0): Promise<ForumPostWithProfile[]> {
    // 只缓存第一页
    if (offset === 0) {
      return cache.getOrSet(
        `forum_posts_${limit}_${offset}`,
        async () => {
          const { data, error } = await supabase
            .from("forum_posts")
            .select(`
              *,
              profile:profiles(*)
            `)
            .eq("is_deleted", false)
            .order("created_at", { ascending: false })
            .range(offset, offset + limit - 1);
          
          if (error) throw error;
          return Array.isArray(data) ? data : [];
        },
        1 * 60 * 1000 // 1分钟缓存
      );
    }
    
    // 其他页不缓存
    const { data, error } = await supabase
      .from("forum_posts")
      .select(`
        *,
        profile:profiles(*)
      `)
      .eq("is_deleted", false)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async getPost(postId: string, userId?: string): Promise<ForumPostWithProfile | null> {
    const { data, error } = await supabase
      .from("forum_posts")
      .select(`
        *,
        profile:profiles(*)
      `)
      .eq("id", postId)
      .maybeSingle();
    
    if (error) throw error;
    
    // 记录观看量（每天每用户只增加一次）
    if (data && userId) {
      await supabase.rpc('record_post_view', {
        p_post_id: postId,
        p_user_id: userId
      });
    }
    
    return data;
  },

  async createPost(post: { 
    user_id: string; 
    title: string; 
    content: string | null;
    answer?: string | null;
    solution?: string | null;
    images?: string[] | null;
    referenced_question_id?: string | null;
    tags?: string[] | null;
  }): Promise<ForumPost | null> {
    const { data, error } = await supabase
      .from("forum_posts")
      .insert(post)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    
    // 清除论坛帖子列表缓存
    cache.delete(`forum_posts_20_0`);
    cache.delete(`user_posts_${post.user_id}`);
    
    return data;
  },

  async updatePost(postId: string, updates: { 
    title?: string; 
    content?: string;
    images?: string[] | null;
    tags?: string[] | null;
  }): Promise<ForumPost | null> {
    const { data, error } = await supabase
      .from("forum_posts")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", postId)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async searchPosts(searchTerm: string, limit = 20): Promise<ForumPostWithProfile[]> {
    const { data, error } = await supabase
      .from("forum_posts")
      .select(`
        *,
        profile:profiles(*)
      `)
      .or(`title.ilike.%${searchTerm}%,content.ilike.%${searchTerm}%`)
      .order("created_at", { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async deletePost(postId: string): Promise<void> {
    const { error } = await supabase
      .from("forum_posts")
      .delete()
      .eq("id", postId);
    
    if (error) throw error;
  },

  async getComments(postId: string): Promise<ForumCommentWithProfile[]> {
    const { data, error } = await supabase
      .from("forum_comments")
      .select(`
        *,
        profile:profiles(*)
      `)
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async createComment(comment: { 
    post_id: string; 
    user_id: string; 
    content: string;
    parent_comment_id?: string | null;
    images?: string[] | null;
  }): Promise<ForumComment | null> {
    const { data, error } = await supabase
      .from("forum_comments")
      .insert({
        post_id: comment.post_id,
        user_id: comment.user_id,
        content: comment.content,
        parent_comment_id: comment.parent_comment_id || null,
        images: comment.images || null
      })
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async getReplies(parentCommentId: string): Promise<ForumCommentWithProfile[]> {
    const { data, error } = await supabase
      .from("forum_comments")
      .select(`
        *,
        profiles:user_id (
          id,
          nickname,
          avatar_url
        )
      `)
      .eq("parent_comment_id", parentCommentId)
      .order("created_at", { ascending: true });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async deleteComment(commentId: string): Promise<void> {
    const { error } = await supabase
      .from("forum_comments")
      .delete()
      .eq("id", commentId);
    
    if (error) throw error;
  },

  async getUserPosts(userId: string, limit = 20): Promise<ForumPostWithProfile[]> {
    return cache.getOrSet(
      `user_posts_${userId}`,
      async () => {
        const { data, error } = await supabase
          .from("forum_posts")
          .select(`
            *,
            profile:profiles(*)
          `)
          .eq("user_id", userId)
          .eq("is_deleted", false)
          .order("created_at", { ascending: false })
          .limit(limit);
        
        if (error) throw error;
        return Array.isArray(data) ? data : [];
      },
      2 * 60 * 1000 // 2分钟缓存
    );
  },

  async getPostsWithStats(params: {
    limit?: number;
    offset?: number;
    sortBy?: 'latest' | 'popular' | 'recent_reply';
    tag?: string;
  } = {}): Promise<ForumPostWithProfile[]> {
    const { limit = 20, offset = 0, sortBy = 'latest', tag } = params;
    
    let query = supabase
      .from("forum_posts")
      .select(`
        *,
        profile:profiles(*)
      `);
    
    if (tag) {
      query = query.contains('tags', [tag]);
    }
    
    if (sortBy === 'latest') {
      query = query.order("created_at", { ascending: false });
    } else if (sortBy === 'popular') {
      query = query.order("view_count", { ascending: false });
    } else if (sortBy === 'recent_reply') {
      query = query.order("updated_at", { ascending: false });
    }
    
    query = query.range(offset, offset + limit - 1);
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    const posts = Array.isArray(data) ? data : [];
    
    // 获取每个帖子的点赞数和评论数
    const postsWithStats = await Promise.all(
      posts.map(async (post) => {
        const { data: stats } = await supabase.rpc('get_post_stats', {
          post_uuid: post.id
        });
        
        return {
          ...post,
          like_count: stats?.[0]?.like_count || 0,
          comment_count: stats?.[0]?.comment_count || 0
        };
      })
    );
    
    // 如果按热门排序，需要重新排序
    if (sortBy === 'popular') {
      postsWithStats.sort((a, b) => (b.like_count || 0) - (a.like_count || 0));
    }
    
    return postsWithStats;
  },

  async getPostStats(postId: string): Promise<{ like_count: number; dislike_count: number; comment_count: number }> {
    const { data, error } = await supabase.rpc('get_post_stats', {
      post_uuid: postId
    });
    
    if (error) throw error;
    
    return data?.[0] || { like_count: 0, dislike_count: 0, comment_count: 0 };
  },

  async getAllTags(): Promise<string[]> {
    const { data, error } = await supabase
      .from("forum_posts")
      .select("tags")
      .not("tags", "is", null);
    
    if (error) throw error;
    
    const allTags = new Set<string>();
    data?.forEach((post: { tags: string[] | null }) => {
      post.tags?.forEach(tag => allTags.add(tag));
    });
    
    return Array.from(allTags).sort();
  }
};

export const questionApi = {
  async getQuestions(userId: string, limit = 50): Promise<Question[]> {
    const { data, error } = await supabase
      .from("questions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async getById(questionId: string): Promise<Question | null> {
    const { data, error } = await supabase
      .from("questions")
      .select("*")
      .eq("id", questionId)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async createQuestion(question: {
    user_id: string;
    question_text?: string;
    question_image?: string;
    answer?: string;
    api_used?: string;
    description?: string;
    knowledge_types?: string[];
    grade_level?: string;
    textbook_location?: string;
    grade?: string;
    question_type?: string;
    difficulty_stars?: number;
    grade_tags?: string[];
    knowledge_type_tags?: string[];
    question_type_tags?: string[];
    difficulty_star_tags?: number[];
    solutions?: Array<{answer: string, process: string}>;
  }): Promise<Question | null> {
    const { data, error } = await supabase
      .from("questions")
      .insert(question)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async updateQuestion(questionId: string, updates: {
    solutions?: Array<{answer: string, process: string}>;
  }): Promise<Question | null> {
    const { data, error } = await supabase
      .from("questions")
      .update(updates)
      .eq("id", questionId)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async deleteQuestion(questionId: string): Promise<void> {
    const { error } = await supabase
      .from("questions")
      .delete()
      .eq("id", questionId);
    
    if (error) throw error;
  }
};

export const favoriteFolderApi = {
  async getFolders(userId: string): Promise<FavoriteFolder[]> {
    const { data, error } = await supabase
      .from("favorite_folders")
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async getDefaultFolder(userId: string): Promise<FavoriteFolder | null> {
    const { data, error } = await supabase
      .from("favorite_folders")
      .select("*")
      .eq("user_id", userId)
      .eq("is_default", true)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async createFolder(userId: string, name: string): Promise<FavoriteFolder | null> {
    const { data, error } = await supabase
      .from("favorite_folders")
      .insert({ user_id: userId, name, is_default: false })
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async updateFolder(folderId: string, name: string): Promise<FavoriteFolder | null> {
    const { data, error } = await supabase
      .from("favorite_folders")
      .update({ name, updated_at: new Date().toISOString() })
      .eq("id", folderId)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async deleteFolder(folderId: string): Promise<void> {
    const { error } = await supabase
      .from("favorite_folders")
      .delete()
      .eq("id", folderId)
      .eq("is_default", false);
    
    if (error) throw error;
  },

  async getFolderQuestions(folderId: string): Promise<Question[]> {
    const { data, error } = await supabase
      .from("favorites")
      .select(`
        question_id,
        questions(*)
      `)
      .eq("folder_id", folderId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data.map((f: any) => f.questions).filter(Boolean) as Question[] : [];
  }
};

export const favoriteApi = {
  async getFavorites(userId: string): Promise<Question[]> {
    const { data, error } = await supabase
      .from("favorites")
      .select(`
        question_id,
        questions(*)
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data.map((f: any) => f.questions).filter(Boolean) as Question[] : [];
  },

  async getFavoritesWithFolders(userId: string): Promise<Array<{ question: Question; folder_ids: string[] }>> {
    const { data, error } = await supabase
      .from("favorites")
      .select(`
        folder_id,
        questions(*)
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    
    // 将数据按question_id分组，收集所有folder_ids
    const questionMap = new Map<string, { question: Question; folder_ids: string[] }>();
    
    if (Array.isArray(data)) {
      data.forEach((item: any) => {
        if (item.questions) {
          const questionId = item.questions.id;
          if (!questionMap.has(questionId)) {
            questionMap.set(questionId, {
              question: item.questions,
              folder_ids: []
            });
          }
          if (item.folder_id) {
            questionMap.get(questionId)!.folder_ids.push(item.folder_id);
          }
        }
      });
    }
    
    return Array.from(questionMap.values());
  },

  async addFavorite(userId: string, questionId: string, folderIds?: string[]): Promise<Favorite[]> {
    // 如果没有指定收藏夹，只添加到默认收藏夹
    if (!folderIds || folderIds.length === 0) {
      const defaultFolder = await favoriteFolderApi.getDefaultFolder(userId);
      if (!defaultFolder) throw new Error("默认收藏夹不存在");
      
      const { data, error } = await supabase
        .from("favorites")
        .insert({ user_id: userId, question_id: questionId, folder_id: defaultFolder.id })
        .select();
      
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    }

    // 添加到指定的收藏夹（包括默认收藏夹）
    const defaultFolder = await favoriteFolderApi.getDefaultFolder(userId);
    if (!defaultFolder) throw new Error("默认收藏夹不存在");

    // 确保默认收藏夹在列表中
    const allFolderIds = new Set([defaultFolder.id, ...folderIds]);
    
    const inserts = Array.from(allFolderIds).map(folderId => ({
      user_id: userId,
      question_id: questionId,
      folder_id: folderId
    }));

    const { data, error } = await supabase
      .from("favorites")
      .insert(inserts)
      .select();
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async removeFavorite(userId: string, questionId: string, folderId?: string): Promise<void> {
    let query = supabase
      .from("favorites")
      .delete()
      .eq("user_id", userId)
      .eq("question_id", questionId);

    if (folderId) {
      query = query.eq("folder_id", folderId);
    }
    
    const { error } = await query;
    if (error) throw error;
  },

  async isFavorite(userId: string, questionId: string): Promise<boolean> {
    const { data, error } = await supabase
      .from("favorites")
      .select("id")
      .eq("user_id", userId)
      .eq("question_id", questionId)
      .maybeSingle();
    
    if (error) return false;
    return !!data;
  },

  async getFavoriteFolders(userId: string, questionId: string): Promise<string[]> {
    const { data, error } = await supabase
      .from("favorites")
      .select("folder_id")
      .eq("user_id", userId)
      .eq("question_id", questionId);
    
    if (error) return [];
    return Array.isArray(data) ? data.map(f => f.folder_id).filter(Boolean) as string[] : [];
  }
};

export const wrongQuestionFolderApi = {
  async getFolders(userId: string): Promise<WrongQuestionFolder[]> {
    const { data, error } = await supabase
      .from("wrong_question_folders")
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async createFolder(userId: string, name: string): Promise<WrongQuestionFolder | null> {
    const { data, error } = await supabase
      .from("wrong_question_folders")
      .insert({ user_id: userId, name, is_default: false })
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async updateFolder(folderId: string, name: string): Promise<WrongQuestionFolder | null> {
    const { data, error } = await supabase
      .from("wrong_question_folders")
      .update({ name, updated_at: new Date().toISOString() })
      .eq("id", folderId)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async deleteFolder(folderId: string): Promise<void> {
    const { error } = await supabase
      .from("wrong_question_folders")
      .delete()
      .eq("id", folderId)
      .eq("is_default", false);
    
    if (error) throw error;
  },

  async getFolderQuestions(folderId: string): Promise<Question[]> {
    const { data, error } = await supabase
      .from("wrong_questions")
      .select(`
        question_id,
        questions(*)
      `)
      .eq("folder_id", folderId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data.map((w: any) => w.questions).filter(Boolean) as Question[] : [];
  }
};

export const wrongQuestionApi = {
  async getWrongQuestions(userId: string): Promise<Question[]> {
    const { data, error } = await supabase
      .from("wrong_questions")
      .select(`
        question_id,
        note,
        questions(*)
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data.map((w: any) => w.questions).filter(Boolean) as Question[] : [];
  },

  async getWrongQuestionsWithFolders(userId: string): Promise<{ question: Question; folder_ids: string[] }[]> {
    const { data, error } = await supabase
      .from("wrong_questions")
      .select(`
        question_id,
        folder_id,
        questions(*)
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    
    if (!Array.isArray(data)) return [];
    
    const questionMap = new Map<string, { question: Question; folder_ids: string[] }>();
    
    data.forEach((item: any) => {
      if (!item.questions) return;
      
      const questionId = item.question_id;
      if (questionMap.has(questionId)) {
        if (item.folder_id) {
          questionMap.get(questionId)!.folder_ids.push(item.folder_id);
        }
      } else {
        questionMap.set(questionId, {
          question: item.questions,
          folder_ids: item.folder_id ? [item.folder_id] : []
        });
      }
    });
    
    return Array.from(questionMap.values());
  },

  async addWrongQuestion(userId: string, questionId: string, folderIds: string[] = [], note?: string): Promise<void> {
    // 获取默认错题夹
    const { data: defaultFolder } = await supabase
      .from("wrong_question_folders")
      .select("id")
      .eq("user_id", userId)
      .eq("is_default", true)
      .maybeSingle();
    
    if (!defaultFolder) {
      throw new Error("默认错题夹不存在");
    }
    
    // 添加到默认错题夹和选中的错题夹
    const allFolderIds = [defaultFolder.id, ...folderIds.filter(id => id !== defaultFolder.id)];
    
    const inserts = allFolderIds.map(folderId => ({
      user_id: userId,
      question_id: questionId,
      folder_id: folderId,
      note
    }));
    
    const { error } = await supabase
      .from("wrong_questions")
      .insert(inserts);
    
    if (error) throw error;
  },

  async removeWrongQuestion(userId: string, questionId: string): Promise<void> {
    const { error } = await supabase
      .from("wrong_questions")
      .delete()
      .eq("user_id", userId)
      .eq("question_id", questionId);
    
    if (error) throw error;
  },

  async updateNote(userId: string, questionId: string, note: string): Promise<WrongQuestion | null> {
    const { data, error } = await supabase
      .from("wrong_questions")
      .update({ note })
      .eq("user_id", userId)
      .eq("question_id", questionId)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async isWrongQuestion(userId: string, questionId: string): Promise<boolean> {
    const { data, error } = await supabase
      .from("wrong_questions")
      .select("id")
      .eq("user_id", userId)
      .eq("question_id", questionId)
      .maybeSingle();
    
    if (error) return false;
    return !!data;
  }
};

export const apiConfigApi = {
  /**
   * 获取当前用户可用的激活 API：
   * 优先返回用户私有 API；若无私有 API 则返回全局默认 API。
   */
  async getActiveApis(userId?: string): Promise<ApiConfig[]> {
    if (userId) {
      // 先查用户私有激活 API
      const { data: userApis, error: userErr } = await supabase
        .from("api_configs")
        .select("*")
        .eq("is_active", true)
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      if (userErr) throw userErr;
      if (Array.isArray(userApis) && userApis.length > 0) return userApis;
    }
    // 回落到全局默认
    const { data, error } = await supabase
      .from("api_configs")
      .select("*")
      .eq("is_active", true)
      .is("user_id", null)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  /** 获取全局默认 API（user_id IS NULL），任意用户可读 */
  async getGlobalApis(): Promise<ApiConfig[]> {
    const { data, error } = await supabase
      .from("api_configs")
      .select("*")
      .is("user_id", null)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  /** 获取当前用户的私有 API */
  async getUserApis(userId: string): Promise<ApiConfig[]> {
    const { data, error } = await supabase
      .from("api_configs")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  /** 获取所有 API（管理用，RLS 只返回有权访问的） */
  async getAllApis(): Promise<ApiConfig[]> {
    const { data, error } = await supabase
      .from("api_configs")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  /** 创建用户私有 API（user_id 必须为当前用户 ID） */
  async createApi(api: {
    name: string;
    endpoint: string;
    api_key?: string;
    description?: string;
    is_active?: boolean;
    user_id: string;
  }): Promise<ApiConfig | null> {
    const { data, error } = await supabase
      .from("api_configs")
      .insert(api)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  /** 更新用户自己的私有 API */
  async updateApi(apiId: string, updates: Partial<ApiConfig>): Promise<ApiConfig | null> {
    const { data, error } = await supabase
      .from("api_configs")
      .update(updates)
      .eq("id", apiId)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  /** 删除用户自己的私有 API */
  async deleteApi(apiId: string): Promise<void> {
    const { error } = await supabase
      .from("api_configs")
      .delete()
      .eq("id", apiId);
    if (error) throw error;
  },

  // ── master 专用：通过 SECURITY DEFINER 函数管理全局默认 API ──

  async createGlobalApi(api: {
    name: string;
    endpoint: string;
    api_key?: string;
    description?: string;
    is_active?: boolean;
  }): Promise<ApiConfig | null> {
    const { data, error } = await supabase.rpc("upsert_global_api_config", {
      p_id: null,
      p_name: api.name,
      p_endpoint: api.endpoint,
      p_api_key: api.api_key ?? null,
      p_is_active: api.is_active ?? true,
      p_description: api.description ?? null,
    });
    if (error) throw error;
    return data as ApiConfig;
  },

  async updateGlobalApi(apiId: string, updates: {
    name?: string;
    endpoint?: string;
    api_key?: string | null;
    is_active?: boolean;
    description?: string | null;
  }): Promise<void> {
    // 先取现有数据作默认值
    const { data: cur } = await supabase
      .from("api_configs")
      .select("*")
      .eq("id", apiId)
      .maybeSingle();
    const { error } = await supabase.rpc("upsert_global_api_config", {
      p_id: apiId,
      p_name: updates.name ?? cur?.name ?? "",
      p_endpoint: updates.endpoint ?? cur?.endpoint ?? "",
      p_api_key: updates.api_key !== undefined ? updates.api_key : (cur?.api_key ?? null),
      p_is_active: updates.is_active !== undefined ? updates.is_active : (cur?.is_active ?? true),
      p_description: updates.description !== undefined ? updates.description : (cur?.description ?? null),
    });
    if (error) throw error;
  },

  async toggleGlobalApiActive(apiId: string, isActive: boolean): Promise<void> {
    const { error } = await supabase.rpc("toggle_global_api_active", {
      p_id: apiId,
      p_is_active: isActive,
    });
    if (error) throw error;
  },

  async deleteGlobalApi(apiId: string): Promise<void> {
    const { error } = await supabase.rpc("delete_global_api_config", { p_id: apiId });
    if (error) throw error;
  },
};

export const globalQuestionApi = {
  async createGlobalQuestion(question: Omit<GlobalQuestion, 'id' | 'created_at'>): Promise<GlobalQuestion | null> {
    const { data, error } = await supabase
      .from("global_questions")
      .insert(question)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async getAllGlobalQuestions(): Promise<GlobalQuestion[]> {
    const { data, error } = await supabase
      .from("global_questions")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async getGlobalQuestionsByUser(userId: string): Promise<GlobalQuestion[]> {
    const { data, error } = await supabase
      .from("global_questions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async deleteGlobalQuestion(questionId: string): Promise<void> {
    const { error } = await supabase
      .from("global_questions")
      .delete()
      .eq("id", questionId);
    
    if (error) throw error;
  },

  async exportGlobalQuestions(): Promise<GlobalQuestion[]> {
    const { data, error } = await supabase
      .from("global_questions")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  }
};

export const apiRecordConfigApi = {
  async getAll(): Promise<ApiRecordConfig[]> {
    const { data, error } = await supabase
      .from("api_config")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async create(apiName: string): Promise<ApiRecordConfig | null> {
    const { data, error } = await supabase
      .from("api_config")
      .insert({ api_name: apiName, is_enabled: true })
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async update(id: string, isEnabled: boolean): Promise<ApiRecordConfig | null> {
    const { data, error } = await supabase
      .from("api_config")
      .update({ is_enabled: isEnabled, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  async delete(id: string): Promise<void> {
    const { error } = await supabase
      .from("api_config")
      .delete()
      .eq("id", id);
    
    if (error) throw error;
  },

  async isApiEnabled(apiName: string): Promise<boolean> {
    const { data, error } = await supabase
      .from("api_config")
      .select("is_enabled")
      .eq("api_name", apiName)
      .maybeSingle();
    
    if (error) return false;
    return data?.is_enabled ?? false;
  }
};

// 站内信API
export const messagesApi = {
  async getMessages(userId: string): Promise<Message[]> {
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("receiver_id", userId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  async getUnreadCount(userId: string): Promise<number> {
    const { count, error } = await supabase
      .from("messages")
      .select("*", { count: "exact", head: true })
      .eq("receiver_id", userId)
      .eq("is_read", false);
    
    if (error) throw error;
    return count || 0;
  },

  async markAsRead(messageId: string): Promise<void> {
    const { error } = await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("id", messageId);
    
    if (error) throw error;
  },

  async markAllAsRead(userId: string): Promise<void> {
    const { error } = await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("receiver_id", userId)
      .eq("is_read", false);
    
    if (error) throw error;
  },

  async deleteMessage(messageId: string): Promise<void> {
    const { error } = await supabase
      .from("messages")
      .delete()
      .eq("id", messageId);
    
    if (error) throw error;
  },

  async sendMessage(message: {
    sender_id: string | null;
    receiver_id: string;
    title: string;
    content: string;
    type?: MessageType;
    related_post_id?: string | null;
    related_comment_id?: string | null;
  }): Promise<Message> {
    const { data, error } = await supabase
      .from("messages")
      .insert({
        sender_id: message.sender_id,
        receiver_id: message.receiver_id,
        title: message.title,
        content: message.content,
        type: message.type || 'user',
        related_post_id: message.related_post_id || null,
        related_comment_id: message.related_comment_id || null
      })
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async sendReport(report: {
    sender_id: string;
    title: string;
    content: string;
    related_post_id?: string | null;
    related_comment_id?: string | null;
  }): Promise<void> {
    const { error } = await supabase.rpc("send_report_to_admins", {
      p_title: report.title,
      p_content: report.content,
      p_sender_id: report.sender_id,
      p_related_post_id: report.related_post_id || null,
      p_related_comment_id: report.related_comment_id || null
    });
    
    if (error) throw error;
  }
};

// 点赞点踩API
export const reactionsApi = {
  async getPostReactions(postId: string): Promise<{ likes: number; dislikes: number; userReaction: ReactionType | null }> {
    const { data, error } = await supabase
      .from("post_reactions")
      .select("*")
      .eq("post_id", postId);
    
    if (error) throw error;
    
    const reactions = Array.isArray(data) ? data : [];
    const likes = reactions.filter(r => r.reaction_type === 'like').length;
    const dislikes = reactions.filter(r => r.reaction_type === 'dislike').length;
    
    // 获取当前用户的反应
    const { data: { user } } = await supabase.auth.getUser();
    const userReaction = user ? reactions.find(r => r.user_id === user.id)?.reaction_type || null : null;
    
    return { likes, dislikes, userReaction };
  },

  async togglePostReaction(postId: string, userId: string, reactionType: ReactionType): Promise<void> {
    // 先检查是否已有反应
    const { data: existing } = await supabase
      .from("post_reactions")
      .select("*")
      .eq("post_id", postId)
      .eq("user_id", userId)
      .maybeSingle();
    
    if (existing) {
      if (existing.reaction_type === reactionType) {
        // 如果点击相同的反应，则删除
        const { error } = await supabase
          .from("post_reactions")
          .delete()
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        // 如果点击不同的反应，则更新
        const { error } = await supabase
          .from("post_reactions")
          .update({ reaction_type: reactionType })
          .eq("id", existing.id);
        if (error) throw error;
      }
    } else {
      // 如果没有反应，则插入
      const { error } = await supabase
        .from("post_reactions")
        .insert({ post_id: postId, user_id: userId, reaction_type: reactionType });
      if (error) throw error;
    }
  },

  async getCommentReactions(commentId: string): Promise<{ likes: number; dislikes: number; userReaction: ReactionType | null }> {
    const { data, error } = await supabase
      .from("comment_reactions")
      .select("*")
      .eq("comment_id", commentId);
    
    if (error) throw error;
    
    const reactions = Array.isArray(data) ? data : [];
    const likes = reactions.filter(r => r.reaction_type === 'like').length;
    const dislikes = reactions.filter(r => r.reaction_type === 'dislike').length;
    
    // 获取当前用户的反应
    const { data: { user } } = await supabase.auth.getUser();
    const userReaction = user ? reactions.find(r => r.user_id === user.id)?.reaction_type || null : null;
    
    return { likes, dislikes, userReaction };
  },

  async toggleCommentReaction(commentId: string, userId: string, reactionType: ReactionType): Promise<void> {
    // 先检查是否已有反应
    const { data: existing } = await supabase
      .from("comment_reactions")
      .select("*")
      .eq("comment_id", commentId)
      .eq("user_id", userId)
      .maybeSingle();
    
    if (existing) {
      if (existing.reaction_type === reactionType) {
        // 如果点击相同的反应，则删除
        const { error } = await supabase
          .from("comment_reactions")
          .delete()
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        // 如果点击不同的反应，则更新
        const { error } = await supabase
          .from("comment_reactions")
          .update({ reaction_type: reactionType })
          .eq("id", existing.id);
        if (error) throw error;
      }
    } else {
      // 如果没有反应，则插入
      const { error } = await supabase
        .from("comment_reactions")
        .insert({ comment_id: commentId, user_id: userId, reaction_type: reactionType });
      if (error) throw error;
    }
  }
};

// ==================== 私信相关 API ====================
export const privateMessageApi = {
  // 获取用户的所有会话列表
  async getConversations(userId: string): Promise<ConversationWithProfile[]> {
    const { data, error } = await supabase
      .from("conversations")
      .select(`
        *,
        participant1:participant1_id(id, nickname, avatar_url, bio, role),
        participant2:participant2_id(id, nickname, avatar_url, bio, role)
      `)
      .or(`participant1_id.eq.${userId},participant2_id.eq.${userId}`)
      .order("last_message_at", { ascending: false });
    
    if (error) {
      console.error('获取会话列表错误:', error);
      throw error;
    }
    
    // 处理数据，确定对方用户和未读数
    const conversations = await Promise.all((data || []).map(async (conv: any) => {
      const otherUserId = conv.participant1_id === userId ? conv.participant2_id : conv.participant1_id;
      const otherUser = conv.participant1_id === userId ? conv.participant2 : conv.participant1;
      const isPinned = conv.participant1_id === userId 
        ? conv.is_pinned_by_participant1 
        : conv.is_pinned_by_participant2;
      const isDeleted = conv.participant1_id === userId
        ? conv.is_deleted_by_participant1
        : conv.is_deleted_by_participant2;
      
      // 如果已删除，跳过
      if (isDeleted) return null;
      
      // 获取未读消息数
      const { count } = await supabase
        .from("private_messages")
        .select("*", { count: "exact", head: true })
        .eq("conversation_id", conv.id)
        .eq("receiver_id", userId)
        .eq("is_read", false);
      
      return {
        ...conv,
        other_user: otherUser,
        unread_count: count || 0,
        is_pinned: isPinned
      };
    }));
    
    return conversations.filter(c => c !== null) as ConversationWithProfile[];
  },

  // 获取会话的所有消息
  async getConversationMessages(conversationId: string): Promise<PrivateMessageWithProfile[]> {
    const { data, error } = await supabase
      .from("private_messages")
      .select(`
        *,
        sender:profiles!private_messages_sender_id_fkey(*)
      `)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  // 发送私信
  async sendPrivateMessage(receiverId: string, content: string, imageUrl?: string, emoji?: string): Promise<string> {
    const { data, error } = await supabase.rpc("send_private_message", {
      p_receiver_id: receiverId,
      p_content: content,
      p_image_url: imageUrl || null,
      p_emoji: emoji || null
    });
    
    if (error) throw error;
    return data;
  },

  // 标记消息为已读
  async markMessagesAsRead(conversationId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from("private_messages")
      .update({ is_read: true })
      .eq("conversation_id", conversationId)
      .eq("receiver_id", userId)
      .eq("is_read", false);
    
    if (error) throw error;
  },

  // 置顶/取消置顶会话
  async toggleConversationPin(conversationId: string): Promise<void> {
    const { error } = await supabase.rpc("toggle_conversation_pin", {
      p_conversation_id: conversationId
    });
    
    if (error) throw error;
  },

  // 删除会话
  async deleteConversation(conversationId: string): Promise<void> {
    const { error } = await supabase.rpc("delete_conversation", {
      p_conversation_id: conversationId
    });
    
    if (error) throw error;
  },

  // 获取未读私信数
  async getUnreadMessageCount(): Promise<number> {
    const { data, error } = await supabase.rpc("get_unread_message_count");
    if (error) throw error;
    return data || 0;
  }
};

// ==================== 通知相关 API ====================
export const notificationApi = {
  // 获取用户的所有通知
  async getNotifications(userId: string, type?: NotificationType): Promise<NotificationWithProfile[]> {
    // 计算7天前的时间戳
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    let query = supabase
      .from("notifications")
      .select(`
        *,
        related_user:profiles!notifications_related_user_id_fkey(*)
      `)
      .eq("user_id", userId)
      .gte("created_at", sevenDaysAgo.toISOString());
    
    if (type) {
      query = query.eq("type", type);
    }
    
    const { data, error } = await query.order("created_at", { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  // 获取未读通知数（按类型）
  async getUnreadNotificationCount(type?: NotificationType): Promise<number> {
    // 计算7天前的时间戳
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    let query = supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("is_read", false)
      .gte("created_at", sevenDaysAgo.toISOString());
    
    if (type) {
      query = query.eq("type", type);
    }
    
    const { count, error } = await query;
    
    if (error) throw error;
    return count || 0;
  },

  // 获取所有类型的未读通知统计
  async getNotificationStats(): Promise<NotificationStats> {
    const types: NotificationType[] = [
      'reply', 'like', 'dislike', 'mention', 'follow', 
      'friend_request', 'system', 'private_message', 'report_result'
    ];
    
    const stats: any = { total: 0 };
    
    for (const type of types) {
      const count = await this.getUnreadNotificationCount(type);
      stats[type] = count;
      stats.total += count;
    }
    
    return stats as NotificationStats;
  },

  // 标记通知为已读
  async markNotificationAsRead(notificationId: string): Promise<void> {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notificationId);
    
    if (error) throw error;
  },

  // 标记所有通知为已读
  async markAllNotificationsAsRead(userId: string, type?: NotificationType): Promise<void> {
    let query = supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false);
    
    if (type) {
      query = query.eq("type", type);
    }
    
    const { error } = await query;
    if (error) throw error;
  },

  // 删除通知
  async deleteNotification(notificationId: string): Promise<void> {
    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", notificationId);
    
    if (error) throw error;
  },

  // 创建系统通知（管理员使用）
  async createSystemNotification(userId: string, title: string, content: string, actionUrl?: string): Promise<void> {
    const { error } = await supabase
      .from("notifications")
      .insert({
        user_id: userId,
        type: 'system',
        title,
        content,
        action_url: actionUrl || null
      });
    
    if (error) throw error;
  }
};

// 设置相关API
export const settingsApi = {
  // 获取隐私设置
  async getPrivacySettings(userId: string): Promise<PrivacySettings> {
    const { data, error } = await supabase
      .from('profiles')
      .select('following_list_private, favorites_private, wrong_questions_private, accept_stranger_messages')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    return data;
  },

  // 更新隐私设置
  async updatePrivacySettings(userId: string, settings: Partial<PrivacySettings>): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update(settings)
      .eq('id', userId);
    
    if (error) throw error;
  },

  // 获取通知设置
  async getNotificationSettings(userId: string): Promise<NotificationSettings> {
    const { data, error } = await supabase
      .from('profiles')
      .select('notify_reply, notify_like, notify_follow, notify_system')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    return data;
  },

  // 更新通知设置
  async updateNotificationSettings(userId: string, settings: Partial<NotificationSettings>): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update(settings)
      .eq('id', userId);
    
    if (error) throw error;
  }
};

// 黑名单API
export const blacklistApi = {
  // 获取黑名单列表
  async getBlacklist(userId: string): Promise<BlacklistWithProfile[]> {
    const { data, error } = await supabase
      .rpc('get_blacklist', { user_uuid: userId });
    
    if (error) throw error;
    
    return (data || []).map((item: any) => ({
      id: item.id,
      user_id: item.user_id,
      blocked_user_id: item.blocked_user_id,
      reason: item.reason,
      created_at: item.created_at,
      blocked_user: {
        id: item.blocked_user_id,
        nickname: item.blocked_user_nickname,
        avatar_url: item.blocked_user_avatar_url
      }
    }));
  },

  // 添加到黑名单
  async addToBlacklist(userId: string, blockedUserId: string, reason?: string): Promise<void> {
    const { error } = await supabase
      .from('blacklist')
      .insert({
        user_id: userId,
        blocked_user_id: blockedUserId,
        reason: reason || null
      });
    
    if (error) throw error;
  },

  // 从黑名单移除
  async removeFromBlacklist(userId: string, blockedUserId: string): Promise<void> {
    const { error } = await supabase
      .from('blacklist')
      .delete()
      .eq('user_id', userId)
      .eq('blocked_user_id', blockedUserId);
    
    if (error) throw error;
  },

  // 检查是否被拉黑
  async isBlocked(checkerId: string, targetId: string): Promise<boolean> {
    const { data, error } = await supabase
      .rpc('is_blocked', { checker_id: checkerId, target_id: targetId });
    
    if (error) throw error;
    return data || false;
  }
};

// 垃圾箱API
export const trashApi = {
  // 获取已删除的题目
  async getDeletedQuestions(userId: string): Promise<Question[]> {
    const { data, error } = await supabase
      .from('questions')
      .select('*')
      .eq('user_id', userId)
      .eq('is_deleted', true)
      .order('deleted_at', { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  // 获取已删除的帖子
  async getDeletedPosts(userId: string): Promise<ForumPostWithProfile[]> {
    const { data, error } = await supabase
      .from('forum_posts')
      .select(`
        *,
        profile:profiles(*)
      `)
      .eq('user_id', userId)
      .eq('is_deleted', true)
      .order('deleted_at', { ascending: false });
    
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  },

  // 恢复题目
  async restoreQuestion(questionId: string): Promise<void> {
    const { error } = await supabase
      .from('questions')
      .update({ is_deleted: false, deleted_at: null })
      .eq('id', questionId);
    
    if (error) throw error;
  },

  // 恢复帖子
  async restorePost(postId: string): Promise<void> {
    const { error } = await supabase
      .from('forum_posts')
      .update({ is_deleted: false, deleted_at: null })
      .eq('id', postId);
    
    if (error) throw error;
  },

  // 永久删除题目
  async permanentlyDeleteQuestion(questionId: string): Promise<void> {
    const { error } = await supabase
      .from('questions')
      .delete()
      .eq('id', questionId);
    
    if (error) throw error;
  },

  // 永久删除帖子
  async permanentlyDeletePost(postId: string): Promise<void> {
    const { error } = await supabase
      .from('forum_posts')
      .delete()
      .eq('id', postId);
    
    if (error) throw error;
  }
};
