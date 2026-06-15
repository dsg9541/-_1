import { useNavigate } from "react-router-dom";

interface TagBadgeProps {
  tag: string;
  size?: "sm" | "md";
  className?: string;
}

/**
 * 统一的标签组件
 * 点击标签会跳转到论坛搜索页面并搜索该标签
 */
export default function TagBadge({ tag, size = "md", className = "" }: TagBadgeProps) {
  const navigate = useNavigate();

  const handleClick = () => {
    // 跳转到论坛搜索结果页面并传递搜索关键词
    navigate(`/forum/search-results?q=${encodeURIComponent(tag)}`);
  };

  const sizeClasses = size === "sm" 
    ? "px-2 py-0.5 text-xs" 
    : "px-3 py-1 text-sm";

  return (
    <span
      onClick={handleClick}
      className={`${sizeClasses} bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full font-medium cursor-pointer hover:bg-blue-200 dark:hover:bg-blue-800/40 transition-colors ${className}`}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
    >
      {tag}
    </span>
  );
}
