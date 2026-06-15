import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "miaoda-auth-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { usePagination } from "@/hooks/usePagination";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { History, Star, BookX, Trash2, X, FolderPlus, Edit2, Calendar, Filter, Share2 } from "lucide-react";
import { questionApi, favoriteApi, favoriteFolderApi, wrongQuestionApi, wrongQuestionFolderApi, forumApi, profileApi } from "@/db/api";
import type { Question, FavoriteFolder, WrongQuestionFolder } from "@/types/types";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { zhCN } from "date-fns/locale";
import ReactMarkdown from 'react-markdown';
import { latexToText } from "@/lib/latex-utils";
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import FavoriteFolderSelector from "@/components/common/FavoriteFolderSelector";
import WrongQuestionFolderSelector from "@/components/common/WrongQuestionFolderSelector";
import HierarchicalTagSelector, { type TagFilters } from "@/components/common/HierarchicalTagSelector";
import QuoteQuestionDialog from "@/components/forum/QuoteQuestionDialog";
import TagBadge from "@/components/common/TagBadge";

// 数据缓存
let cachedHistory: Question[] | null = null;
let cachedFavorites: Question[] | null = null;
let cachedFavoritesWithFolders: Array<{ question: Question; folder_ids: string[] }> | null = null;
let cachedWrong: Question[] | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5分钟缓存，提高性能

// 导出清除缓存的函数，供其他页面调用
export function clearLearningCache() {
  cachedHistory = null;
  cachedFavorites = null;
  cachedFavoritesWithFolders = null;
  cachedWrong = null;
  cacheTimestamp = 0;
}

