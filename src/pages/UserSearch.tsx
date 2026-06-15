import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, ArrowLeft, Loader2 } from "lucide-react";
import UserSearchCard from "@/components/common/UserSearchCard";
import { profileApi } from "@/db/api";
import { useToast } from "@/hooks/use-toast";
import type { Profile } from "@/types/types";

/**
 * 用户搜索页面
 * 
 * 功能：
 * 1. 根据用户ID或昵称进行模糊搜索
 * 2. 显示搜索结果列表
 * 3. 支持URL参数传递搜索关键词
 */
export default function UserSearch() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // 初始加载时如果有搜索参数，自动执行搜索
  useEffect(() => {
    const query = searchParams.get('q');
    if (query) {
      setSearchTerm(query);
      performSearch(query);
    }
  }, []);

  // 执行搜索
  const performSearch = async (term: string) => {
    const trimmedTerm = term.trim();
    
    if (!trimmedTerm) {
      toast({
        title: "请输入搜索内容",
        variant: "destructive"
      });
      return;
    }

    setIsSearching(true);
    setHasSearched(true);

    try {
      const results = await profileApi.searchUsers(trimmedTerm);
      setSearchResults(results);
      
      // 更新URL参数
      setSearchParams({ q: trimmedTerm });

      if (results.length === 0) {
        toast({
          title: "未找到用户",
          description: "请尝试其他搜索关键词"
        });
      } else {
        toast({
          title: `找到 ${results.length} 个用户`
        });
      }
    } catch (error) {
      console.error("搜索失败:", error);
      toast({
        title: "搜索失败",
        description: error instanceof Error ? error.message : "请稍后重试",
        variant: "destructive"
      });
    } finally {
      setIsSearching(false);
    }
  };

  // 处理搜索按钮点击
  const handleSearch = () => {
    performSearch(searchTerm);
  };

  // 处理回车键搜索
  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  // 返回上一页
  const handleBack = () => {
    navigate(-1);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* 顶部搜索栏 */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
        <div className="container max-w-4xl mx-auto p-4">
          <div className="flex items-center gap-3">
            {/* 返回按钮 */}
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              className="shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>

            {/* 搜索输入框 */}
            <div className="flex-1 flex gap-2">
              <Input
                type="text"
                placeholder="搜索用户昵称或ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyPress={handleKeyPress}
                className="flex-1"
                disabled={isSearching}
              />
              <Button
                onClick={handleSearch}
                disabled={isSearching || !searchTerm.trim()}
              >
                {isSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span className="ml-2">搜索</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 搜索结果 */}
      <div className="container max-w-4xl mx-auto p-4">
        {isSearching && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <span className="ml-3 text-muted-foreground">搜索中...</span>
          </div>
        )}

        {!isSearching && hasSearched && searchResults.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">未找到匹配的用户</p>
            <p className="text-sm text-muted-foreground mt-2">
              请尝试使用其他关键词搜索
            </p>
          </div>
        )}

        {!isSearching && searchResults.length > 0 && (
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground mb-4">
              找到 {searchResults.length} 个用户
            </div>
            {searchResults.map((user) => (
              <UserSearchCard
                key={user.id}
                user={user}
                onFollowChange={() => {
                  // 关注状态改变后可以选择刷新列表
                  // 这里暂时不做处理，因为UserSearchCard内部已经处理了状态更新
                }}
              />
            ))}
          </div>
        )}

        {!isSearching && !hasSearched && (
          <div className="text-center py-12">
            <Search className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground text-lg">搜索用户</p>
            <p className="text-sm text-muted-foreground mt-2">
              输入用户昵称或ID进行搜索
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
