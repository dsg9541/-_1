export type UserRole = 'user' | 'admin' | 'master';

export interface Profile {
  id: string;
  phone: string | null;
  email: string | null;
  nickname: string | null;
  role: UserRole;
  avatar_url: string | null;
  cover_image: string | null;
  bio: string | null;
  following_list_private: boolean;
  favorites_private: boolean;
  wrong_questions_private: boolean;
  accept_stranger_messages: boolean;
  notify_reply: boolean;
  notify_like: boolean;
  notify_follow: boolean;
  notify_system: boolean;
  enable_multi_solutions: boolean;
  total_likes: number;
  followers_count: number;
  following_count: number;
  created_at: string;
}

export interface ForumPost {
  id: string;
  user_id: string;
  title: string;
  content: string;
  answer: string | null;
  solution: string | null;
  images: string[] | null;
  referenced_question_id: string | null;
  tags: string[] | null;
  post_id: number;
  view_count: number;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ForumComment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  parent_comment_id: string | null;
  images: string[] | null;
  created_at: string;
}


export interface Question {
  id: string;
  user_id: string;
  question_text: string | null;
  question_image: string | null;
  answer: string | null;
  api_used: string | null;
  description: string | null;
  knowledge_types: string[] | null;
  grade_level: string | null;
  textbook_location: string | null;
  grade: string | null;
  question_type: string | null;
  difficulty_stars: number | null;
  grade_tags: string[] | null;
  knowledge_type_tags: string[] | null;
  question_type_tags: string[] | null;
  difficulty_star_tags: number[] | null;
  solutions: Array<{answer: string, process: string}> | null;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
}

export interface FavoriteFolder {
  id: string;
  user_id: string;
  name: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface Favorite {
  id: string;
  user_id: string;
  question_id: string;
  folder_id: string | null;
  created_at: string;
}

export interface WrongQuestionFolder {
  id: string;
  user_id: string;
  name: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface WrongQuestion {
  id: string;
  user_id: string;
  question_id: string;
  folder_id: string | null;
  note: string | null;
  created_at: string;
}

export interface ApiConfig {
  id: string;
  name: string;
  endpoint: string;
  api_key: string | null;
  is_active: boolean;
  description: string | null;
  created_at: string;
  user_id: string | null; // null = 全局默认；非 null = 用户私有
}

export interface ApiRecordConfig {
  id: string;
  api_name: string;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ForumPostWithProfile extends ForumPost {
  profile?: Profile;
  like_count?: number;
  comment_count?: number;
}

export interface UserStats {
  total_likes: number;
  follower_count: number;
  following_count: number;
  post_count: number;
}

export interface ForumCommentWithProfile extends ForumComment {
  profile?: Profile;
}

export interface QuestionWithRelations extends Question {
  is_favorite?: boolean;
  is_wrong?: boolean;
}

export interface GlobalQuestion {
  id: string;
  question_text: string | null;
  question_image: string | null;
  answer: string | null;
  description: string | null;
  knowledge_types: string[] | null;
  grade: string | null;
  question_type: string | null;
  difficulty_stars: number | null;
  user_id: string | null;
  original_question_id: string | null;
  created_at: string;
}

export type MessageType = 'system' | 'user' | 'report';

export interface Message {
  id: string;
  sender_id: string | null;
  receiver_id: string;
  title: string;
  content: string;
  type: MessageType;
  is_read: boolean;
  related_post_id: string | null;
  related_comment_id: string | null;
  created_at: string;
}

export interface MessageWithProfile extends Message {
  sender?: Profile;
}

export type ReactionType = 'like' | 'dislike';

export interface PostReaction {
  id: string;
  post_id: string;
  user_id: string;
  reaction_type: ReactionType;
  created_at: string;
}

export interface CommentReaction {
  id: string;
  comment_id: string;
  user_id: string;
  reaction_type: ReactionType;
  created_at: string;
}

export interface Follow {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: string;
}

export type FriendshipStatus = 'pending' | 'accepted' | 'rejected';

export interface Friendship {
  id: string;
  user_id: string;
  friend_id: string;
  status: FriendshipStatus;
  requester_id: string;
  created_at: string;
  updated_at: string;
}

export interface FriendshipWithProfile extends Friendship {
  friend?: Profile;
  requester?: Profile;
}

export interface PrivateMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface PrivateMessageWithProfile extends PrivateMessage {
  sender?: Profile;
  receiver?: Profile;
}

// 通知类型扩展
export type NotificationType = 
  | 'reply' 
  | 'like' 
  | 'dislike' 
  | 'mention' 
  | 'follow' 
  | 'friend_request' 
  | 'system' 
  | 'private_message' 
  | 'report_result';

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string | null;
  content: string;
  related_user_id: string | null;
  related_post_id: string | null;
  related_comment_id: string | null;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationWithProfile extends Notification {
  related_user?: Profile;
}

export interface SocialStats {
  is_following: boolean;
  is_followed_by: boolean;
  is_friend: boolean;
  friendship_status: FriendshipStatus | null;
  can_send_message: boolean;
}

// 会话类型
export interface Conversation {
  id: string;
  participant1_id: string;
  participant2_id: string;
  last_message_at: string;
  last_message_content: string | null;
  is_pinned_by_participant1: boolean;
  is_pinned_by_participant2: boolean;
  is_deleted_by_participant1: boolean;
  is_deleted_by_participant2: boolean;
  is_activated: boolean;
  created_at: string;
  updated_at: string;
}

// 会话与用户信息
export interface ConversationWithProfile extends Conversation {
  other_user: Profile;
  unread_count: number;
  is_pinned: boolean;
}

// 私信类型
export interface PrivateMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  image_url: string | null;
  emoji: string | null;
  is_read: boolean;
  created_at: string;
}

// 通知统计
export interface NotificationStats {
  reply: number;
  like: number;
  dislike: number;
  mention: number;
  follow: number;
  friend_request: number;
  system: number;
  private_message: number;
  report_result: number;
  total: number;
}

// 黑名单
export interface Blacklist {
  id: string;
  user_id: string;
  blocked_user_id: string;
  reason: string | null;
  created_at: string;
}

export interface BlacklistWithProfile extends Blacklist {
  blocked_user: Profile;
}

// 隐私设置
export interface PrivacySettings {
  following_list_private: boolean;
  favorites_private: boolean;
  wrong_questions_private: boolean;
  accept_stranger_messages: boolean;
}

// 通知设置
export interface NotificationSettings {
  notify_reply: boolean;
  notify_like: boolean;
  notify_follow: boolean;
  notify_system: boolean;
}