export default function Learning() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [historyQuestions, setHistoryQuestions] = useState<Question[]>(cachedHistory || []);
  const [favoriteQuestions, setFavoriteQuestions] = useState<Question[]>(cachedFavorites || []);
  const [favoritesWithFolders, setFavoritesWithFolders] = useState<Array<{ question: Question; folder_ids: string[] }>>(cachedFavoritesWithFolders || []);
  const [wrongQuestions, setWrongQuestions] = useState<Question[]>(cachedWrong || []);
  const [wrongQuestionsWithFolders, setWrongQuestionsWithFolders] = useState<Array<{ question: Question; folder_ids: string[] }>>([]);
  const [isLoading, setIsLoading] = useState(!cachedHistory);
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  const [isDialogClosing, setIsDialogClosing] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [questionToDelete, setQuestionToDelete] = useState<{ id: string; type: 'history' | 'favorite' | 'wrong' } | null>(null);
  const [selectedKnowledgeType, setSelectedKnowledgeType] = useState<string | null>(null);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [batchDeleteDialogOpen, setBatchDeleteDialogOpen] = useState(false);
  
  // 多思路切换状态
  const [currentSolutionIndex, setCurrentSolutionIndex] = useState(0);
  const [enableMultiSolutions, setEnableMultiSolutions] = useState(true);
  
  // 收藏夹相关状态
  const [favoriteFolders, setFavoriteFolders] = useState<FavoriteFolder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>("default");
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FavoriteFolder | null>(null);
  const [folderName, setFolderName] = useState("");
  const [showFolderSelector, setShowFolderSelector] = useState(false);
  const [questionToFavorite, setQuestionToFavorite] = useState<string | null>(null);
  
  // 错题夹相关状态
  const [wrongQuestionFolders, setWrongQuestionFolders] = useState<WrongQuestionFolder[]>([]);
  const [selectedWrongFolderId, setSelectedWrongFolderId] = useState<string>("all");
  const [wrongFolderDialogOpen, setWrongFolderDialogOpen] = useState(false);
  const [editingWrongFolder, setEditingWrongFolder] = useState<WrongQuestionFolder | null>(null);
  const [wrongFolderName, setWrongFolderName] = useState("");
  const [showWrongQuestionFolderSelector, setShowWrongQuestionFolderSelector] = useState(false);
  const [questionToWrong, setQuestionToWrong] = useState<string | null>(null);
  
  // 时间筛选状态
  const [timeFilter, setTimeFilter] = useState<string>("all");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  
  // 分层标签筛选状态 - 为每个标签页独立管理
  const [tagFilters, setTagFilters] = useState<TagFilters>({
    gradeTags: [],
    knowledgeTypeTags: [],
    questionTypeTags: [],
    difficultyStars: []
  });
  const [showTagFilterHistory, setShowTagFilterHistory] = useState(false);
  const [showTagFilterFavorite, setShowTagFilterFavorite] = useState(false);
  const [showTagFilterWrong, setShowTagFilterWrong] = useState(false);

  // 分享到论坛相关状态
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [questionToShare, setQuestionToShare] = useState<Question | null>(null);

  // 从URL参数读取标签过滤器
  useEffect(() => {
    const knowledgeParam = searchParams.get('knowledge');
    const knowledgeTypeTagParam = searchParams.get('knowledgeTypeTag');
    
    if (knowledgeParam) {
      setSelectedKnowledgeType(knowledgeParam);
      searchParams.delete('knowledge');
      setSearchParams(searchParams, { replace: true });
    }
    
    if (knowledgeTypeTagParam) {
      // 使用新的标签筛选系统
      setTagFilters(prev => ({
        ...prev,
        knowledgeTypeTags: [knowledgeTypeTagParam]
      }));
      setShowTagFilterHistory(true);
      // 清除URL参数
      searchParams.delete('knowledgeTypeTag');
      setSearchParams(searchParams, { replace: true });
    }
  }, []);

  useEffect(() => {
    if (user?.id) {
      loadAllData();
      loadUserSettings();
    }
  }, [user]);

  const loadUserSettings = async () => {
    if (!user?.id) return;
    try {
      const profile = await profileApi.getProfile(user.id);
      setEnableMultiSolutions(profile?.enable_multi_solutions ?? true);
    } catch (error) {
      console.error("加载用户设置失败:", error);
    }
  };

  const loadAllData = async () => {
    if (!user?.id) return;
    
    try {
      // 检查缓存是否有效
      const now = Date.now();
      if (cachedHistory && (now - cacheTimestamp) < CACHE_DURATION) {
        setHistoryQuestions(cachedHistory);
        setFavoriteQuestions(cachedFavorites || []);
        setFavoritesWithFolders(cachedFavoritesWithFolders || []);
        setWrongQuestions(cachedWrong || []);
        setIsLoading(false);
        // 仍然加载收藏夹和错题夹列表（不缓存）
        loadFavoriteFolders();
        loadWrongQuestionFolders();
        return;
      }

      setIsLoading(true);
      const [history, favorites, favoritesWithFolderInfo, wrongs, wrongsWithFolderInfo, folders, wrongFolders] = await Promise.all([
        questionApi.getQuestions(user.id),
        favoriteApi.getFavorites(user.id),
        favoriteApi.getFavoritesWithFolders(user.id),
        wrongQuestionApi.getWrongQuestions(user.id),
        wrongQuestionApi.getWrongQuestionsWithFolders(user.id),
        favoriteFolderApi.getFolders(user.id),
        wrongQuestionFolderApi.getFolders(user.id)
      ]);
      
      setHistoryQuestions(history);
      setFavoriteQuestions(favorites);
      setFavoritesWithFolders(favoritesWithFolderInfo);
      setWrongQuestions(wrongs);
      setWrongQuestionsWithFolders(wrongsWithFolderInfo);
      setFavoriteFolders(folders);
      setWrongQuestionFolders(wrongFolders);
      
      // 更新缓存
      cachedHistory = history;
      cachedFavorites = favorites;
      cachedFavoritesWithFolders = favoritesWithFolderInfo;
      cachedWrong = wrongs;
      cacheTimestamp = now;
    } catch (error) {
      console.error("加载数据失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载学习记录",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadFavoriteFolders = async () => {
    if (!user?.id) return;
    try {
      const folders = await favoriteFolderApi.getFolders(user.id);
      setFavoriteFolders(folders);
    } catch (error) {
      console.error("加载收藏夹失败:", error);
    }
  };

  const loadWrongQuestionFolders = async () => {
    if (!user?.id) return;
    try {
      const folders = await wrongQuestionFolderApi.getFolders(user.id);
      setWrongQuestionFolders(folders);
    } catch (error) {
      console.error("加载错题夹失败:", error);
    }
  };

  const handleCreateFolder = () => {
    setEditingFolder(null);
    setFolderName("");
    setFolderDialogOpen(true);
  };

  const handleEditFolder = (folder: FavoriteFolder) => {
    setEditingFolder(folder);
    setFolderName(folder.name);
    setFolderDialogOpen(true);
  };

  const handleSaveFolder = async () => {
    if (!user?.id || !folderName.trim()) return;

    try {
      if (editingFolder) {
        await favoriteFolderApi.updateFolder(editingFolder.id, folderName.trim());
        toast({ title: "收藏夹已更新" });
      } else {
        await favoriteFolderApi.createFolder(user.id, folderName.trim());
        toast({ title: "收藏夹已创建" });
      }
      
      await loadFavoriteFolders();
      setFolderDialogOpen(false);
      setFolderName("");
      setEditingFolder(null);
    } catch (error) {
      toast({
        title: "操作失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    if (!user?.id) return;

    try {
      await favoriteFolderApi.deleteFolder(folderId);
      toast({ title: "收藏夹已删除" });
      await loadFavoriteFolders();
      if (selectedFolderId === folderId) {
        setSelectedFolderId("all");
      }
    } catch (error) {
      toast({
        title: "删除失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  // 错题夹管理函数
  const handleCreateWrongFolder = () => {
    setEditingWrongFolder(null);
    setWrongFolderName("");
    setWrongFolderDialogOpen(true);
  };

  const handleEditWrongFolder = (folder: WrongQuestionFolder) => {
    setEditingWrongFolder(folder);
    setWrongFolderName(folder.name);
    setWrongFolderDialogOpen(true);
  };

  const handleSaveWrongFolder = async () => {
    if (!user?.id || !wrongFolderName.trim()) return;

    try {
      if (editingWrongFolder) {
        await wrongQuestionFolderApi.updateFolder(editingWrongFolder.id, wrongFolderName.trim());
        toast({ title: "错题夹已更新" });
      } else {
        await wrongQuestionFolderApi.createFolder(user.id, wrongFolderName.trim());
        toast({ title: "错题夹已创建" });
      }
      
      await loadWrongQuestionFolders();
      setWrongFolderDialogOpen(false);
      setWrongFolderName("");
      setEditingWrongFolder(null);
    } catch (error) {
      toast({
        title: "操作失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleDeleteWrongFolder = async (folderId: string) => {
    if (!user?.id) return;

    try {
      await wrongQuestionFolderApi.deleteFolder(folderId);
      toast({ title: "错题夹已删除" });
      await loadWrongQuestionFolders();
      if (selectedWrongFolderId === folderId) {
        setSelectedWrongFolderId("all");
      }
    } catch (error) {
      toast({
        title: "删除失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const parseAnswer = (fullAnswer: string): { answer: string; process: string } => {
    const answerPatterns = [
      /(?:最终答案|答案|ANSWER)[：:]\s*([^\n]+)/i,
      /(?:^|\n)答案[：:]\s*([^\n]+)/i,
      /(?:^|\n)最终答案[：:]\s*([^\n]+)/i
    ];
    
    let answer = '';
    let answerIndex = -1;
    
    for (const pattern of answerPatterns) {
      const match = fullAnswer.match(pattern);
      if (match) {
        answer = match[1].trim();
        answerIndex = match.index || 0;
        break;
      }
    }
    
    let process = '';
    
    if (answer && answerIndex > 0) {
      const beforeAnswer = fullAnswer.substring(0, answerIndex).trim();
      if (beforeAnswer) {
        process = beforeAnswer;
      }
    }
    
    if (!process) {
      process = fullAnswer;
    }
    
    return {
      answer: answer || '请查看解题过程',
      process: process || fullAnswer
    };
  };

  const handleDeleteConfirm = () => {
    if (!questionToDelete) return;

    const { id, type } = questionToDelete;

    if (type === 'history') {
      handleDeleteHistory(id);
    } else if (type === 'favorite') {
      handleRemoveFavorite(id);
    } else if (type === 'wrong') {
      handleRemoveWrongQuestion(id);
    }

    setDeleteDialogOpen(false);
    setQuestionToDelete(null);
  };

  const handleDeleteHistory = async (questionId: string) => {
    try {
      await questionApi.deleteQuestion(questionId);
      // 只删除历史记录，不影响收藏夹和错题本
      setHistoryQuestions(prev => prev.filter(q => q.id !== questionId));
      toast({
        title: "删除成功"
      });
    } catch (error) {
      toast({
        title: "删除失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleRemoveFavorite = async (questionId: string) => {
    if (!user?.id) return;

    try {
      await favoriteApi.removeFavorite(user.id, questionId);
      // 本地更新状态
      setFavoriteQuestions(prev => prev.filter(q => q.id !== questionId));
      toast({
        title: "已取消收藏"
      });
    } catch (error) {
      toast({
        title: "操作失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleRemoveWrongQuestion = async (questionId: string) => {
    if (!user?.id) return;

    try {
      await wrongQuestionApi.removeWrongQuestion(user.id, questionId);
      // 本地更新状态
      setWrongQuestions(prev => prev.filter(q => q.id !== questionId));
      setWrongQuestionsWithFolders(prev => prev.filter(w => w.question.id !== questionId));
      toast({
        title: "已移除"
      });
    } catch (error) {
      toast({
        title: "操作失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleAddToFavorites = async (questionId: string) => {
    if (!user?.id) return;

    // 检查是否已收藏
    const alreadyFavorite = favoriteQuestions.some(q => q.id === questionId);
    
    if (alreadyFavorite) {
      // 已收藏，执行取消收藏
      try {
        await favoriteApi.removeFavorite(user.id, questionId);
        // 本地更新状态
        setFavoriteQuestions(prev => prev.filter(q => q.id !== questionId));
        setFavoritesWithFolders(prev => prev.filter(item => item.question.id !== questionId));
        // 清除缓存
        clearLearningCache();
        toast({
          title: "已取消收藏"
        });
      } catch (error) {
        toast({
          title: "操作失败",
          description: "请稍后重试",
          variant: "destructive"
        });
      }
    } else {
      // 未收藏，直接添加到默认收藏夹
      try {
        await favoriteApi.addFavorite(user.id, questionId, []);
        
        // 从历史记录中找到这个题目并添加到收藏
        const question = historyQuestions.find(q => q.id === questionId);
        if (question) {
          setFavoriteQuestions(prev => [question, ...prev]);
          // 更新favoritesWithFolders
          const defaultFolder = favoriteFolders.find(f => f.is_default);
          const allFolderIds = defaultFolder ? [defaultFolder.id] : [];
          setFavoritesWithFolders(prev => [
            { question, folder_ids: allFolderIds },
            ...prev
          ]);
        }
        
        // 清除缓存
        clearLearningCache();
        
        // 显示带有"修改收藏夹"按钮的toast
        toast({
          description: (
            <div className="flex items-center w-full gap-4">
              <span className="flex-1 text-left">已添加到默认收藏夹</span>
              <button
                onClick={() => {
                  setQuestionToFavorite(questionId);
                  setShowFolderSelector(true);
                }}
                className="px-3 py-1.5 bg-blue-500 text-white text-sm rounded-md hover:bg-blue-600 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span className="w-2 h-2 bg-blue-300 rounded-full"></span>
                修改收藏夹
              </button>
            </div>
          ),
          duration: 3000
        });
      } catch (error) {
        toast({
          title: "收藏失败",
          description: "请稍后重试",
          variant: "destructive"
        });
      }
    }
  };

  const handleFolderSelect = async (folderIds: string[]) => {
    if (!questionToFavorite || !user?.id) return;

    try {
      // 先删除所有收藏夹中的该题目
      await favoriteApi.removeFavorite(user.id, questionToFavorite);
      // 重新添加到选中的收藏夹
      await favoriteApi.addFavorite(user.id, questionToFavorite, folderIds);
      
      // 从历史记录中找到这个题目并更新收藏
      const question = historyQuestions.find(q => q.id === questionToFavorite);
      if (question) {
        // 更新favoritesWithFolders
        const defaultFolder = favoriteFolders.find(f => f.is_default);
        const allFolderIds = defaultFolder ? [defaultFolder.id, ...folderIds] : folderIds;
        setFavoritesWithFolders(prev => {
          const filtered = prev.filter(item => item.question.id !== questionToFavorite);
          return [{ question, folder_ids: allFolderIds }, ...filtered];
        });
      }
      
      if (folderIds.length === 0) {
        toast({
          title: "已更新到默认收藏夹"
        });
      } else {
        const selectedFolderNames = favoriteFolders
          .filter(f => folderIds.includes(f.id))
          .map(f => f.name)
          .join("、");
        toast({
          title: "已更新收藏夹",
          description: `默认收藏夹${selectedFolderNames ? `、${selectedFolderNames}` : ""}`
        });
      }
    } catch (error) {
      toast({
        title: "收藏失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    } finally {
      setQuestionToFavorite(null);
    }
  };

  const handleAddToWrongQuestions = async (questionId: string) => {
    if (!user?.id) return;

    // 检查是否已在错题本
    const alreadyWrong = wrongQuestions.some(q => q.id === questionId);
    
    if (alreadyWrong) {
      // 已在错题本，执行移除
      try {
        await wrongQuestionApi.removeWrongQuestion(user.id, questionId);
        // 本地更新状态
        setWrongQuestions(prev => prev.filter(q => q.id !== questionId));
        // 清除缓存
        clearLearningCache();
        toast({
          title: "已从错题本移除"
        });
      } catch (error) {
        toast({
          title: "操作失败",
          description: "请稍后重试",
          variant: "destructive"
        });
      }
    } else {
      // 不在错题本，执行添加到默认错题夹
      try {
        await wrongQuestionApi.addWrongQuestion(user.id, questionId, []);
        // 从历史记录中找到这个题目并添加到错题本
        const question = historyQuestions.find(q => q.id === questionId);
        if (question) {
          setWrongQuestions(prev => [question, ...prev]);
        }
        
        // 清除缓存
        clearLearningCache();
        
        // 显示带有"修改错题夹"按钮的toast
        setQuestionToWrong(questionId);
        toast({
          description: (
            <div className="flex items-center w-full gap-4">
              <span className="flex-1 text-left">已添加到默认错题夹</span>
              <button
                onClick={() => setShowWrongQuestionFolderSelector(true)}
                className="px-3 py-1.5 bg-red-200 text-red-800 text-sm rounded-md hover:bg-red-300 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span className="w-2 h-2 bg-red-400 rounded-full"></span>
                修改错题夹
              </button>
            </div>
          ),
          duration: 3000
        });
      } catch (error) {
        toast({
          title: "操作失败",
          description: "请稍后重试",
          variant: "destructive"
        });
      }
    }
  };

  const handleWrongQuestionFolderSelect = async (folderIds: string[]) => {
    if (!questionToWrong || !user?.id) return;

    try {
      // 先删除所有错题夹中的该题目
      await wrongQuestionApi.removeWrongQuestion(user.id, questionToWrong);
      // 重新添加到选中的错题夹
      await wrongQuestionApi.addWrongQuestion(user.id, questionToWrong, folderIds);
      
      // 重新加载错题数据
      const [wrongs, wrongsWithFolderInfo] = await Promise.all([
        wrongQuestionApi.getWrongQuestions(user.id),
        wrongQuestionApi.getWrongQuestionsWithFolders(user.id)
      ]);
      setWrongQuestions(wrongs);
      setWrongQuestionsWithFolders(wrongsWithFolderInfo);
      
      if (folderIds.length === 0) {
        toast({
          title: "已更新",
          description: "题目仅保存在默认错题夹"
        });
      } else {
        toast({
          title: "已更新",
          description: `题目已添加到 ${folderIds.length + 1} 个错题夹`
        });
      }
      
      setShowWrongQuestionFolderSelector(false);
      setQuestionToWrong(null);
    } catch (error) {
      toast({
        title: "操作失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const generateQuickDescription = (questionText: string, hasImage: boolean): string => {
    // 如果只有图片，返回固定描述
    if (hasImage && !questionText) {
      return "图片题目";
    }
    
    // 移除多余的空白字符
    const cleaned = questionText.trim().replace(/\s+/g, ' ');
    
    // 提取关键词
    const keywords = [];
    
    // 检测题目类型
    if (/选择|单选|多选|ABCD/i.test(cleaned)) {
      keywords.push("选择题");
    } else if (/填空|空格|____/i.test(cleaned)) {
      keywords.push("填空题");
    } else if (/计算|求|解方程|解不等式/i.test(cleaned)) {
      keywords.push("计算题");
    } else if (/证明|推导/i.test(cleaned)) {
      keywords.push("证明题");
    } else if (/应用|实际|问题/i.test(cleaned)) {
      keywords.push("应用题");
    }
    
    // 检测学科
    if (/函数|方程|不等式|导数|积分|微分|极限/i.test(cleaned)) {
      keywords.push("数学");
    } else if (/力|能量|速度|加速度|电|磁|光/i.test(cleaned)) {
      keywords.push("物理");
    } else if (/化学|反应|元素|分子|原子/i.test(cleaned)) {
      keywords.push("化学");
    } else if (/语法|单词|句子|翻译/i.test(cleaned)) {
      keywords.push("英语");
    }
    
    // 如果有关键词，组合返回
    if (keywords.length > 0) {
      return keywords.slice(0, 2).join("");
    }
    
    // 否则返回前10个字符
    return cleaned.substring(0, 10);
  };

  const getQuestionPreview = (question: Question): string => {
    // 优先使用AI生成的描述
    if (question.description) {
      return question.description;
    }
    
    // 如果没有描述，动态生成一个
    if (question.question_text || question.question_image) {
      return generateQuickDescription(
        question.question_text || '', 
        !!question.question_image
      );
    }
    
    return '图片题目';
  };

  // 批量删除功能
  const handleBatchDelete = async () => {
    if (selectedItems.size === 0) return;

    try {
      const deletePromises = Array.from(selectedItems).map(id => 
        questionApi.deleteQuestion(id)
      );
      
      await Promise.all(deletePromises);
      
      // 更新本地状态
      setHistoryQuestions(prev => prev.filter(q => !selectedItems.has(q.id)));
      setFavoriteQuestions(prev => prev.filter(q => !selectedItems.has(q.id)));
      setWrongQuestions(prev => prev.filter(q => !selectedItems.has(q.id)));
      
      // 清空缓存
      cachedHistory = null;
      cachedFavorites = null;
      cachedWrong = null;
      
      setSelectedItems(new Set());
      setBatchDeleteDialogOpen(false);
      
      toast({
        title: "批量删除成功",
        description: `已删除 ${selectedItems.size} 条记录`
      });
    } catch (error) {
      toast({
        title: "批量删除失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  // 切换选中状态
  const toggleSelection = (id: string) => {
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  // 全选/取消全选
  const toggleSelectAll = (questions: Question[]) => {
    if (selectedItems.size === questions.length) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(questions.map(q => q.id)));
    }
  };

  // 时间筛选函数
  const filterByTime = (questions: Question[]): Question[] => {
    if (timeFilter === "all") return questions;

    const now = new Date();
    let startDate: Date | null = null;
    let endDate: Date = endOfDay(now);

    switch (timeFilter) {
      case "today":
        startDate = startOfDay(now);
        break;
      case "week":
        startDate = startOfDay(subDays(now, 7));
        break;
      case "month":
        startDate = startOfDay(subDays(now, 30));
        break;
      case "custom":
        if (customStartDate) {
          startDate = startOfDay(new Date(customStartDate));
        }
        if (customEndDate) {
          endDate = endOfDay(new Date(customEndDate));
        }
        break;
    }

    if (!startDate) return questions;

    return questions.filter(q => {
      const questionDate = new Date(q.created_at);
      return questionDate >= startDate! && questionDate <= endDate;
    });
  };

  // 获取所有知识类型标签
  const allKnowledgeTypes = useMemo(() => {
    const types = new Set<string>();
    historyQuestions.forEach(q => {
      q.knowledge_types?.forEach(t => types.add(t));
    });
    return Array.from(types);
  }, [historyQuestions]);

  // 根据知识类型过滤题目
  const filteredHistoryQuestions = useMemo(() => {
    let filtered = historyQuestions;
    
    // 知识类型筛选
    if (selectedKnowledgeType) {
      filtered = filtered.filter(q => 
        q.knowledge_types?.includes(selectedKnowledgeType)
      );
    }
    
    // 分层标签筛选（支持多标签）
    if (tagFilters.gradeTags.length > 0) {
      filtered = filtered.filter(q => 
        q.grade_tags?.some(tag => tagFilters.gradeTags.includes(tag))
      );
    }
    if (tagFilters.knowledgeTypeTags.length > 0) {
      filtered = filtered.filter(q => 
        q.knowledge_type_tags?.some(tag => tagFilters.knowledgeTypeTags.includes(tag))
      );
    }
    if (tagFilters.questionTypeTags.length > 0) {
      filtered = filtered.filter(q => 
        q.question_type_tags?.some(tag => tagFilters.questionTypeTags.includes(tag))
      );
    }
    if (tagFilters.difficultyStars.length > 0) {
      filtered = filtered.filter(q => 
        q.difficulty_star_tags?.some(star => tagFilters.difficultyStars.includes(star))
      );
    }
    
    // 时间筛选
    filtered = filterByTime(filtered);
    
    return filtered;
  }, [historyQuestions, selectedKnowledgeType, tagFilters, timeFilter, customStartDate, customEndDate]);

  const filteredFavoriteQuestions = useMemo(() => {
    let filtered: Question[] = [];
    
    // 收藏夹筛选 - 移除"全部收藏"选项，只保留默认收藏夹和自定义收藏夹
    if (selectedFolderId === "default") {
      // 显示默认收藏夹中的题目
      const defaultFolder = favoriteFolders.find(f => f.is_default);
      if (defaultFolder) {
        filtered = favoritesWithFolders
          .filter(item => item.folder_ids.includes(defaultFolder.id))
          .map(item => item.question);
      }
    } else {
      // 筛选出属于选定收藏夹的题目
      filtered = favoritesWithFolders
        .filter(item => item.folder_ids.includes(selectedFolderId))
        .map(item => item.question);
    }
    
    // 知识类型筛选
    if (selectedKnowledgeType) {
      filtered = filtered.filter(q => 
        q.knowledge_types?.includes(selectedKnowledgeType)
      );
    }
    
    // 分层标签筛选（支持多标签）
    if (tagFilters.gradeTags.length > 0) {
      filtered = filtered.filter(q => 
        q.grade_tags?.some(tag => tagFilters.gradeTags.includes(tag))
      );
    }
    if (tagFilters.knowledgeTypeTags.length > 0) {
      filtered = filtered.filter(q => 
        q.knowledge_type_tags?.some(tag => tagFilters.knowledgeTypeTags.includes(tag))
      );
    }
    if (tagFilters.questionTypeTags.length > 0) {
      filtered = filtered.filter(q => 
        q.question_type_tags?.some(tag => tagFilters.questionTypeTags.includes(tag))
      );
    }
    if (tagFilters.difficultyStars.length > 0) {
      filtered = filtered.filter(q => 
        q.difficulty_star_tags?.some(star => tagFilters.difficultyStars.includes(star))
      );
    }
    
    // 时间筛选
    filtered = filterByTime(filtered);
    
    return filtered;
  }, [favoriteQuestions, favoritesWithFolders, favoriteFolders, selectedFolderId, selectedKnowledgeType, tagFilters, timeFilter, customStartDate, customEndDate]);

  const filteredWrongQuestions = useMemo(() => {
    let filtered = wrongQuestions;
    
    // 错题夹筛选
    if (selectedWrongFolderId && selectedWrongFolderId !== "all") {
      // 需要从wrongQuestionsWithFolders获取数据
      const wrongsWithFolders = wrongQuestionsWithFolders || [];
      if (selectedWrongFolderId === "default") {
        // 筛选默认错题夹
        const defaultFolder = wrongQuestionFolders.find(f => f.is_default);
        if (defaultFolder) {
          const questionIds = wrongsWithFolders
            .filter(w => w.folder_ids.includes(defaultFolder.id))
            .map(w => w.question.id);
          filtered = filtered.filter(q => questionIds.includes(q.id));
        }
      } else {
        // 筛选指定错题夹
        const questionIds = wrongsWithFolders
          .filter(w => w.folder_ids.includes(selectedWrongFolderId))
          .map(w => w.question.id);
        filtered = filtered.filter(q => questionIds.includes(q.id));
      }
    }
    
    // 知识类型筛选
    if (selectedKnowledgeType) {
      filtered = filtered.filter(q => 
        q.knowledge_types?.includes(selectedKnowledgeType)
      );
    }
    
    // 分层标签筛选（支持多标签）
    if (tagFilters.gradeTags.length > 0) {
      filtered = filtered.filter(q => 
        q.grade_tags?.some(tag => tagFilters.gradeTags.includes(tag))
      );
    }
    if (tagFilters.knowledgeTypeTags.length > 0) {
      filtered = filtered.filter(q => 
        q.knowledge_type_tags?.some(tag => tagFilters.knowledgeTypeTags.includes(tag))
      );
    }
    if (tagFilters.questionTypeTags.length > 0) {
      filtered = filtered.filter(q => 
        q.question_type_tags?.some(tag => tagFilters.questionTypeTags.includes(tag))
      );
    }
    if (tagFilters.difficultyStars.length > 0) {
      filtered = filtered.filter(q => 
        q.difficulty_star_tags?.some(star => tagFilters.difficultyStars.includes(star))
      );
    }
    
    // 时间筛选
    filtered = filterByTime(filtered);
    
    return filtered;
  }, [wrongQuestions, wrongQuestionsWithFolders, wrongQuestionFolders, selectedWrongFolderId, selectedKnowledgeType, tagFilters, timeFilter, customStartDate, customEndDate]);

  // 为每个Tab创建独立的分页Hook
  const historyPagination = usePagination<Question>({
    initialData: filteredHistoryQuestions,
    pageSize: 10
  });

  const favoritePagination = usePagination<Question>({
    initialData: filteredFavoriteQuestions,
    pageSize: 10
  });

  const wrongPagination = usePagination<Question>({
    initialData: filteredWrongQuestions,
    pageSize: 10
  });

  // 当筛选条件变化时，重置分页并更新数据
  useEffect(() => {
    historyPagination.setAllData(filteredHistoryQuestions);
  }, [filteredHistoryQuestions]);

  useEffect(() => {
    favoritePagination.setAllData(filteredFavoriteQuestions);
  }, [filteredFavoriteQuestions]);

  useEffect(() => {
    wrongPagination.setAllData(filteredWrongQuestions);
  }, [filteredWrongQuestions]);

  // 为每个Tab创建无限滚动Hook
  const historyScrollRef = useInfiniteScroll({
    onLoadMore: historyPagination.loadMore,
    hasMore: historyPagination.hasMore,
    isLoading: historyPagination.isLoadingMore
  });

  const favoriteScrollRef = useInfiniteScroll({
    onLoadMore: favoritePagination.loadMore,
    hasMore: favoritePagination.hasMore,
    isLoading: favoritePagination.isLoadingMore
  });

  const wrongScrollRef = useInfiniteScroll({
    onLoadMore: wrongPagination.loadMore,
    hasMore: wrongPagination.hasMore,
    isLoading: wrongPagination.isLoadingMore
  });

  const renderQuestionCard = (question: Question, type: 'history' | 'favorite' | 'wrong') => {
    const isFavorite = favoriteQuestions.some(q => q.id === question.id);
    const isWrong = wrongQuestions.some(q => q.id === question.id);
    const isSelected = selectedItems.has(question.id);

    return (
      <Card 
        key={question.id} 
        className={`group hover:shadow-lg transition-all duration-200 overflow-hidden ${isSelected ? 'ring-2 ring-primary' : ''}`}
      >
        <div className="relative cursor-pointer" onClick={() => {
          if (!isDialogClosing) {
            setCurrentSolutionIndex(0);
            setSelectedQuestion(question);
          }
        }}>
          {question.question_image ? (
            <div className="aspect-video w-full overflow-hidden bg-muted">
              <img
                src={question.question_image}
                alt="题目"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
            </div>
          ) : (
            <div className="aspect-video w-full bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30 flex items-center justify-center p-4">
              <p className="text-sm text-center line-clamp-4">{question.question_text}</p>
            </div>
          )}
          <div className="absolute top-2 left-2">
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => toggleSelection(question.id)}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-gray-800"
            />
          </div>
          <div className="absolute top-2 right-2 flex gap-1">
            <Button
              size="icon"
              variant="secondary"
              className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={(e) => {
                e.stopPropagation();
                setQuestionToDelete({ id: question.id, type });
                setDeleteDialogOpen(true);
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <CardContent className="p-4 space-y-3 cursor-pointer" onClick={() => {
          if (!isDialogClosing) {
            setCurrentSolutionIndex(0);
            setSelectedQuestion(question);
          }
        }}>
          <div className="space-y-1">
            <p className="text-sm font-medium line-clamp-2">
              {getQuestionPreview(question)}
            </p>
            <p className="text-xs text-muted-foreground">
              {format(new Date(question.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })}
            </p>
          </div>
          {question.knowledge_types && question.knowledge_types.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {question.knowledge_types.map((type, index) => (
                <span
                  key={index}
                  className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded text-xs"
                >
                  {type}
                </span>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2 justify-end">
            {type === 'history' && (
              <>
                <Button
                  size="icon"
                  variant={isFavorite ? "default" : "outline"}
                  className="h-8 w-8"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAddToFavorites(question.id);
                  }}
                >
                  <Star className={`h-4 w-4 ${isFavorite ? "fill-current" : ""}`} />
                </Button>
                <Button
                  size="icon"
                  variant={isWrong ? "default" : "outline"}
                  className="h-8 w-8"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAddToWrongQuestions(question.id);
                  }}
                >
                  <BookX className={`h-4 w-4 ${isWrong ? "fill-current" : ""}`} />
                </Button>
              </>
            )}
            <div onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
              <QuoteQuestionDialog
                question={question}
                trigger={
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Share2 className="h-4 w-4" />
                  </Button>
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8">
          <Skeleton className="h-9 w-32 mb-2" />
          <Skeleton className="h-5 w-64" />
        </div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <Skeleton className="h-6 w-48 mb-2" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                  <Skeleton className="h-9 w-20" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const parsed = selectedQuestion 
    ? (selectedQuestion.solutions && selectedQuestion.solutions.length > 0 && currentSolutionIndex < selectedQuestion.solutions.length
        ? selectedQuestion.solutions[currentSolutionIndex]
        : parseAnswer(selectedQuestion.answer || ''))
    : null;

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">学习记录</h1>
        <p className="text-muted-foreground">查看你的学习历史、收藏和错题</p>
      </div>

      <Tabs defaultValue="history" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="history" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            历史记录 ({historyQuestions.length})
          </TabsTrigger>
          <TabsTrigger value="favorites" className="flex items-center gap-2">
            <Star className="h-4 w-4" />
            收藏夹 ({favoriteQuestions.length})
          </TabsTrigger>
          <TabsTrigger value="wrong" className="flex items-center gap-2">
            <BookX className="h-4 w-4" />
            错题本 ({wrongQuestions.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="mt-6">
          <div className="mb-4 space-y-4">
            {/* 时间筛选器 */}
            <div className="flex flex-wrap gap-2 items-center">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">时间筛选：</span>
              <Select value={timeFilter} onValueChange={setTimeFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部</SelectItem>
                  <SelectItem value="today">今天</SelectItem>
                  <SelectItem value="week">最近7天</SelectItem>
                  <SelectItem value="month">最近30天</SelectItem>
                  <SelectItem value="custom">自定义</SelectItem>
                </SelectContent>
              </Select>
              
              {timeFilter === "custom" && (
                <>
                  <Input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-40"
                    placeholder="开始日期"
                  />
                  <span className="text-sm text-muted-foreground">至</span>
                  <Input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-40"
                    placeholder="结束日期"
                  />
                </>
              )}
            </div>

            {/* 分层标签筛选器 */}
            <div className="space-y-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowTagFilterHistory(!showTagFilterHistory)}
              >
                <Filter className="h-4 w-4 mr-1" />
                {showTagFilterHistory ? "隐藏高级筛选" : "显示高级筛选"}
              </Button>
              {showTagFilterHistory && (
                <HierarchicalTagSelector 
                  questions={historyQuestions} 
                  onFilterChange={setTagFilters} 
                />
              )}
            </div>
            
            {/* 批量操作工具栏 */}
            <div className="flex items-center gap-2">
              <Checkbox
                checked={selectedItems.size === filteredHistoryQuestions.length && filteredHistoryQuestions.length > 0}
                onCheckedChange={() => toggleSelectAll(filteredHistoryQuestions)}
              />
              <span className="text-sm text-muted-foreground">
                {selectedItems.size > 0 ? `已选择 ${selectedItems.size} 项` : '全选'}
              </span>
              {selectedItems.size > 0 && (
                <>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setBatchDeleteDialogOpen(true)}
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    批量删除
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedItems(new Set())}
                  >
                    取消选择
                  </Button>
                </>
              )}
            </div>
          </div>
          
          {filteredHistoryQuestions.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <History className="h-16 w-16 mx-auto mb-4 opacity-20" />
                <p className="text-muted-foreground">
                  {selectedKnowledgeType ? `没有"${selectedKnowledgeType}"相关的记录` : '还没有历史记录'}
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {historyPagination.displayedData.map((question) =>
                  renderQuestionCard(question, 'history')
                )}
              </div>
              
              {/* 无限滚动触发器 */}
              {historyPagination.hasMore && (
                <div ref={historyScrollRef.loadMoreRef} className="py-4 text-center">
                  {historyPagination.isLoadingMore && (
                    <p className="text-sm text-muted-foreground">加载中...</p>
                  )}
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="favorites" className="mt-6">
          <div className="mb-4 space-y-4">
            {/* 收藏夹选择器 */}
            <div className="flex flex-wrap gap-2 items-center">
              <Star className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">收藏夹：</span>
              <Select value={selectedFolderId} onValueChange={setSelectedFolderId}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {favoriteFolders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      {folder.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" variant="outline" onClick={handleCreateFolder}>
                <FolderPlus className="h-4 w-4 mr-1" />
                新建收藏夹
              </Button>
              {!favoriteFolders.find(f => f.id === selectedFolderId)?.is_default && (
                <>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => {
                      const folder = favoriteFolders.find(f => f.id === selectedFolderId);
                      if (folder) handleEditFolder(folder);
                    }}
                  >
                    <Edit2 className="h-4 w-4 mr-1" />
                    改名
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => handleDeleteFolder(selectedFolderId)}
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    删除
                  </Button>
                </>
              )}
            </div>

            {/* 时间筛选器 */}
            <div className="flex flex-wrap gap-2 items-center">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">时间筛选：</span>
              <Select value={timeFilter} onValueChange={setTimeFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部</SelectItem>
                  <SelectItem value="today">今天</SelectItem>
                  <SelectItem value="week">最近7天</SelectItem>
                  <SelectItem value="month">最近30天</SelectItem>
                  <SelectItem value="custom">自定义</SelectItem>
                </SelectContent>
              </Select>
              
              {timeFilter === "custom" && (
                <>
                  <Input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-40"
                    placeholder="开始日期"
                  />
                  <span className="text-sm text-muted-foreground">至</span>
                  <Input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-40"
                    placeholder="结束日期"
                  />
                </>
              )}
            </div>

            {/* 分层标签筛选器 */}
            <div className="space-y-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowTagFilterFavorite(!showTagFilterFavorite)}
              >
                <Filter className="h-4 w-4 mr-1" />
                {showTagFilterFavorite ? "隐藏高级筛选" : "显示高级筛选"}
              </Button>
              {showTagFilterFavorite && (
                <HierarchicalTagSelector 
                  questions={favoriteQuestions} 
                  onFilterChange={setTagFilters} 
                />
              )}
            </div>
          </div>

          {filteredFavoriteQuestions.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Star className="h-16 w-16 mx-auto mb-4 opacity-20" />
                <p className="text-muted-foreground">还没有收藏的题目</p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {favoritePagination.displayedData.map((question) =>
                  renderQuestionCard(question, 'favorite')
                )}
              </div>
              
              {/* 无限滚动触发器 */}
              {favoritePagination.hasMore && (
                <div ref={favoriteScrollRef.loadMoreRef} className="py-4 text-center">
                  {favoritePagination.isLoadingMore && (
                    <p className="text-sm text-muted-foreground">加载中...</p>
                  )}
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="wrong" className="mt-6">
          <div className="mb-4 space-y-4">
            {/* 错题夹筛选器 */}
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-sm font-medium">错题夹：</span>
              <Select value={selectedWrongFolderId} onValueChange={setSelectedWrongFolderId}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部错题</SelectItem>
                  <SelectItem value="default">默认错题夹</SelectItem>
                  {wrongQuestionFolders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      {folder.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Button
                size="sm"
                variant="outline"
                onClick={handleCreateWrongFolder}
              >
                <FolderPlus className="h-4 w-4 mr-2" />
                新建错题夹
              </Button>
              
              {selectedWrongFolderId !== "all" && selectedWrongFolderId !== "default" && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const folder = wrongQuestionFolders.find(f => f.id === selectedWrongFolderId);
                      if (folder) handleEditWrongFolder(folder);
                    }}
                  >
                    <Edit2 className="h-4 w-4 mr-2" />
                    编辑
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleDeleteWrongFolder(selectedWrongFolderId)}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    删除
                  </Button>
                </>
              )}
            </div>

            {/* 时间筛选器 */}
            <div className="flex flex-wrap gap-2 items-center">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">时间筛选：</span>
              <Select value={timeFilter} onValueChange={setTimeFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部</SelectItem>
                  <SelectItem value="today">今天</SelectItem>
                  <SelectItem value="week">最近7天</SelectItem>
                  <SelectItem value="month">最近30天</SelectItem>
                  <SelectItem value="custom">自定义</SelectItem>
                </SelectContent>
              </Select>
              
              {timeFilter === "custom" && (
                <>
                  <Input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-40"
                    placeholder="开始日期"
                  />
                  <span className="text-sm text-muted-foreground">至</span>
                  <Input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-40"
                    placeholder="结束日期"
                  />
                </>
              )}
            </div>

            {/* 分层标签筛选器 */}
            <div className="space-y-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowTagFilterWrong(!showTagFilterWrong)}
              >
                <Filter className="h-4 w-4 mr-1" />
                {showTagFilterWrong ? "隐藏高级筛选" : "显示高级筛选"}
              </Button>
              {showTagFilterWrong && (
                <HierarchicalTagSelector 
                  questions={wrongQuestions} 
                  onFilterChange={setTagFilters} 
                />
              )}
            </div>
          </div>

          {filteredWrongQuestions.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <BookX className="h-16 w-16 mx-auto mb-4 opacity-20" />
                <p className="text-muted-foreground">还没有错题记录</p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {wrongPagination.displayedData.map((question) =>
                  renderQuestionCard(question, 'wrong')
                )}
              </div>
              
              {/* 无限滚动触发器 */}
              {wrongPagination.hasMore && (
                <div ref={wrongScrollRef.loadMoreRef} className="py-4 text-center">
                  {wrongPagination.isLoadingMore && (
                    <p className="text-sm text-muted-foreground">加载中...</p>
                  )}
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* 详情对话框 */}
      <Dialog open={!!selectedQuestion} onOpenChange={(open) => {
        if (!open) {
          setIsDialogClosing(true);
          setSelectedQuestion(null);
          setTimeout(() => setIsDialogClosing(false), 300);
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>题目详情</DialogTitle>
            <DialogDescription>
              {selectedQuestion && format(new Date(selectedQuestion.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })}
            </DialogDescription>
          </DialogHeader>
          {selectedQuestion && (
            <div className="space-y-6">
              {selectedQuestion.question_text && (
                <div>
                  <h3 className="text-sm font-semibold mb-2">题目文本</h3>
                  <p className="text-sm whitespace-pre-wrap bg-muted p-4 rounded-lg">
                    {selectedQuestion.question_text}
                  </p>
                </div>
              )}
              {selectedQuestion.question_image && (
                <div>
                  <h3 className="text-sm font-semibold mb-2">题目图片</h3>
                  <img
                    src={selectedQuestion.question_image}
                    alt="题目"
                    className="max-w-full rounded-lg border"
                  />
                </div>
              )}
              {parsed && parsed.process && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-primary">解题过程</h3>
                    
                    {/* 多思路切换按钮 */}
                    {enableMultiSolutions && selectedQuestion.solutions && selectedQuestion.solutions.length > 1 && (
                      <div className="flex items-center gap-2 flex-wrap">
                        {selectedQuestion.solutions.map((_, index) => {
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
                  
                  <div className="prose prose-sm max-w-none dark:prose-invert bg-muted/30 p-4 rounded-lg">
                    <ReactMarkdown
                      remarkPlugins={[remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                      components={{
                        h1: ({node, ...props}) => (
                          <h1 className="text-base font-bold mt-6 mb-3 pb-2 text-primary border-b border-primary/20" {...props} />
                        ),
                        h2: ({node, ...props}) => (
                          <h2 className="text-base font-bold mt-5 mb-2 text-primary" {...props} />
                        ),
                        h3: ({node, ...props}) => (
                          <h3 className="text-base font-semibold mt-4 mb-2 text-foreground" {...props} />
                        ),
                        p: ({node, ...props}) => (
                          <p className="my-3 leading-relaxed" {...props} />
                        ),
                        ul: ({node, ...props}) => (
                          <ul className="my-3 ml-6 list-disc space-y-2" {...props} />
                        ),
                        ol: ({node, ...props}) => (
                          <ol className="my-3 ml-6 list-decimal space-y-2" {...props} />
                        ),
                        li: ({node, ...props}) => (
                          <li className="leading-relaxed pl-1" {...props} />
                        ),
                        strong: ({node, ...props}) => (
                          <strong className="font-bold text-primary" {...props} />
                        ),
                      }}
                    >
                      {parsed.process}
                    </ReactMarkdown>
                  </div>
                </div>
              )}
              {parsed && parsed.answer && parsed.answer !== '请查看解题过程' && (
                <div>
                  <h3 className="text-sm font-semibold mb-2 text-primary">最终答案</h3>
                  <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30 p-6 rounded-lg border-2 border-primary/20">
                    <div className="text-lg font-semibold text-primary">
                      <ReactMarkdown
                        remarkPlugins={[remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {parsed.answer}
                      </ReactMarkdown>
                    </div>
                  </div>
                </div>
              )}
              
              {/* 知识信息 */}
              {(selectedQuestion.knowledge_types?.length || selectedQuestion.grade_level || selectedQuestion.textbook_location) && (
                <div>
                  <h3 className="text-sm font-semibold mb-3 text-primary">知识信息</h3>
                  <div className="space-y-3 bg-muted/30 p-4 rounded-lg">
                    {selectedQuestion.knowledge_types && selectedQuestion.knowledge_types.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-2">知识内容类型</p>
                        <div className="flex flex-wrap gap-2">
                          {selectedQuestion.knowledge_types.map((type, index) => (
                            <TagBadge key={index} tag={type} />
                          ))}
                        </div>
                      </div>
                    )}
                    {selectedQuestion.grade_level && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">相关年级/阶段</p>
                        <p className="text-sm">{selectedQuestion.grade_level}</p>
                      </div>
                    )}
                    {selectedQuestion.textbook_location && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">相关教材位置</p>
                        <p className="text-sm">{selectedQuestion.textbook_location}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 操作按钮 */}
              <div className="flex justify-end gap-2 pt-4 border-t">
                <QuoteQuestionDialog question={selectedQuestion} />
                <Button
                  variant="outline"
                  onClick={() => setSelectedQuestion(null)}
                >
                  关闭
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 删除确认对话框 */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除这条记录吗？此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>确认删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 批量删除确认对话框 */}
      <AlertDialog open={batchDeleteDialogOpen} onOpenChange={setBatchDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认批量删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除选中的 {selectedItems.size} 条记录吗？此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleBatchDelete}>确认删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 收藏夹管理对话框 */}
      <Dialog open={folderDialogOpen} onOpenChange={setFolderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingFolder ? "重命名收藏夹" : "新建收藏夹"}</DialogTitle>
            <DialogDescription>
              {editingFolder ? "修改收藏夹名称" : "创建一个新的收藏夹"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">收藏夹名称</label>
              <Input
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="请输入收藏夹名称"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSaveFolder();
                  }
                }}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFolderDialogOpen(false)}>
                取消
              </Button>
              <Button onClick={handleSaveFolder} disabled={!folderName.trim()}>
                {editingFolder ? "保存" : "创建"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 错题夹Dialog */}
      <Dialog open={wrongFolderDialogOpen} onOpenChange={setWrongFolderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingWrongFolder ? "重命名错题夹" : "新建错题夹"}</DialogTitle>
            <DialogDescription>
              {editingWrongFolder ? "修改错题夹名称" : "创建一个新的错题夹"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">错题夹名称</label>
              <Input
                value={wrongFolderName}
                onChange={(e) => setWrongFolderName(e.target.value)}
                placeholder="请输入错题夹名称"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSaveWrongFolder();
                  }
                }}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setWrongFolderDialogOpen(false)}>
                取消
              </Button>
              <Button onClick={handleSaveWrongFolder} disabled={!wrongFolderName.trim()}>
                {editingWrongFolder ? "保存" : "创建"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 收藏夹选择器 */}
      {showFolderSelector && (
        <FavoriteFolderSelector
          folders={favoriteFolders}
          onSelect={handleFolderSelect}
          onClose={() => {
            setShowFolderSelector(false);
            setQuestionToFavorite(null);
          }}
          onCreateFolder={async (name: string) => {
            if (!user?.id) return;
            try {
              await favoriteFolderApi.createFolder(user.id, name);
              await loadFavoriteFolders();
              toast({
                title: "创建成功",
                description: `收藏夹"${name}"已创建`
              });
            } catch (error) {
              toast({
                title: "创建失败",
                description: "请稍后重试",
                variant: "destructive"
              });
            }
          }}
        />
      )}

      {/* 错题夹选择器 */}
      {showWrongQuestionFolderSelector && (
        <WrongQuestionFolderSelector
          folders={wrongQuestionFolders}
          onSelect={handleWrongQuestionFolderSelect}
          onClose={() => {
            setShowWrongQuestionFolderSelector(false);
            setQuestionToWrong(null);
          }}
          onCreateFolder={async (name: string) => {
            if (!user?.id) return;
            try {
              await wrongQuestionFolderApi.createFolder(user.id, name);
              await loadWrongQuestionFolders();
              toast({
                title: "创建成功",
                description: `错题夹"${name}"已创建`
              });
            } catch (error) {
              toast({
                title: "创建失败",
                description: "请稍后重试",
                variant: "destructive"
              });
            }
          }}
        />
      )}
    </div>
  );
}
