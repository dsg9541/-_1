import { useState, useEffect, ReactNode } from 'react';
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll';
import { Loader2 } from 'lucide-react';

interface InfiniteScrollListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  initialCount?: number;
  loadMoreCount?: number;
  loadingComponent?: ReactNode;
  emptyComponent?: ReactNode;
  endMessage?: string;
  className?: string;
}

/**
 * 通用无限滚动列表组件
 * 支持分批加载和渐进式内容渲染
 */
export function InfiniteScrollList<T>({
  items,
  renderItem,
  initialCount = 10,
  loadMoreCount = 10,
  loadingComponent,
  emptyComponent,
  endMessage = '已加载全部内容',
  className = 'space-y-4'
}: InfiniteScrollListProps<T>) {
  const [displayCount, setDisplayCount] = useState(initialCount);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // 重置显示数量当items改变时
  useEffect(() => {
    setDisplayCount(initialCount);
  }, [items.length, initialCount]);

  const displayedItems = items.slice(0, displayCount);
  const hasMore = displayCount < items.length;

  const handleLoadMore = () => {
    if (isLoadingMore) return;
    
    setIsLoadingMore(true);
    setTimeout(() => {
      setDisplayCount(prev => Math.min(prev + loadMoreCount, items.length));
      setIsLoadingMore(false);
    }, 300);
  };

  const { loadMoreRef } = useInfiniteScroll({
    onLoadMore: handleLoadMore,
    hasMore,
    isLoading: isLoadingMore
  });

  if (items.length === 0 && emptyComponent) {
    return <>{emptyComponent}</>;
  }

  return (
    <div className={className}>
      {displayedItems.map((item, index) => renderItem(item, index))}
      
      {/* 无限滚动加载指示器 */}
      {hasMore && (
        <div ref={loadMoreRef} className="py-8 flex justify-center">
          {isLoadingMore && (
            loadingComponent || (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>加载更多...</span>
              </div>
            )
          )}
        </div>
      )}
      
      {!hasMore && items.length > 0 && (
        <div className="py-8 text-center text-muted-foreground text-sm">
          {endMessage}
        </div>
      )}
    </div>
  );
}
