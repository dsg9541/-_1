import { useState, useCallback } from 'react';

interface UsePaginationOptions<T> {
  initialData?: T[];
  pageSize?: number;
}

interface UsePaginationReturn<T> {
  // 当前显示的数据
  displayedData: T[];
  // 是否正在加载更多
  isLoadingMore: boolean;
  // 是否还有更多数据
  hasMore: boolean;
  // 加载更多
  loadMore: () => void;
  // 设置全部数据
  setAllData: (data: T[]) => void;
  // 重置
  reset: () => void;
  // 当前显示数量
  displayCount: number;
}

/**
 * 分页加载Hook
 * 用于前端分页展示，初始显示10条，滚动到底部时加载更多
 */
export function usePagination<T>({
  initialData = [],
  pageSize = 10
}: UsePaginationOptions<T> = {}): UsePaginationReturn<T> {
  const [allData, setAllData] = useState<T[]>(initialData);
  const [displayCount, setDisplayCount] = useState(pageSize);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const displayedData = allData.slice(0, displayCount);
  const hasMore = displayCount < allData.length;

  const loadMore = useCallback(() => {
    if (isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);
    // 模拟加载延迟，提供更好的用户体验
    setTimeout(() => {
      setDisplayCount(prev => Math.min(prev + pageSize, allData.length));
      setIsLoadingMore(false);
    }, 300);
  }, [isLoadingMore, hasMore, pageSize, allData.length]);

  const reset = useCallback(() => {
    setDisplayCount(pageSize);
    setIsLoadingMore(false);
  }, [pageSize]);

  return {
    displayedData,
    isLoadingMore,
    hasMore,
    loadMore,
    setAllData,
    reset,
    displayCount
  };
}
