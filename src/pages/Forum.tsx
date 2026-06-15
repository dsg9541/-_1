import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "miaoda-auth-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "@/hooks/use-toast";
import { MessageSquare, Eye, Plus, Search, X, RefreshCw, ThumbsUp, Loader2 } from "lucide-react";
import { forumApi } from "@/db/api";
import { latexToText } from "@/lib/latex-utils";
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { containsSensitiveWords, findSensitiveWords } from "@/utils/sensitive-words";
import type { ForumPostWithProfile } from "@/types/types";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import EmojiPicker from "@/components/common/EmojiPicker";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { LazyImage } from "@/components/common/LazyImage";
import TagBadge from "@/components/common/TagBadge";

// 数据缓存
let cachedPosts: ForumPostWithProfile[] | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 30000; // 30秒缓存
const INITIAL_LOAD_COUNT = 10; // 初始加载10条
const LOAD_MORE_COUNT = 10; // 每次加载更多10条

export default function Forum() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [allPosts, setAllPosts] = useState<ForumPostWithProfile[]>(cachedPosts || []);
  const [displayedPosts, setDisplayedPosts] = useState<ForumPostWithProfile[]>([]);
  const [displayCount, setDisplayCount] = useState(INITIAL_LOAD_COUNT);
  const [isLoading, setIsLoading] = useState(!cachedPosts);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newPost, setNewPost] = useState({ 
    title: "", 
    content: "", 
    answer: "",
    solution: "",
    images: [] as string[],
    tags: [] as string[]
  });
  const [customTag, setCustomTag] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullStartY, setPullStartY] = useState(0);
  const [pullDistance, setPullDistance] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const contentTextareaRef = useRef<HTMLTextAreaElement>(null);

  const insertEmojiToContent = (emoji: string) => {
    setNewPost(prev => ({ ...prev, content: prev.content + emoji }));
    contentTextareaRef.current?.focus();
  };

  // 更新显示的帖子列表
  useEffect(() => {
    setDisplayedPosts(allPosts.slice(0, displayCount));
  }, [allPosts, displayCount]);

  // 无限滚动：加载更多
  const handleLoadMore = () => {
    if (isLoadingMore) return;
    
    setIsLoadingMore(true);
    setTimeout(() => {
      setDisplayCount(prev => prev + LOAD_MORE_COUNT);
      setIsLoadingMore(false);
    }, 300);
  };

  // 无限滚动Hook
  const hasMore = displayedPosts.length < allPosts.length;

  const { loadMoreRef } = useInfiniteScroll({
    onLoadMore: handleLoadMore,
    hasMore,
    isLoading: isLoadingMore
  });

  // 处理从详情页返回时的实时更新
  useEffect(() => {
    const state = location.state as { deletedPostId?: string } | null;
    if (state?.deletedPostId) {
      // 从列表中移除已删除的帖子
      setAllPosts(prevPosts => {
        const updatedPosts = prevPosts.filter(post => post.id !== state.deletedPostId);
        // 更新缓存
        cachedPosts = updatedPosts;
        return updatedPosts;
      });
      // 清除state，避免重复处理
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate]);

  useEffect(() => {
    loadPosts();
  }, []);

  const loadPosts = async () => {
    try {
      // 检查缓存是否有效
      const now = Date.now();
      if (cachedPosts && (now - cacheTimestamp) < CACHE_DURATION) {
        setAllPosts(cachedPosts);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      const data = await forumApi.getPosts(100, 0); // 一次加载更多数据
      setAllPosts(data);
      
      // 更新缓存
      cachedPosts = data;
      cacheTimestamp = now;
    } catch (error) {
      console.error("加载帖子失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载论坛帖子",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    // 清除缓存，强制刷新
    cachedPosts = null;
    cacheTimestamp = 0;
    setDisplayCount(INITIAL_LOAD_COUNT); // 重置显示数量
    try {
      const data = await forumApi.getPosts(100, 0);
      setAllPosts(data);
      cachedPosts = data;
      cacheTimestamp = Date.now();
    } catch (error) {
      console.error("刷新失败:", error);
      toast({
        title: "刷新失败",
        variant: "destructive"
      });
    } finally {
      setIsRefreshing(false);
      setPullDistance(0);
    }
  };

  // 下拉刷新处理
  const handleTouchStart = (e: React.TouchEvent) => {
    if (containerRef.current && containerRef.current.scrollTop === 0) {
      setPullStartY(e.touches[0].clientY);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (pullStartY > 0 && containerRef.current && containerRef.current.scrollTop === 0) {
      const distance = e.touches[0].clientY - pullStartY;
      if (distance > 0) {
        setPullDistance(Math.min(distance, 100));
      }
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance > 60) {
      handleRefresh();
    } else {
      setPullDistance(0);
    }
    setPullStartY(0);
  };

  const handleCreatePost = async () => {
    console.log("handleCreatePost被调用");
    
    if (!newPost.title.trim()) {
      console.log("标题为空");
      toast({
        title: "标题不能为空",
        description: "请输入帖子标题",
        variant: "destructive"
      });
      return;
    }

    // 敏感词检测
    if (containsSensitiveWords(newPost.title)) {
      const sensitiveWords = findSensitiveWords(newPost.title);
      toast({
        title: "标题包含敏感词",
        description: `请修改标题，检测到敏感词：${sensitiveWords.join('、')}`,
        variant: "destructive"
      });
      return;
    }

    if (newPost.content && containsSensitiveWords(newPost.content)) {
      const sensitiveWords = findSensitiveWords(newPost.content);
      toast({
        title: "内容包含敏感词",
        description: `请修改内容，检测到敏感词：${sensitiveWords.join('、')}`,
        variant: "destructive"
      });
      return;
    }

    if (!user?.id) {
      console.log("用户未登录");
      toast({
        title: "请先登录",
        variant: "destructive"
      });
      return;
    }

    try {
      // 转换LaTeX格式
      const convertedContent = newPost.content ? latexToText(newPost.content) : "";
      const convertedAnswer = newPost.answer ? latexToText(newPost.answer) : "";
      const convertedSolution = newPost.solution ? latexToText(newPost.solution) : "";

      console.log("准备发帖，数据:", {
        user_id: user.id,
        title: newPost.title,
        content: convertedContent || null,
        answer: convertedAnswer || null,
        solution: convertedSolution || null,
        images: newPost.images.length > 0 ? newPost.images : null,
        tags: newPost.tags.length > 0 ? newPost.tags : null
      });

      const result = await forumApi.createPost({
        user_id: user.id,
        title: newPost.title,
        content: convertedContent || null,
        answer: convertedAnswer || null,
        solution: convertedSolution || null,
        images: newPost.images.length > 0 ? newPost.images : null,
        tags: newPost.tags.length > 0 ? newPost.tags : null
      });

      console.log("发帖成功，返回数据:", result);

      toast({
        title: "发帖成功"
      });

      setNewPost({ title: "", content: "", answer: "", solution: "", images: [], tags: [] });
      setCustomTag("");
      setIsDialogOpen(false);
      
      // 清除缓存并重新加载
      cachedPosts = null;
      cacheTimestamp = 0;
      loadPosts();
    } catch (error) {
      console.error("发帖失败，错误详情:", error);
      toast({
        title: "发帖失败",
        description: error instanceof Error ? error.message : "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleAddTag = () => {
    const trimmedTag = customTag.trim();
    if (trimmedTag && !newPost.tags.includes(trimmedTag)) {
      setNewPost({ ...newPost, tags: [...newPost.tags, trimmedTag] });
      setCustomTag("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setNewPost({ ...newPost, tags: newPost.tags.filter(tag => tag !== tagToRemove) });
  };

  return (
    <div 
      ref={containerRef}
      className="container mx-auto px-4 py-8 max-w-5xl overflow-y-auto"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* 下拉刷新提示 */}
      {pullDistance > 0 && (
        <div 
          className="flex items-center justify-center py-2 text-sm text-muted-foreground transition-all"
          style={{ transform: `translateY(${pullDistance}px)` }}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${pullDistance > 60 ? 'animate-spin' : ''}`} />
          {pullDistance > 60 ? '释放刷新' : '下拉刷新'}
        </div>
      )}
      
      {/* 核心操作按钮布局 */}
      <div className="flex items-center justify-between mb-6">
        {/* 左侧：发帖 + 刷新按钮 */}
        <div className="flex gap-2">
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            console.log("Dialog状态变化:", open);
            setIsDialogOpen(open);
            // 当Dialog关闭时，重置表单
            if (!open) {
              setNewPost({ title: "", content: "", answer: "", solution: "", images: [], tags: [] });
              setCustomTag("");
            }
          }}>
            <DialogTrigger asChild>
              <Button onClick={() => console.log("点击发帖按钮")}>
                <Plus className="mr-2 h-4 w-4" />
                发帖
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>发布新帖</DialogTitle>
              </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">
                  标题 <span className="text-destructive">*</span>
                </label>
                <Input
                  placeholder="请输入标题"
                  value={newPost.title}
                  onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">
                  内容 <span className="text-muted-foreground text-xs">(可选)</span>
                </label>
                <Textarea
                  ref={contentTextareaRef}
                  placeholder="请输入内容"
                  value={newPost.content}
                  onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
                  className="min-h-[100px]"
                />
                <div className="mt-2">
                  <EmojiPicker onEmojiSelect={insertEmojiToContent} />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">
                  答案 <span className="text-muted-foreground text-xs">(可选)</span>
                </label>
                <Textarea
                  placeholder="输入题目答案..."
                  value={newPost.answer}
                  onChange={(e) => setNewPost({ ...newPost, answer: e.target.value })}
                  className="min-h-[80px]"
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">
                  解题过程 <span className="text-muted-foreground text-xs">(可选)</span>
                </label>
                <Textarea
                  placeholder="详细描述解题步骤和思路..."
                  value={newPost.solution}
                  onChange={(e) => setNewPost({ ...newPost, solution: e.target.value })}
                  className="min-h-[120px]"
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">图片（可选）</label>
                <p className="text-xs text-muted-foreground mb-2">
                  输入图片URL，每行一个，最多3张
                </p>
                <Textarea
                  placeholder="https://example.com/image1.jpg&#10;https://example.com/image2.jpg"
                  value={newPost.images.join('\n')}
                  onChange={(e) => {
                    const urls = e.target.value.split('\n').filter(url => url.trim()).slice(0, 3);
                    setNewPost({ ...newPost, images: urls });
                  }}
                  className="min-h-[80px]"
                />
                {newPost.images.length > 0 && (
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {newPost.images.map((url, idx) => (
                      <div key={idx} className="relative aspect-square border rounded overflow-hidden">
                        <img
                          src={url}
                          alt={`预览 ${idx + 1}`}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Crect fill="%23ddd" width="100" height="100"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dy=".3em" fill="%23999"%3E无效图片%3C/text%3E%3C/svg%3E';
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">标签（可选）</label>
                <div className="flex gap-2 mb-2">
                  <Input
                    placeholder="输入自定义标签"
                    value={customTag}
                    onChange={(e) => setCustomTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddTag}
                    disabled={!customTag.trim()}
                  >
                    添加
                  </Button>
                </div>
                {newPost.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {newPost.tags.map((tag, index) => (
                      <span
                        key={index}
                        className="px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-xs font-medium inline-flex items-center"
                      >
                        {tag}
                        <button
                          onClick={() => handleRemoveTag(tag)}
                          className="ml-1 hover:text-destructive"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <Button onClick={handleCreatePost} className="w-full">
                发布
              </Button>
            </div>
            </DialogContent>
          </Dialog>
          
          <Button
            variant="outline"
            size="icon"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        
        {/* 右侧：搜索按钮 */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate('/forum/search-results')}
          className="shrink-0"
        >
          <Search className="h-4 w-4" />
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-3/4 mb-2" />
                <div className="flex items-center gap-4">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-16" />
                </div>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : displayedPosts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <MessageSquare className="h-16 w-16 mx-auto mb-4 opacity-20" />
            <p className="text-muted-foreground">还没有帖子，快来发布第一个吧！</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {displayedPosts.map((post) => (
            <Card
              key={post.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate(`/forum/${post.id}`)}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle className="text-xl flex-1">{post.title}</CardTitle>
                </div>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div 
                    className="flex items-center gap-2 cursor-pointer hover:text-primary transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/user/${post.user_id}`);
                    }}
                  >
                    <Avatar className="w-6 h-6">
                      <AvatarImage src={post.profile?.avatar_url || undefined} />
                      <AvatarFallback className="text-xs">
                        {post.profile?.nickname?.[0] || '用'}
                      </AvatarFallback>
                    </Avatar>
                    <span>{post.profile?.nickname || (post.profile?.email ? post.profile.email.replace(/@miaoda\.com$/, '') : '匿名用户')}</span>
                  </div>
                  <span>{format(new Date(post.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })}</span>
                  <span className="flex items-center gap-1">
                    <Eye className="h-4 w-4" />
                    {post.view_count}
                  </span>
                  <span className="flex items-center gap-1">
                    <ThumbsUp className="h-4 w-4" />
                    {post.like_count || 0}
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="h-4 w-4" />
                    {post.comment_count || 0}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                {post.content && (
                  <div className="text-muted-foreground line-clamp-2 mb-3">
                    <ReactMarkdown
                      remarkPlugins={[remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                    >
                      {post.content}
                    </ReactMarkdown>
                  </div>
                )}
                {post.tags && post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {post.tags.map((tag, idx) => (
                      <TagBadge key={idx} tag={tag} size="sm" />
                    ))}
                  </div>
                )}
                {post.images && post.images.length > 0 && (
                  <div className="flex gap-2 mt-2">
                    {post.images.slice(0, 3).map((imageUrl, idx) => (
                      <LazyImage
                        key={idx}
                        src={imageUrl}
                        alt={`预览 ${idx + 1}`}
                        className="w-20 h-20 border rounded"
                        aspectRatio="1/1"
                      />
                    ))}
                    {post.images.length > 3 && (
                      <div className="flex items-center justify-center w-20 h-20 border rounded bg-muted text-muted-foreground text-sm">
                        +{post.images.length - 3}
                      </div>
                    )}
                  </div>
                )}
                {/* 帖子ID显示在左下角 */}
                <div className="mt-3 pt-3 border-t">
                  <span className="text-xs text-muted-foreground">
                    ID: #{post.post_id}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
          
          {/* 无限滚动加载指示器 */}
          {hasMore && (
            <div ref={loadMoreRef} className="py-8 flex justify-center">
              {isLoadingMore && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>加载更多...</span>
                </div>
              )}
            </div>
          )}
          
          {!hasMore && displayedPosts.length > 0 && (
            <div className="py-8 text-center text-muted-foreground text-sm">
              已加载全部帖子
            </div>
          )}
        </div>
      )}
    </div>
  );
}
