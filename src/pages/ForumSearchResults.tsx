import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "@/hooks/use-toast";
import { MessageSquare, Eye, Search, X, ArrowLeft, ThumbsUp, Users } from "lucide-react";
import { forumApi } from "@/db/api";
import { latexToText } from "@/lib/latex-utils";
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import type { ForumPostWithProfile } from "@/types/types";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { LazyImage } from "@/components/common/LazyImage";
import TagBadge from "@/components/common/TagBadge";

const INITIAL_LOAD_COUNT = 10;
const LOAD_MORE_COUNT = 10;

export default function ForumSearchResults() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [allResults, setAllResults] = useState<ForumPostWithProfile[]>([]);
  const [displayedResults, setDisplayedResults] = useState<ForumPostWithProfile[]>([]);
  const [displayCount, setDisplayCount] = useState(INITIAL_LOAD_COUNT);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // 更新显示的结果列表
  useEffect(() => {
    setDisplayedResults(allResults.slice(0, displayCount));
  }, [allResults, displayCount]);

  // 无限滚动：加载更多
  const handleLoadMore = () => {
    if (isLoadingMore || displayCount >= allResults.length) return;
    
    setIsLoadingMore(true);
    setTimeout(() => {
      setDisplayCount(prev => prev + LOAD_MORE_COUNT);
      setIsLoadingMore(false);
    }, 300);
  };

  // 无限滚动Hook
  useInfiniteScroll({
    onLoadMore: handleLoadMore,
    hasMore: displayCount < allResults.length,
    isLoading: isLoadingMore
  });

  // 执行搜索
  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      toast({
        title: "请输入搜索关键词",
        variant: "destructive"
      });
      return;
    }

    setIsSearching(true);
    setDisplayCount(INITIAL_LOAD_COUNT);
    
    try {
      const posts = await forumApi.getPosts(100, 0); // 获取更多帖子用于搜索
      const searchLower = searchTerm.toLowerCase().trim();
      
      // 检查是否是ID搜索（格式：#数字 或 纯数字）
      const isIdSearch = /^#?\d+$/.test(searchLower);
      const searchId = isIdSearch ? searchLower.replace('#', '') : null;
      
      const filtered = posts.filter(post => {
        // 如果是ID搜索，优先匹配post_id
        if (searchId && post.post_id?.toString() === searchId) {
          return true;
        }
        
        // 否则进行常规搜索（包括标签的模糊查询）
        return post.title.toLowerCase().includes(searchLower) ||
               post.content?.toLowerCase().includes(searchLower) ||
               post.profile?.nickname?.toLowerCase().includes(searchLower) ||
               post.post_id?.toString().includes(searchLower) ||
               post.tags?.some(tag => tag.toLowerCase().includes(searchLower));
      });
      
      setAllResults(filtered);
      
      // 如果是ID搜索且找到结果，显示提示
      if (searchId && filtered.length > 0) {
        toast({
          title: "找到帖子",
          description: `通过ID #${searchId} 找到 ${filtered.length} 个帖子`
        });
      }
    } catch (error) {
      console.error("搜索失败:", error);
      toast({
        title: "搜索失败",
        description: "无法搜索帖子",
        variant: "destructive"
      });
    } finally {
      setIsSearching(false);
    }
  };

  // 清除搜索
  const handleClearSearch = () => {
    setSearchTerm("");
    setAllResults([]);
    setDisplayCount(INITIAL_LOAD_COUNT);
  };

  // 初始搜索（如果URL中有查询参数）
  useEffect(() => {
    const query = searchParams.get('q');
    if (query) {
      handleSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* 半透明返回按钮 */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigate(-1)}
        className="fixed top-20 left-4 z-50 bg-background/80 backdrop-blur-sm hover:bg-background/90 shadow-lg"
      >
        <ArrowLeft className="h-5 w-5" />
      </Button>

      {/* 搜索框 */}
      <div className="mb-6 mt-12">
        <h1 className="text-2xl font-bold mb-4">搜索论坛</h1>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索帖子标题、内容、作者或输入帖子ID（如：#123）..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="pl-10"
              autoFocus
            />
          </div>
          <Button
            onClick={handleSearch}
            disabled={isSearching}
          >
            {isSearching ? "搜索中..." : "搜索"}
          </Button>
          {searchTerm && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleClearSearch}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        
        {/* 搜索用户入口 */}
        <div className="mt-3 flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/users/search')}
          >
            <Users className="h-4 w-4 mr-2" />
            搜索用户
          </Button>
        </div>
        
        {searchTerm && !isSearching && (
          <p className="text-sm text-muted-foreground mt-2">
            搜索结果：共 {allResults.length} 个帖子
          </p>
        )}
      </div>

      {/* 搜索结果 */}
      {isSearching ? (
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
      ) : displayedResults.length > 0 ? (
        <>
          <div className="space-y-4">
            {displayedResults.map((post) => (
              <Card 
                key={post.id} 
                className="hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => navigate(`/forum/${post.id}`)}
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-xl mb-2 line-clamp-2">
                        {post.title}
                      </CardTitle>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-6 w-6">
                            <AvatarImage src={post.profile?.avatar_url || undefined} />
                            <AvatarFallback>
                              {post.profile?.nickname?.charAt(0) || 'U'}
                            </AvatarFallback>
                          </Avatar>
                          <span>{post.profile?.nickname || '匿名用户'}</span>
                        </div>
                        <span>{format(new Date(post.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })}</span>
                        <div className="flex items-center gap-1">
                          <Eye className="h-4 w-4" />
                          <span>{post.view_count || 0}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <ThumbsUp className="h-4 w-4" />
                          <span>{post.like_count || 0}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <MessageSquare className="h-4 w-4" />
                          <span>{post.comment_count || 0}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {post.images && post.images.length > 0 && (
                    <div className="mb-4 grid grid-cols-3 gap-2">
                      {post.images.slice(0, 3).map((img, idx) => (
                        <LazyImage
                          key={idx}
                          src={img}
                          alt={`图片 ${idx + 1}`}
                          className="w-full h-32 object-cover rounded-md"
                        />
                      ))}
                    </div>
                  )}
                  {post.content && (
                    <div className="text-muted-foreground line-clamp-3 mb-3">
                      <ReactMarkdown
                        remarkPlugins={[remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {latexToText(post.content)}
                      </ReactMarkdown>
                    </div>
                  )}
                  {post.tags && post.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {post.tags.map((tag, index) => (
                        <TagBadge key={index} tag={tag} size="sm" />
                      ))}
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
          </div>
          
          {/* 加载更多指示器 */}
          {isLoadingMore && (
            <div className="flex justify-center py-4">
              <div className="text-sm text-muted-foreground">加载中...</div>
            </div>
          )}
          
          {/* 无限滚动触发器 */}
          {displayCount < allResults.length && !isLoadingMore && (
            <div className="h-20" />
          )}
          
          {displayCount >= allResults.length && allResults.length > 0 && (
            <div className="text-center py-8 text-muted-foreground">
              已显示全部 {allResults.length} 个结果
            </div>
          )}
        </>
      ) : searchTerm && !isSearching ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">未找到相关帖子</p>
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-muted-foreground">请输入关键词开始搜索</p>
        </div>
      )}
    </div>
  );
}
