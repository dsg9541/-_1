import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "miaoda-auth-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "@/hooks/use-toast";
import { usePagination } from "@/hooks/usePagination";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { ArrowLeft, Trash2, ThumbsUp, ThumbsDown, MessageCircle, Image as ImageIcon, Loader2, UserPlus, UserCheck } from "lucide-react";
import { forumApi, profileApi, questionApi, reactionsApi } from "@/db/api";
import { followApi } from "@/db/socialApi";
import type { ForumPostWithProfile, ForumCommentWithProfile, Profile, Question, ReactionType } from "@/types/types";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import EmojiPicker from "@/components/common/EmojiPicker";
import ReportDialog from "@/components/forum/ReportDialog";
import TagBadge from "@/components/common/TagBadge";
import ImagePreviewDialog from "@/components/common/ImagePreviewDialog";
import { containsSensitiveWords, findSensitiveWords } from "@/utils/sensitive-words";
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

export default function ForumDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [post, setPost] = useState<ForumPostWithProfile | null>(null);
  const [allComments, setAllComments] = useState<ForumCommentWithProfile[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [currentUserProfile, setCurrentUserProfile] = useState<Profile | null>(null);
  const [referencedQuestion, setReferencedQuestion] = useState<Question | null>(null);
  
  // 关注状态
  const [isFollowing, setIsFollowing] = useState(false);
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  
  // 使用分页Hook
  const {
    displayedData: comments,
    isLoadingMore,
    hasMore,
    loadMore,
    setAllData: setComments,
    reset: resetPagination
  } = usePagination<ForumCommentWithProfile>({
    initialData: [],
    pageSize: 10
  });

  // 使用无限滚动Hook
  const { loadMoreRef } = useInfiniteScroll({
    onLoadMore: loadMore,
    hasMore,
    isLoading: isLoadingMore
  });
  
  // 点赞点踩状态
  const [postReactions, setPostReactions] = useState<{ likes: number; dislikes: number; userReaction: ReactionType | null }>({ likes: 0, dislikes: 0, userReaction: null });
  const [commentReactions, setCommentReactions] = useState<Map<string, { likes: number; dislikes: number; userReaction: ReactionType | null }>>(new Map());
  
  // 多级评论状态
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [commentReplies, setCommentReplies] = useState<Map<string, ForumCommentWithProfile[]>>(new Map());
  const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set());
  
  // 图片上传状态（仅一级评论）
  const [commentImages, setCommentImages] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const newCommentTextareaRef = useRef<HTMLTextAreaElement>(null);
  
  // 多思路切换状态
  const [currentSolutionIndex, setCurrentSolutionIndex] = useState(0);
  
  // 图片预览状态
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  useEffect(() => {
    if (id) {
      loadPost();
      loadComments();
      loadPostReactions();
    }
  }, [id]);

  useEffect(() => {
    if (user?.id) {
      loadCurrentUserProfile();
    }
  }, [user]);

  useEffect(() => {
    if (user?.id && post?.user_id && user.id !== post.user_id) {
      checkFollowStatus();
    }
  }, [user, post]);

  const checkFollowStatus = async () => {
    if (!user?.id || !post?.user_id) return;
    try {
      const following = await followApi.isFollowing(user.id, post.user_id);
      setIsFollowing(following);
    } catch (error) {
      console.error("检查关注状态失败:", error);
    }
  };

  const handleFollowToggle = async () => {
    if (!user?.id || !post?.user_id) return;
    
    setIsFollowLoading(true);
    try {
      if (isFollowing) {
        await followApi.unfollowUser(post.user_id);
        setIsFollowing(false);
        toast({
          title: "已取消关注"
        });
      } else {
        await followApi.followUser(post.user_id);
        setIsFollowing(true);
        toast({
          title: "关注成功"
        });
      }
    } catch (error) {
      console.error("关注操作失败:", error);
      toast({
        title: "操作失败",
        variant: "destructive"
      });
    } finally {
      setIsFollowLoading(false);
    }
  };

  const loadCurrentUserProfile = async () => {
    if (!user?.id) return;
    try {
      const profile = await profileApi.getProfile(user.id);
      setCurrentUserProfile(profile);
    } catch (error) {
      console.error("加载用户信息失败:", error);
    }
  };

  const loadPost = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      const data = await forumApi.getPost(id, user?.id);
      setPost(data);

      // 如果帖子引用了题目，加载题目详情
      if (data?.referenced_question_id) {
        try {
          const question = await questionApi.getById(data.referenced_question_id);
          setReferencedQuestion(question);
        } catch (error) {
          console.error("加载引用题目失败:", error);
        }
      }
    } catch (error) {
      console.error("加载帖子失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载帖子详情",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadComments = async () => {
    if (!id) return;
    try {
      const data = await forumApi.getComments(id);
      // 只加载一级评论（没有parent_comment_id的评论）
      const topLevelComments = data.filter(c => !c.parent_comment_id);
      setAllComments(topLevelComments);
      setComments(topLevelComments);
      resetPagination();
      
      // 加载每个评论的点赞点踩数据
      for (const comment of topLevelComments) {
        loadCommentReactions(comment.id);
      }
    } catch (error) {
      console.error("加载评论失败:", error);
    }
  };

  const loadPostReactions = async () => {
    if (!id) return;
    try {
      const reactions = await reactionsApi.getPostReactions(id);
      setPostReactions(reactions);
    } catch (error) {
      console.error("加载帖子点赞数据失败:", error);
    }
  };

  const loadCommentReactions = async (commentId: string) => {
    try {
      const reactions = await reactionsApi.getCommentReactions(commentId);
      setCommentReactions(prev => new Map(prev).set(commentId, reactions));
    } catch (error) {
      console.error("加载评论点赞数据失败:", error);
    }
  };

  const loadReplies = async (commentId: string) => {
    try {
      const replies = await forumApi.getReplies(commentId);
      setCommentReplies(prev => new Map(prev).set(commentId, replies));
      
      // 加载每个回复的点赞点踩数据
      for (const reply of replies) {
        loadCommentReactions(reply.id);
      }
    } catch (error) {
      console.error("加载回复失败:", error);
    }
  };

  const toggleExpandComment = async (commentId: string) => {
    const newExpanded = new Set(expandedComments);
    if (newExpanded.has(commentId)) {
      newExpanded.delete(commentId);
    } else {
      newExpanded.add(commentId);
      // 如果还没有加载回复，则加载
      if (!commentReplies.has(commentId)) {
        await loadReplies(commentId);
      }
    }
    setExpandedComments(newExpanded);
  };

  const handlePostReaction = async (reactionType: ReactionType) => {
    if (!user?.id || !id) {
      toast({
        title: "请先登录",
        variant: "destructive"
      });
      return;
    }

    try {
      await reactionsApi.togglePostReaction(id, user.id, reactionType);
      await loadPostReactions();
    } catch (error) {
      console.error("操作失败:", error);
      toast({
        title: "操作失败",
        description: "无法完成操作，请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleCommentReaction = async (commentId: string, reactionType: ReactionType) => {
    if (!user?.id) {
      toast({
        title: "请先登录",
        variant: "destructive"
      });
      return;
    }

    try {
      await reactionsApi.toggleCommentReaction(commentId, user.id, reactionType);
      await loadCommentReactions(commentId);
    } catch (error) {
      console.error("操作失败:", error);
      toast({
        title: "操作失败",
        description: "无法完成操作，请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // 这里简化处理，实际应该上传到服务器
    // 暂时使用本地URL预览
    const file = files[0];
    const reader = new FileReader();
    reader.onloadend = () => {
      setCommentImages(prev => [...prev, reader.result as string]);
    };
    reader.readAsDataURL(file);
  };

  const removeCommentImage = (index: number) => {
    setCommentImages(prev => prev.filter((_, i) => i !== index));
  };

  const insertEmoji = (emoji: string, isReply: boolean = false) => {
    if (isReply) {
      setReplyContent(prev => prev + emoji);
    } else {
      setNewComment(prev => prev + emoji);
      newCommentTextareaRef.current?.focus();
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) {
      toast({
        title: "请输入评论内容",
        variant: "destructive"
      });
      return;
    }

    // 敏感词检测
    if (containsSensitiveWords(newComment)) {
      const sensitiveWords = findSensitiveWords(newComment);
      toast({
        title: "评论包含敏感词",
        description: `请修改评论内容，检测到敏感词：${sensitiveWords.join('、')}`,
        variant: "destructive"
      });
      return;
    }

    if (!user?.id || !id) {
      toast({
        title: "请先登录",
        variant: "destructive"
      });
      return;
    }

    try {
      await forumApi.createComment({
        post_id: id,
        user_id: user.id,
        content: newComment,
        images: commentImages.length > 0 ? commentImages : null
      });

      toast({
        title: "评论成功"
      });

      setNewComment("");
      setCommentImages([]);
      loadComments();
    } catch (error) {
      console.error("评论失败:", error);
      toast({
        title: "评论失败",
        description: "无法发布评论，请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleAddReply = async (parentCommentId: string) => {
    if (!replyContent.trim()) {
      toast({
        title: "请输入回复内容",
        variant: "destructive"
      });
      return;
    }

    // 敏感词检测
    if (containsSensitiveWords(replyContent)) {
      const sensitiveWords = findSensitiveWords(replyContent);
      toast({
        title: "回复包含敏感词",
        description: `请修改回复内容，检测到敏感词：${sensitiveWords.join('、')}`,
        variant: "destructive"
      });
      return;
    }

    if (!user?.id || !id) {
      toast({
        title: "请先登录",
        variant: "destructive"
      });
      return;
    }

    try {
      await forumApi.createComment({
        post_id: id,
        user_id: user.id,
        content: replyContent,
        parent_comment_id: parentCommentId
      });

      toast({
        title: "回复成功"
      });

      setReplyContent("");
      setReplyingTo(null);
      
      // 重新加载该评论的回复
      await loadReplies(parentCommentId);
    } catch (error) {
      console.error("回复失败:", error);
      toast({
        title: "回复失败",
        description: "无法发布回复，请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleDeletePost = async () => {
    if (!id) return;

    try {
      await forumApi.deletePost(id);
      toast({
        title: "删除成功"
      });
      // 传递删除的帖子ID，让论坛列表实时更新
      navigate("/forum", { state: { deletedPostId: id }, replace: true });
    } catch (error) {
      toast({
        title: "删除失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleDeleteComment = async (commentId: string) => {

    try {
      await forumApi.deleteComment(commentId);
      toast({
        title: "删除成功"
      });
      loadComments();
    } catch (error) {
      toast({
        title: "删除失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const canDeletePost = () => {
    if (!user?.id || !post) return false;
    return user.id === post.user_id || 
           currentUserProfile?.role === 'admin' || 
           currentUserProfile?.role === 'master';
  };

  const canDeleteComment = (comment: ForumCommentWithProfile) => {
    if (!user?.id) return false;
    return user.id === comment.user_id || 
           currentUserProfile?.role === 'admin' || 
           currentUserProfile?.role === 'master';
  };

  const handleImageClick = (imageUrl: string) => {
    setPreviewImage(imageUrl);
    setIsPreviewOpen(true);
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <p className="text-center text-muted-foreground">加载中...</p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <p className="text-center text-muted-foreground">帖子不存在</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Button
        variant="ghost"
        onClick={() => navigate("/forum")}
        className="mb-4"
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        返回论坛
      </Button>

      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-4">
                <CardTitle className="text-2xl">{post.title}</CardTitle>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                  #{post.post_id}
                </span>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div 
                  className="flex items-center gap-2 cursor-pointer hover:text-primary transition-colors"
                  onClick={() => navigate(`/user/${post.user_id}`)}
                >
                  <Avatar className="w-6 h-6">
                    <AvatarImage src={post.profile?.avatar_url || undefined} />
                    <AvatarFallback className="text-xs">
                      {post.profile?.nickname?.[0] || '用'}
                    </AvatarFallback>
                  </Avatar>
                  <span>{post.profile?.nickname || (post.profile?.email ? post.profile.email.replace(/@miaoda\.com$/, '') : '匿名用户')}</span>
                </div>
                
                {/* 关注/取消关注按钮 */}
                {user?.id && post.user_id !== user.id && (
                  <Button
                    size="sm"
                    variant={isFollowing ? "secondary" : "default"}
                    onClick={handleFollowToggle}
                    disabled={isFollowLoading}
                    className="h-7 px-3"
                  >
                    {isFollowLoading ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : isFollowing ? (
                      <>
                        <UserCheck className="h-3 w-3 mr-1" />
                        已关注
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3 w-3 mr-1" />
                        关注
                      </>
                    )}
                  </Button>
                )}
                
                <span>{format(new Date(post.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })}</span>
                <span>浏览 {post.view_count}</span>
              </div>
            </div>
            {canDeletePost() && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>确认删除</AlertDialogTitle>
                    <AlertDialogDescription>
                      确定要删除这个帖子吗？此操作无法撤销。
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>取消</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeletePost}>确定</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* 引用的题目 */}
            {referencedQuestion && (
              <div className="border-l-4 border-primary pl-4 py-3 bg-muted/30 rounded-r-lg">
                <h4 className="text-base font-semibold mb-3 text-primary">📚 引用的题目</h4>
                {referencedQuestion.question_image && (
                  <div className="mb-3">
                    <img
                      src={referencedQuestion.question_image}
                      alt="题目"
                      className="max-w-full rounded border cursor-pointer hover:opacity-90 transition-opacity"
                      onClick={() => handleImageClick(referencedQuestion.question_image!)}
                    />
                  </div>
                )}
                {referencedQuestion.question_text && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">题目内容</p>
                    <div className="text-sm">
                      <ReactMarkdown
                        remarkPlugins={[remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {referencedQuestion.question_text}
                      </ReactMarkdown>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 帖子内容 */}
            {post.content && (
              <div>
                <h4 className="text-base font-semibold mb-2 text-muted-foreground">💬 内容</h4>
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <ReactMarkdown
                    remarkPlugins={[remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                  >
                    {post.content}
                  </ReactMarkdown>
                </div>
              </div>
            )}

            {/* 解题过程 */}
            {post.solution && (
              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-base font-semibold text-primary">📝 解题过程</h4>
                  
                  {/* 多思路切换按钮 */}
                  {referencedQuestion?.solutions && referencedQuestion.solutions.length > 1 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      {referencedQuestion.solutions.map((_, index) => {
                        const approachNames = ["常规方法", "技巧方法", "拓展方法"];
                        return (
                          <Button
                            key={index}
                            variant={currentSolutionIndex === index ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCurrentSolutionIndex(index)}
                            className="min-w-[90px] h-7 text-xs"
                            title={approachNames[index]}
                          >
                            思路{index + 1}
                          </Button>
                        );
                      })}
                    </div>
                  )}
                </div>
                
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <ReactMarkdown
                    remarkPlugins={[remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                      p: ({ children }) => {
                        const text = String(children);
                        // 检测是否包含特殊标记（如"解题思路"、"步骤"等）
                        if (text.match(/^(解题思路|步骤\d+|分析|解答|答案|知识点|难度|年级|题型|教材位置)[:：]/)) {
                          return <p className="font-semibold text-primary my-2">{children}</p>;
                        }
                        return <p className="my-2">{children}</p>;
                      },
                      strong: ({ children }) => <strong className="font-bold text-foreground">{children}</strong>,
                      h1: ({ children }) => <h1 className="text-xl font-bold text-primary mt-4 mb-2">{children}</h1>,
                      h2: ({ children }) => <h2 className="text-lg font-bold text-primary mt-3 mb-2">{children}</h2>,
                      h3: ({ children }) => <h3 className="text-base font-semibold text-primary mt-2 mb-1">{children}</h3>,
                    }}
                  >
                    {referencedQuestion?.solutions && referencedQuestion.solutions.length > 0 && currentSolutionIndex < referencedQuestion.solutions.length
                      ? referencedQuestion.solutions[currentSolutionIndex].process
                      : post.solution}
                  </ReactMarkdown>
                </div>
              </div>
            )}

            {/* 答案 */}
            {post.answer && (
              <div>
                <h4 className="text-base font-semibold mb-2 text-primary">💡 答案</h4>
                <div className="prose prose-sm max-w-none dark:prose-invert bg-primary/10 p-3 rounded font-medium">
                  <ReactMarkdown
                    remarkPlugins={[remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                  >
                    {post.answer}
                  </ReactMarkdown>
                </div>
              </div>
            )}

            {/* 标签 */}
            {post.tags && post.tags.length > 0 && (
              <div className="border-t pt-4">
                <h4 className="text-base font-semibold mb-2 text-muted-foreground">🏷️ 标签</h4>
                <div className="flex flex-wrap gap-2">
                  {post.tags.map((tag, idx) => (
                    <TagBadge key={idx} tag={tag} />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 点赞点踩和举报 */}
          <div className="flex items-center gap-4 mt-6 pt-4 border-t">
            <Button
              variant={postReactions.userReaction === 'like' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handlePostReaction('like')}
            >
              <ThumbsUp className="h-4 w-4 mr-1" />
              {postReactions.likes}
            </Button>
            <Button
              variant={postReactions.userReaction === 'dislike' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handlePostReaction('dislike')}
            >
              <ThumbsDown className="h-4 w-4 mr-1" />
              {postReactions.dislikes}
            </Button>
            <ReportDialog type="post" targetId={post.id} targetTitle={post.title} />
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>发表评论</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            ref={newCommentTextareaRef}
            placeholder="写下你的评论..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            className="min-h-[100px]"
          />
          
          {/* 图片预览 */}
          {commentImages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {commentImages.map((img, idx) => (
                <div key={idx} className="relative w-24 h-24 border rounded overflow-hidden">
                  <img src={img} alt={`预览 ${idx + 1}`} className="w-full h-full object-cover" />
                  <Button
                    size="icon"
                    variant="destructive"
                    className="absolute top-1 right-1 h-6 w-6"
                    onClick={() => removeCommentImage(idx)}
                  >
                    ×
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <Button onClick={handleAddComment}>
              发表评论
            </Button>
            <EmojiPicker onEmojiSelect={(emoji) => insertEmoji(emoji, false)} />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageIcon className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h3 className="text-lg font-semibold">
          评论 ({allComments.length})
        </h3>
        {comments.length === 0 && !isLoading ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              暂无评论，快来发表第一条评论吧！
            </CardContent>
          </Card>
        ) : (
          <>
            {comments.map((comment) => {
              const reactions = commentReactions.get(comment.id) || { likes: 0, dislikes: 0, userReaction: null };
              const replies = commentReplies.get(comment.id) || [];
              const isExpanded = expandedComments.has(comment.id);

              return (
                <Card key={comment.id}>
                  <CardContent className="pt-6 space-y-4">
                    {/* 一级评论 */}
                    <div>
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <div 
                            className="flex items-center gap-2 cursor-pointer hover:text-primary transition-colors"
                            onClick={() => navigate(`/user/${comment.user_id}`)}
                          >
                            <Avatar className="w-8 h-8">
                              <AvatarImage src={comment.profile?.avatar_url || undefined} />
                              <AvatarFallback className="text-xs">
                                {comment.profile?.nickname?.[0] || '用'}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium text-foreground">
                              {comment.profile?.nickname || (comment.profile?.email ? comment.profile.email.replace(/@miaoda\.com$/, '') : '匿名用户')}
                            </span>
                          </div>
                          <span>{format(new Date(comment.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })}</span>
                        </div>
                        {canDeleteComment(comment) && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>确认删除</AlertDialogTitle>
                                <AlertDialogDescription>
                                  确定要删除这条评论吗？此操作无法撤销。
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>取消</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteComment(comment.id)}>确定</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                    
                    <p className="whitespace-pre-wrap mb-3">{comment.content}</p>
                    
                    {/* 评论图片 */}
                    {comment.images && comment.images.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-3">
                        {comment.images.map((img, idx) => (
                          <div key={idx} className="w-32 h-32 border rounded overflow-hidden">
                            <img
                              src={img}
                              alt={`图片 ${idx + 1}`}
                              className="w-full h-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
                              onClick={() => window.open(img, '_blank')}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 点赞点踩和操作按钮 */}
                    <div className="flex items-center gap-2">
                      <Button
                        variant={reactions.userReaction === 'like' ? 'default' : 'ghost'}
                        size="sm"
                        onClick={() => handleCommentReaction(comment.id, 'like')}
                      >
                        <ThumbsUp className="h-3 w-3 mr-1" />
                        {reactions.likes}
                      </Button>
                      <Button
                        variant={reactions.userReaction === 'dislike' ? 'default' : 'ghost'}
                        size="sm"
                        onClick={() => handleCommentReaction(comment.id, 'dislike')}
                      >
                        <ThumbsDown className="h-3 w-3 mr-1" />
                        {reactions.dislikes}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                      >
                        <MessageCircle className="h-3 w-3 mr-1" />
                        回复
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleExpandComment(comment.id)}
                      >
                        {isExpanded ? '收起回复' : `查看回复 (${replies.length})`}
                      </Button>
                      <ReportDialog type="comment" targetId={comment.id}>
                        <Button variant="ghost" size="sm">
                          举报
                        </Button>
                      </ReportDialog>
                    </div>
                  </div>

                  {/* 回复输入框 */}
                  {replyingTo === comment.id && (
                    <div className="ml-8 space-y-2 border-l-2 border-primary pl-4">
                      <Textarea
                        placeholder="写下你的回复..."
                        value={replyContent}
                        onChange={(e) => setReplyContent(e.target.value)}
                        className="min-h-[80px]"
                      />
                      <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => handleAddReply(comment.id)}>
                          发表回复
                        </Button>
                        <EmojiPicker onEmojiSelect={(emoji) => insertEmoji(emoji, true)} />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setReplyingTo(null);
                            setReplyContent("");
                          }}
                        >
                          取消
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* 二级评论列表 */}
                  {isExpanded && replies.length > 0 && (
                    <div className="ml-8 space-y-3 border-l-2 border-muted pl-4">
                      {replies.map((reply) => {
                        const replyReactions = commentReactions.get(reply.id) || { likes: 0, dislikes: 0, userReaction: null };
                        
                        return (
                          <div key={reply.id} className="space-y-2">
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                <div 
                                  className="flex items-center gap-2 cursor-pointer hover:text-primary transition-colors"
                                  onClick={() => navigate(`/user/${reply.user_id}`)}
                                >
                                  <Avatar className="w-6 h-6">
                                    <AvatarImage src={reply.profile?.avatar_url || undefined} />
                                    <AvatarFallback className="text-xs">
                                      {reply.profile?.nickname?.[0] || '用'}
                                    </AvatarFallback>
                                  </Avatar>
                                  <span className="font-medium text-foreground">
                                    {reply.profile?.nickname || (reply.profile?.email ? reply.profile.email.replace(/@miaoda\.com$/, '') : '匿名用户')}
                                  </span>
                                </div>
                                <span className="text-xs">{format(new Date(reply.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })}</span>
                              </div>
                              {canDeleteComment(reply) && (
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="h-6 w-6"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>确认删除</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        确定要删除这条回复吗？此操作无法撤销。
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>取消</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => handleDeleteComment(reply.id)}>确定</AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              )}
                            </div>
                            
                            <p className="text-sm whitespace-pre-wrap">{reply.content}</p>
                            
                            <div className="flex items-center gap-2">
                              <Button
                                variant={replyReactions.userReaction === 'like' ? 'default' : 'ghost'}
                                size="sm"
                                onClick={() => handleCommentReaction(reply.id, 'like')}
                              >
                                <ThumbsUp className="h-3 w-3 mr-1" />
                                {replyReactions.likes}
                              </Button>
                              <Button
                                variant={replyReactions.userReaction === 'dislike' ? 'default' : 'ghost'}
                                size="sm"
                                onClick={() => handleCommentReaction(reply.id, 'dislike')}
                              >
                                <ThumbsDown className="h-3 w-3 mr-1" />
                                {replyReactions.dislikes}
                              </Button>
                              <ReportDialog type="comment" targetId={reply.id}>
                                <Button variant="ghost" size="sm">
                                  举报
                                </Button>
                              </ReportDialog>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {/* 无限滚动触发器 */}
          {hasMore && (
            <div ref={loadMoreRef} className="py-4 text-center">
              {isLoadingMore && (
                <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
              )}
            </div>
          )}

          {/* 已加载全部提示 */}
          {!hasMore && allComments.length > 10 && (
            <div className="py-4 text-center text-sm text-muted-foreground">
              已加载全部评论
            </div>
          )}
          </>
        )}
      </div>
      
      {/* 图片预览对话框 */}
      <ImagePreviewDialog
        imageUrl={previewImage}
        open={isPreviewOpen}
        onOpenChange={setIsPreviewOpen}
      />
    </div>
  );
}
