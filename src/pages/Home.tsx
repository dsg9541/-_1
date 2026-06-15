import { useState, useRef, useEffect } from "react";
import { useAuth } from "miaoda-auth-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "@/hooks/use-toast";
import { Loader2, Upload, Image as ImageIcon, Star, BookX, Trash2, Camera, Sparkles, AlertCircle, X, ArrowLeft } from "lucide-react";
import { sendChatStream } from "@/utils/chat";
import { questionApi, favoriteApi, favoriteFolderApi, wrongQuestionApi, wrongQuestionFolderApi, apiConfigApi, globalQuestionApi, profileApi } from "@/db/api";
import type { ApiConfig, FavoriteFolder, WrongQuestionFolder, Question } from "@/types/types";
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { LatexRenderer } from "@/components/ui/latex-renderer";
import FavoriteFolderSelector from "@/components/common/FavoriteFolderSelector";
import WrongQuestionFolderSelector from "@/components/common/WrongQuestionFolderSelector";
import QuoteQuestionDialog from "@/components/forum/QuoteQuestionDialog";
import TagBadge from "@/components/common/TagBadge";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { clearLearningCache } from "@/pages/Learning";

export default function Home() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  
  // 读取localStorage中保存的状态
  const getSavedState = () => {
    try {
      const saved = localStorage.getItem('homeState');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  };

  const savedState = getSavedState();
  
  const [isStarted, setIsStarted] = useState(savedState?.isStarted || false);
  const [questionText, setQuestionText] = useState(savedState?.questionText || "");
  const [questionImage, setQuestionImage] = useState<string | null>(savedState?.questionImage || null);
  const [answer, setAnswer] = useState(savedState?.answer || "");
  const [solutionProcess, setSolutionProcess] = useState(savedState?.solutionProcess || "");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedApi, setSelectedApi] = useState<string>("");
  const [apis, setApis] = useState<ApiConfig[]>([]);
  const [currentQuestionId, setCurrentQuestionId] = useState<string | null>(savedState?.currentQuestionId || null);
  const [isFavorite, setIsFavorite] = useState(savedState?.isFavorite || false);
  const [isWrong, setIsWrong] = useState(savedState?.isWrong || false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [knowledgeTypes, setKnowledgeTypes] = useState<string[]>(savedState?.knowledgeTypes || []);
  const [gradeLevel, setGradeLevel] = useState<string>(savedState?.gradeLevel || "");
  const [textbookLocation, setTextbookLocation] = useState<string>(savedState?.textbookLocation || "");
  const [showFolderSelector, setShowFolderSelector] = useState(false);
  const [favoriteFolders, setFavoriteFolders] = useState<FavoriteFolder[]>([]);
  const [showWrongQuestionFolderSelector, setShowWrongQuestionFolderSelector] = useState(false);
  const [wrongQuestionFolders, setWrongQuestionFolders] = useState<WrongQuestionFolder[]>([]);
  const [grade, setGrade] = useState<string>(savedState?.grade || "");
  const [questionType, setQuestionType] = useState<string>(savedState?.questionType || "");
  const [difficultyStars, setDifficultyStars] = useState<number>(savedState?.difficultyStars || 0);
  const [showQuestionList, setShowQuestionList] = useState(false);
  const [selectedKnowledgeType, setSelectedKnowledgeType] = useState<string>("");
  const [filteredQuestions, setFilteredQuestions] = useState<Question[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  
  // 多思路解题相关状态
  const [solutions, setSolutions] = useState<Array<{answer: string, process: string}>>(savedState?.solutions || []);
  const [currentSolutionIndex, setCurrentSolutionIndex] = useState(savedState?.currentSolutionIndex || 0);
  const [isGeneratingMultipleSolutions, setIsGeneratingMultipleSolutions] = useState(false);
  const [solutionStatus, setSolutionStatus] = useState<Array<'pending' | 'generating' | 'completed'>>(['pending', 'pending', 'pending']);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isCancelledRef = useRef(false); // 标记是否被用户取消
  
  // 检测是否为移动设备
  const isMobileDevice = () => {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;
  };
  const isMainDisplayInitializedRef = useRef(false); // 标记主显示区域是否已初始化
  const currentSolutionIndexRef = useRef(0); // 跟踪当前选择的思路索引

  // 保存状态到localStorage
  useEffect(() => {
    const state = {
      isStarted,
      questionText,
      questionImage,
      answer,
      solutionProcess,
      currentQuestionId,
      isFavorite,
      isWrong,
      knowledgeTypes,
      gradeLevel,
      textbookLocation,
      solutions,
      currentSolutionIndex
    };
    try {
      localStorage.setItem('homeState', JSON.stringify(state));
    } catch (error) {
      console.error('保存状态失败:', error);
    }
  }, [isStarted, questionText, questionImage, answer, solutionProcess, currentQuestionId, isFavorite, isWrong, knowledgeTypes, gradeLevel, textbookLocation, solutions, currentSolutionIndex]);

  useEffect(() => {
    loadApis();
    if (user?.id) {
      loadFavoriteFolders();
      loadWrongQuestionFolders();
      loadUserSettings();
    }
  }, [user?.id]);

  // 检查当前题目的收藏和错题本状态
  useEffect(() => {
    const checkQuestionStatus = async () => {
      if (!currentQuestionId || !user?.id) return;
      
      try {
        // 检查收藏状态
        const favorites = await favoriteApi.getFavorites(user.id);
        const isFav = favorites.some(f => f.id === currentQuestionId);
        setIsFavorite(isFav);
        
        // 检查错题本状态
        const wrongs = await wrongQuestionApi.getWrongQuestions(user.id);
        const isWrg = wrongs.some(w => w.id === currentQuestionId);
        setIsWrong(isWrg);
      } catch (error) {
        console.error("检查题目状态失败:", error);
      }
    };
    
    checkQuestionStatus();
    
    // 添加页面可见性监听，当页面重新可见时重新检查状态
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        checkQuestionStatus();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [currentQuestionId, user?.id]);

  const loadUserSettings = async () => {
    if (!user?.id) return;
    try {
      const profile = await profileApi.getProfile(user.id);
      // 移除了 enableMultiSolutions 设置，现在默认启用多思路
    } catch (error) {
      console.error("加载用户设置失败:", error);
    }
  };

  // 监听页面重置事件
  useEffect(() => {
    const handlePageReset = (e: CustomEvent) => {
      if (e.detail.path === '/') {
        // 重置首页状态
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
          isCancelledRef.current = true;
        }
        setShowQuestionList(false);
        setSelectedQuestion(null);
        setIsStarted(false);
        setQuestionText("");
        setQuestionImage(null);
        setAnswer("");
        setSolutionProcess("");
        setCurrentQuestionId(null);
        setIsFavorite(false);
        setIsWrong(false);
        setKnowledgeTypes([]);
        setGradeLevel("");
        setTextbookLocation("");
        setGrade("");
        setQuestionType("");
        setDifficultyStars(0);
        setErrorMessage(null);
        setIsLoading(false);
      }
    };

    window.addEventListener('resetPage', handlePageReset as EventListener);
    return () => {
      window.removeEventListener('resetPage', handlePageReset as EventListener);
    };
  }, []);

  useEffect(() => {
    if (showQuestionList && selectedKnowledgeType && user?.id) {
      loadFilteredQuestions();
    }
  }, [showQuestionList, selectedKnowledgeType, user?.id]);

  const loadFilteredQuestions = async () => {
    if (!user?.id || !selectedKnowledgeType) return;
    setIsLoadingQuestions(true);
    try {
      const allQuestions = await questionApi.getQuestions(user.id);
      const filtered = allQuestions.filter(q => 
        q.knowledge_types && q.knowledge_types.includes(selectedKnowledgeType)
      );
      setFilteredQuestions(filtered);
    } catch (error) {
      console.error("加载题目列表失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载题目列表",
        variant: "destructive"
      });
    } finally {
      setIsLoadingQuestions(false);
    }
  };

  const loadApis = async () => {
    try {
      const data = await apiConfigApi.getActiveApis(user?.id);
      setApis(data);
      if (data.length > 0 && !selectedApi) {
        setSelectedApi(data[0].endpoint);
      }
    } catch (error) {
      console.error("加载API列表失败:", error);
    }
  };

  const loadFavoriteFolders = async () => {
    if (!user?.id) return;
    try {
      const folders = await favoriteFolderApi.getFolders(user.id);
      setFavoriteFolders(folders);
    } catch (error) {
      console.error("加载收藏夹列表失败:", error);
    }
  };

  const handleCreateFavoriteFolder = async (name: string) => {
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
  };

  const loadWrongQuestionFolders = async () => {
    if (!user?.id) return;
    try {
      const folders = await wrongQuestionFolderApi.getFolders(user.id);
      setWrongQuestionFolders(folders);
    } catch (error) {
      console.error("加载错题夹列表失败:", error);
    }
  };

  const handleCreateWrongQuestionFolder = async (name: string) => {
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
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage("图片大小不能超过10MB，请选择更小的图片");
      return;
    }

    if (!file.type.startsWith('image/')) {
      setErrorMessage("请上传有效的图片文件");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setQuestionImage(base64);
      setErrorMessage(null);
      toast({
        title: "图片上传成功",
        description: "已添加图片到题目中"
      });
    };
    reader.onerror = () => {
      setErrorMessage("图片读取失败，请重试");
    };
    reader.readAsDataURL(file);
  };

  const calculateDifficulty = (content: string): number => {
    const length = content.length;
    const hasComplexMath = /\$\$|\\\[|\\\(|\\frac|\\int|\\sum|\\prod/i.test(content);
    const hasMultipleSteps = (content.match(/步骤|Step|解：|解答：/gi) || []).length;
    
    let score = 1;
    if (length > 500) score++;
    if (length > 1000) score++;
    if (hasComplexMath) score++;
    if (hasMultipleSteps >= 3) score++;
    
    return Math.min(5, score);
  };

  const generateDescription = (questionText: string, hasImage: boolean): string => {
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

  const parseAnswer = (fullAnswer: string): { answer: string; process: string } => {
    // 尝试匹配明确的答案标记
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
    
    // 清理答案，只保留最核心的部分
    if (answer) {
      // 移除"所以"、"因此"、"故"等连接词
      answer = answer.replace(/^(所以|因此|故|综上所述|综上|即)[，,、\s]*/g, '');
      
      // 选择题：只保留字母
      const choiceMatch = answer.match(/^([A-D])[、\.,，\s]/i);
      if (choiceMatch) {
        answer = choiceMatch[1].toUpperCase();
      } else if (/^[A-D]$/i.test(answer)) {
        answer = answer.toUpperCase();
      }
      
      // 移除句号等标点
      answer = answer.replace(/[。\.]+$/g, '');
      
      // 如果答案太长（超过50字符），尝试提取核心部分
      if (answer.length > 50) {
        // 尝试提取等号后的内容
        const equalMatch = answer.match(/[=＝]\s*(.+)$/);
        if (equalMatch) {
          answer = equalMatch[1].trim();
        }
        
        // 如果还是太长，只保留前50个字符
        if (answer.length > 50) {
          answer = answer.substring(0, 50) + '...';
        }
      }
    }
    
    // 尝试匹配解题过程
    const processPatterns = [
      /(?:解题过程|详细解答|解题步骤|解析)[：:]?\s*([\s\S]+?)(?=(?:最终答案|答案|ANSWER)[：:]|$)/i,
      /(?:^|\n)([\s\S]+?)(?=(?:最终答案|答案|ANSWER)[：:])/i
    ];
    
    let process = '';
    
    for (const pattern of processPatterns) {
      const match = fullAnswer.match(pattern);
      if (match) {
        process = match[1].trim();
        break;
      }
    }
    
    // 如果找到了答案标记，解题过程是答案之前的内容
    if (answer && answerIndex > 0) {
      const beforeAnswer = fullAnswer.substring(0, answerIndex).trim();
      if (beforeAnswer) {
        process = beforeAnswer;
      }
    }
    
    // 如果没有找到明确的分隔，尝试智能分割
    if (!answer || !process) {
      const lines = fullAnswer.trim().split('\n');
      
      // 查找最后一行是否像答案（简短、包含数字或字母选项）
      const lastLine = lines[lines.length - 1].trim();
      const isLikelyAnswer = lastLine.length < 100 && (
        /^[A-D]$/i.test(lastLine) || // 单个字母选项
        /^[A-D][、\.]/.test(lastLine) || // A. 或 A、
        /^[\d\.\-]+$/.test(lastLine) || // 纯数字
        /^[\d\.\-]+[^\u4e00-\u9fa5]*$/.test(lastLine) // 数字加单位
      );
      
      if (isLikelyAnswer && lines.length > 1) {
        answer = lastLine;
        // 清理答案
        const choiceMatch = answer.match(/^([A-D])[、\.,，\s]/i);
        if (choiceMatch) {
          answer = choiceMatch[1].toUpperCase();
        } else if (/^[A-D]$/i.test(answer)) {
          answer = answer.toUpperCase();
        }
        process = lines.slice(0, -1).join('\n').trim();
      } else {
        // 默认：全部作为解题过程
        process = fullAnswer;
        answer = '';
      }
    }
    
    return {
      answer: answer || '请查看解题过程',
      process: process || fullAnswer
    };
  };

  const parseKnowledgeInfo = (fullAnswer: string): { 
    knowledgeTypes: string[]; 
    gradeLevel: string; 
    textbookLocation: string;
    grade: string;
    questionType: string;
    difficultyStars: number;
    gradeTags: string[];
    knowledgeTypeTags: string[];
    questionTypeTags: string[];
    difficultyStarsTags: number[];
  } => {
    let knowledgeTypes: string[] = [];
    let gradeLevel = '';
    let textbookLocation = '';
    let grade = '';
    let questionType = '';
    let difficultyStars = 0;
    let gradeTags: string[] = [];
    let knowledgeTypeTags: string[] = [];
    let questionTypeTags: string[] = [];
    let difficultyStarsTags: number[] = [];

    // 提取知识类型
    const knowledgeMatch = fullAnswer.match(/知识类型[：:]\s*([^\n]+)/i);
    if (knowledgeMatch) {
      const typesStr = knowledgeMatch[1].trim();
      // 去除中括号并分割
      const cleanedStr = typesStr.replace(/[\[\]]/g, '');
      knowledgeTypes = cleanedStr.split(/[,，、]/).map(t => t.trim()).filter(t => t);
      knowledgeTypeTags = [...knowledgeTypes];
    }

    // 提取年级阶段
    const gradeMatch = fullAnswer.match(/年级阶段[：:]\s*([^\n]+)/i);
    if (gradeMatch) {
      gradeLevel = gradeMatch[1].trim().replace(/[\[\]]/g, '');
    }

    // 提取教材位置
    const textbookMatch = fullAnswer.match(/教材位置[：:]\s*([^\n]+)/i);
    if (textbookMatch) {
      textbookLocation = textbookMatch[1].trim().replace(/[\[\]]/g, '');
    }

    // 提取年级（新增）
    const gradeNewMatch = fullAnswer.match(/年级[：:]\s*([^\n]+)/i);
    if (gradeNewMatch) {
      grade = gradeNewMatch[1].trim().replace(/[\[\]]/g, '');
      gradeTags = [grade];
    }

    // 提取题目类型（新增）
    const questionTypeMatch = fullAnswer.match(/题目类型[：:]\s*([^\n]+)/i);
    if (questionTypeMatch) {
      questionType = questionTypeMatch[1].trim().replace(/[\[\]]/g, '');
      questionTypeTags = [questionType];
    }

    // 提取难度星级（新增）
    const difficultyMatch = fullAnswer.match(/难度星级[：:]\s*(\d+)/i);
    if (difficultyMatch) {
      const stars = parseInt(difficultyMatch[1]);
      if (stars >= 1 && stars <= 5) {
        difficultyStars = stars;
        difficultyStarsTags = [stars];
      }
    }

    return {
      knowledgeTypes,
      gradeLevel,
      textbookLocation,
      grade,
      questionType,
      difficultyStars,
      gradeTags,
      knowledgeTypeTags,
      questionTypeTags,
      difficultyStarsTags
    };
  };

  const handleSubmit = async () => {
    if (!questionText.trim() && !questionImage) {
      setErrorMessage("请输入题目文本或上传题目图片");
      return;
    }

    if (!selectedApi) {
      setErrorMessage("请选择一个解题API");
      return;
    }

    setIsLoading(true);
    setAnswer("");
    setSolutionProcess("");
    setCurrentQuestionId(null);
    setIsFavorite(false);
    setIsWrong(false);
    setErrorMessage(null);
    isCancelledRef.current = false; // 重置取消标记

    abortControllerRef.current = new AbortController();

    // 根据设备类型选择生成策略
    // 移动端使用串行生成，桌面端使用并行生成
    const isMobile = isMobileDevice();
    console.log(`检测到${isMobile ? '移动' : '桌面'}设备，使用${isMobile ? '串行' : '并行'}生成策略`);
    
    if (isMobile) {
      toast({
        title: "移动端优化模式",
        description: "将依次生成3个解题思路，避免卡顿"
      });
    }

    try {
      if (isMobile) {
        await handleGenerateMultipleSolutionsSequential();
      } else {
        await handleGenerateMultipleSolutionsParallel();
      }
    } catch (error) {
      console.error("生成失败:", error);
      setErrorMessage(error instanceof Error ? error.message : "未知错误");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddToFavorites = async () => {
    if (!currentQuestionId || !user?.id) return;

    try {
      if (isFavorite) {
        // 取消收藏：删除所有收藏夹中的该题目
        await favoriteApi.removeFavorite(user.id, currentQuestionId);
        setIsFavorite(false);
        toast({
          title: "已取消收藏"
        });
        // 清除缓存
        clearLearningCache();
      } else {
        // 直接添加到默认收藏夹
        await favoriteApi.addFavorite(user.id, currentQuestionId, []);
        setIsFavorite(true);
        
        // 清除缓存
        clearLearningCache();
        
        // 显示带有"修改收藏夹"按钮的toast
        toast({
          description: (
            <div className="flex items-center w-full gap-4">
              <span className="flex-1 text-left">已添加到默认收藏夹</span>
              <button
                onClick={() => setShowFolderSelector(true)}
                className="px-3 py-1.5 bg-blue-500 text-white text-sm rounded-md hover:bg-blue-600 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span className="w-2 h-2 bg-blue-300 rounded-full"></span>
                修改收藏夹
              </button>
            </div>
          ),
          duration: 3000
        });
      }
    } catch (error) {
      toast({
        title: "操作失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleFolderSelect = async (folderIds: string[]) => {
    if (!currentQuestionId || !user?.id) return;

    try {
      // 先删除所有收藏夹中的该题目
      await favoriteApi.removeFavorite(user.id, currentQuestionId);
      // 重新添加到选中的收藏夹
      await favoriteApi.addFavorite(user.id, currentQuestionId, folderIds);
      setIsFavorite(true);
      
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
    }
  };

  const handleAddToWrongQuestions = async () => {
    if (!currentQuestionId || !user?.id) return;

    try {
      if (isWrong) {
        await wrongQuestionApi.removeWrongQuestion(user.id, currentQuestionId);
        setIsWrong(false);
        toast({
          title: "已从错题本移除"
        });
        // 清除缓存
        clearLearningCache();
      } else {
        // 直接添加到默认错题夹
        await wrongQuestionApi.addWrongQuestion(user.id, currentQuestionId, []);
        setIsWrong(true);
        
        // 清除缓存
        clearLearningCache();
        
        // 显示带有"修改错题夹"按钮的toast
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
      }
    } catch (error) {
      toast({
        title: "操作失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleWrongQuestionFolderSelect = async (folderIds: string[]) => {
    if (!currentQuestionId || !user?.id) return;

    try {
      // 先删除所有错题夹中的该题目
      await wrongQuestionApi.removeWrongQuestion(user.id, currentQuestionId);
      // 重新添加到选中的错题夹
      await wrongQuestionApi.addWrongQuestion(user.id, currentQuestionId, folderIds);
      setIsWrong(true);
      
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
    } catch (error) {
      toast({
        title: "操作失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleClear = () => {
    setQuestionText("");
    setQuestionImage(null);
    setAnswer("");
    setSolutionProcess("");
    setCurrentQuestionId(null);
    setIsFavorite(false);
    setIsWrong(false);
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = "";
    }
  };

  const handleStartSolving = () => {
    setIsStarted(true);
  };

  const handleBackToHome = () => {
    // 设置取消标记，阻止保存
    isCancelledRef.current = true;
    
    // 取消正在进行的请求
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    // 清空localStorage，不保存当前解题记录
    localStorage.removeItem('homeState');
    
    // 重置所有状态
    setIsStarted(false);
    setQuestionText("");
    setQuestionImage(null);
    setAnswer("");
    setSolutionProcess("");
    setCurrentQuestionId(null);
    setIsFavorite(false);
    setIsWrong(false);
    setErrorMessage(null);
    setIsLoading(false);
    setKnowledgeTypes([]);
    setGradeLevel("");
    setTextbookLocation("");
    setSolutions([]);
    setCurrentSolutionIndex(0);
  };

  // 串行生成3个思路（移动端优化）
  const handleGenerateMultipleSolutionsSequential = async () => {
    if (!questionText && !questionImage) {
      toast({
        title: "请先输入题目",
        variant: "destructive"
      });
      return;
    }

    if (!selectedApi) {
      toast({
        title: "请选择API",
        variant: "destructive"
      });
      return;
    }

    setIsGeneratingMultipleSolutions(true);
    isMainDisplayInitializedRef.current = false;
    
    // 初始化3个空思路
    const initialSolutions: Array<{answer: string, process: string}> = [
      { answer: '', process: '' },
      { answer: '', process: '' },
      { answer: '', process: '' }
    ];
    setSolutions(initialSolutions);
    setSolutionStatus(['pending', 'pending', 'pending']);
    
    try {
      // 定义三种不同的解题思路方向
      const approaches = [
        {
          name: "常规方法",
          description: "使用最直接、最常见的解题方法，适合初学者理解"
        },
        {
          name: "技巧方法",
          description: "使用巧妙的技巧或特殊方法，能够简化计算过程"
        },
        {
          name: "拓展方法",
          description: "从不同角度分析问题，可能涉及多种知识点的综合运用"
        }
      ];

      // 串行生成每个思路
      const generatedSolutions: Array<{answer: string, process: string}> = [];
      
      for (let i = 0; i < approaches.length; i++) {
        if (isCancelledRef.current) {
          console.log(`用户取消，停止生成思路${i + 1}`);
          break;
        }

        const approach = approaches[i];
        console.log(`开始生成思路${i + 1}: ${approach.name}`);
        
        // 更新当前思路状态为generating
        setSolutionStatus(prev => {
          const newStatus = [...prev];
          newStatus[i] = 'generating';
          return newStatus;
        });

        try {
          const result = await new Promise<{answer: string, process: string}>((resolve, reject) => {
            const systemPrompt = `你是一位经验丰富的教师，请用"${approach.name}"来解答这道题目。

【解题要求】
1. 解题思路：${approach.description}
2. 格式要求：
   - 每个步骤之间必须空一行
   - 使用清晰的标题标注每个步骤（如：## 步骤一、## 步骤二）
   - 重要公式或结论单独成行
   - 计算过程要详细，每一步都要说明
3. 内容要求：
   - 先说明本思路的核心思想
   - 详细展示解题步骤
   - 每步都要有充分的说明
   - 在最后明确标注"答案："

【格式示例】
## 思路说明
[说明本方法的核心思想]

## 步骤一：[步骤名称]
[详细说明]

## 步骤二：[步骤名称]
[详细说明]

## 步骤三：[步骤名称]
[详细说明]

答案：[最终答案]

知识类型：[知识点1,知识点2,知识点3]
年级阶段：[年级/阶段]
教材位置：[教材版本和章节]
年级：[具体年级，如小学、初中、高中、大学]
题目类型：[选择题/填空题/解答题/计算题/证明题等]
难度星级：[1-5的数字，1最简单，5最难]`;

            const messages: any[] = [];

            if (questionImage) {
              messages.push({
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: `${questionText || '请详细解答这道题目'}\n\n${systemPrompt}`
                  },
                  {
                    type: 'image_url',
                    image_url: {
                      url: questionImage
                    }
                  }
                ]
              });
            } else {
              messages.push({
                role: 'system',
                content: systemPrompt
              });
              messages.push({
                role: 'user',
                content: questionText
              });
            }

            let fullAnswer = "";
            let updateCount = 0;
            const UPDATE_THROTTLE = 10; // 每10次更新才刷新一次UI，减少重渲染

            sendChatStream({
              endpoint: selectedApi,
              apiId: import.meta.env.VITE_APP_ID,
              messages,
              onUpdate: (content: string) => {
                fullAnswer = content;
                updateCount++;
                
                // 节流更新UI，减少移动端卡顿
                if (updateCount % UPDATE_THROTTLE === 0) {
                  const parsed = parseAnswer(content);
                  setSolutions(prev => {
                    const newSolutions = [...prev];
                    newSolutions[i] = {
                      answer: parsed.answer,
                      process: parsed.process
                    };
                    return newSolutions;
                  });
                  
                  if (currentSolutionIndexRef.current === i) {
                    setAnswer(parsed.answer);
                    setSolutionProcess(parsed.process);
                  }
                }
              },
              onComplete: async () => {
                console.log(`思路${i + 1}生成完成`);
                
                const parsed = parseAnswer(fullAnswer);
                
                // 更新思路内容
                setSolutions(prev => {
                  const newSolutions = [...prev];
                  newSolutions[i] = {
                    answer: parsed.answer,
                    process: parsed.process
                  };
                  return newSolutions;
                });
                
                // 更新状态为completed
                setSolutionStatus(prev => {
                  const newStatus = [...prev];
                  newStatus[i] = 'completed';
                  return newStatus;
                });
                
                // 如果是第一个思路完成，自动显示
                if (i === 0 && !isMainDisplayInitializedRef.current) {
                  isMainDisplayInitializedRef.current = true;
                  setCurrentSolutionIndex(0);
                  currentSolutionIndexRef.current = 0;
                  setAnswer(parsed.answer);
                  setSolutionProcess(parsed.process);
                  
                  const knowledgeInfo = parseKnowledgeInfo(fullAnswer);
                  setKnowledgeTypes(knowledgeInfo.knowledgeTypes);
                  setGradeLevel(knowledgeInfo.gradeLevel);
                  setTextbookLocation(knowledgeInfo.textbookLocation);
                  setGrade(knowledgeInfo.grade);
                  setQuestionType(knowledgeInfo.questionType);
                  setDifficultyStars(knowledgeInfo.difficultyStars);
                } else if (currentSolutionIndexRef.current === i) {
                  setAnswer(parsed.answer);
                  setSolutionProcess(parsed.process);
                }
                
                resolve({
                  answer: parsed.answer,
                  process: parsed.process
                });
              },
              onError: (error: Error) => {
                console.error(`生成思路${i + 1}失败:`, error);
                
                setSolutionStatus(prev => {
                  const newStatus = [...prev];
                  newStatus[i] = 'pending';
                  return newStatus;
                });
                
                reject(error);
              }
            });
          });
          
          // 收集成功生成的结果
          generatedSolutions.push(result);
        } catch (error) {
          console.error(`思路${i + 1}生成失败:`, error);
          // 继续生成下一个思路
        }
      }

      // 保存题目到数据库
      if (generatedSolutions.length > 0 && !currentQuestionId && user?.id && !isCancelledRef.current) {
        try {
          const knowledgeInfo = parseKnowledgeInfo(generatedSolutions[0].process);
          const questionData = {
            user_id: user.id,
            question_text: questionText || null,
            question_image: questionImage || null,
            answer: generatedSolutions[0].answer || null,
            solution_process: generatedSolutions[0].process || null,
            knowledge_types: knowledgeInfo.knowledgeTypes.length > 0 ? knowledgeInfo.knowledgeTypes : null,
            grade_level: knowledgeInfo.gradeLevel || null,
            textbook_location: knowledgeInfo.textbookLocation || null,
            grade: knowledgeInfo.grade || null,
            question_type: knowledgeInfo.questionType || null,
            difficulty_stars: knowledgeInfo.difficultyStars || null,
            solutions: generatedSolutions
          };

          const savedQuestion = await questionApi.createQuestion(questionData);
          setCurrentQuestionId(savedQuestion.id);
          console.log("题目已保存到数据库，ID:", savedQuestion.id);
          
          // 清除学习记录缓存，确保新题目立即显示
          clearLearningCache();
        } catch (error) {
          console.error("保存题目失败:", error);
        }
      }

      toast({
        title: "生成完成",
        description: `已生成${generatedSolutions.length}个解题思路`
      });

    } catch (error) {
      console.error("生成多思路失败:", error);
      toast({
        title: "生成失败",
        description: "请检查网络连接后重试",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingMultipleSolutions(false);
    }
  };

  // 并行生成3个思路
  const handleGenerateMultipleSolutionsParallel = async () => {
    if (!questionText && !questionImage) {
      toast({
        title: "请先输入题目",
        variant: "destructive"
      });
      return;
    }

    if (!selectedApi) {
      toast({
        title: "请选择API",
        variant: "destructive"
      });
      return;
    }

    setIsGeneratingMultipleSolutions(true);
    isMainDisplayInitializedRef.current = false; // 重置标志
    
    // 初始化3个空思路，并设置状态为generating（立即开始生成）
    const initialSolutions: Array<{answer: string, process: string}> = [
      { answer: '', process: '' },
      { answer: '', process: '' },
      { answer: '', process: '' }
    ];
    setSolutions(initialSolutions);
    setSolutionStatus(['generating', 'generating', 'generating']);
    
    try {
      // 定义三种不同的解题思路方向
      const approaches = [
        {
          name: "常规方法",
          description: "使用最直接、最常见的解题方法，适合初学者理解"
        },
        {
          name: "技巧方法",
          description: "使用巧妙的技巧或特殊方法，能够简化计算过程"
        },
        {
          name: "拓展方法",
          description: "从不同角度分析问题，可能涉及多种知识点的综合运用"
        }
      ];

      // 并行生成3个不同思路的解答
      const promises = approaches.map((approach, i) => {
        return new Promise<{answer: string, process: string}>((resolve, reject) => {
          console.log(`开始生成思路${i + 1}: ${approach.name}`);
          
          const systemPrompt = `你是一位经验丰富的教师，请用"${approach.name}"来解答这道题目。

【解题要求】
1. 解题思路：${approach.description}
2. 格式要求：
   - 每个步骤之间必须空一行
   - 使用清晰的标题标注每个步骤（如：## 步骤一、## 步骤二）
   - 重要公式或结论单独成行
   - 计算过程要详细，每一步都要说明
3. 内容要求：
   - 先说明本思路的核心思想
   - 详细展示解题步骤
   - 每步都要有充分的说明
   - 在最后明确标注"答案："

【格式示例】
## 思路说明
[说明本方法的核心思想]

## 步骤一：[步骤名称]
[详细说明]

## 步骤二：[步骤名称]
[详细说明]

## 步骤三：[步骤名称]
[详细说明]

答案：[最终答案]

知识类型：[知识点1,知识点2,知识点3]
年级阶段：[年级/阶段]
教材位置：[教材版本和章节]
年级：[具体年级，如小学、初中、高中、大学]
题目类型：[选择题/填空题/解答题/计算题/证明题等]
难度星级：[1-5的数字，1最简单，5最难]`;

          const messages: any[] = [];

          if (questionImage) {
            messages.push({
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `${questionText || '请详细解答这道题目'}\n\n${systemPrompt}`
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: questionImage
                  }
                }
              ]
            });
          } else {
            messages.push({
              role: 'system',
              content: systemPrompt
            });
            messages.push({
              role: 'user',
              content: questionText
            });
          }

          let fullAnswer = "";
          let isCompleted = false;
          let hasError = false;

          sendChatStream({
            endpoint: selectedApi,
            apiId: import.meta.env.VITE_APP_ID,
            messages,
            onUpdate: (content: string) => {
              fullAnswer = content;
              
              // 实时更新当前思路的内容
              const parsed = parseAnswer(content);
              setSolutions(prev => {
                const newSolutions = [...prev];
                newSolutions[i] = {
                  answer: parsed.answer,
                  process: parsed.process
                };
                return newSolutions;
              });
              
              // 只有当用户正在查看当前思路时，才更新主显示区域
              // 这样可以避免用户切换到其他思路后被当前思路的更新覆盖
              if (currentSolutionIndexRef.current === i) {
                setAnswer(parsed.answer);
                setSolutionProcess(parsed.process);
              }
            },
            onComplete: async () => {
              isCompleted = true;
              console.log(`思路${i + 1}生成完成，内容长度: ${fullAnswer.length}`);
              
              const parsed = parseAnswer(fullAnswer);
              console.log(`思路${i + 1}解析结果 - 答案: ${parsed.answer.substring(0, 50)}..., 过程长度: ${parsed.process.length}`);
              
              // 更新当前思路状态为completed
              setSolutionStatus(prev => {
                const newStatus = [...prev];
                newStatus[i] = 'completed';
                return newStatus;
              });
              
              // 如果是第一个思路完成且主显示区域还未初始化，自动更新主显示区域
              if (i === 0 && !isMainDisplayInitializedRef.current) {
                isMainDisplayInitializedRef.current = true;
                setCurrentSolutionIndex(0);
                currentSolutionIndexRef.current = 0; // 同步更新 ref
                setAnswer(parsed.answer);
                setSolutionProcess(parsed.process);
                
                // 解析知识信息
                const knowledgeInfo = parseKnowledgeInfo(fullAnswer);
                setKnowledgeTypes(knowledgeInfo.knowledgeTypes);
                setGradeLevel(knowledgeInfo.gradeLevel);
                setTextbookLocation(knowledgeInfo.textbookLocation);
                setGrade(knowledgeInfo.grade);
                setQuestionType(knowledgeInfo.questionType);
                setDifficultyStars(knowledgeInfo.difficultyStars);
              } else if (currentSolutionIndexRef.current === i) {
                // 如果用户正在查看当前思路，更新显示内容
                setAnswer(parsed.answer);
                setSolutionProcess(parsed.process);
              }
              
              resolve({
                answer: parsed.answer,
                process: parsed.process
              });
            },
            onError: (error: Error) => {
              hasError = true;
              console.error(`生成思路${i + 1}失败:`, error);
              
              // 更新当前思路状态为pending（失败）
              setSolutionStatus(prev => {
                const newStatus = [...prev];
                newStatus[i] = 'pending';
                return newStatus;
              });
              
              reject(error);
            }
          });
        });
      });

      // 等待所有思路生成完成
      const results = await Promise.allSettled(promises);
      
      // 统计成功和失败的数量，并收集成功的结果
      let successCount = 0;
      let failCount = 0;
      const successfulSolutions: Array<{answer: string, process: string}> = [];
      
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          successCount++;
          successfulSolutions.push(result.value);
          console.log(`思路${index + 1}成功完成`);
        } else {
          failCount++;
          console.error(`思路${index + 1}失败:`, result.reason);
        }
      });

      console.log(`并行生成完成，成功: ${successCount}个，失败: ${failCount}个`);

      // 保存题目到数据库（如果还没有保存）
      if (successCount > 0 && !currentQuestionId && user?.id && !isCancelledRef.current) {
        try {
          const knowledgeInfo = parseKnowledgeInfo(successfulSolutions[0].process);
          
          const question = await questionApi.createQuestion({
            question_text: questionText,
            question_image: questionImage || null,
            answer: successfulSolutions[0].answer,
            solutions: successfulSolutions,
            api_used: selectedApi,
            user_id: user.id,
            grade: knowledgeInfo.grade || null,
            knowledge_types: knowledgeInfo.knowledgeTypes.length > 0 ? knowledgeInfo.knowledgeTypes : null,
            question_type: knowledgeInfo.questionType || null,
            difficulty_stars: knowledgeInfo.difficultyStars > 0 ? knowledgeInfo.difficultyStars : null
          });
          
          setCurrentQuestionId(question.id);
          console.log("题目已保存，ID:", question.id);
          
          // 清除学习记录缓存，确保新题目立即显示
          clearLearningCache();
        } catch (error) {
          console.error("保存题目失败:", error);
        }
      }
      
      if (successCount > 0) {
        toast({
          title: "多思路生成完成",
          description: `已成功生成${successCount}种解题思路`
        });
      } else {
        // 所有思路都失败了
        toast({
          title: "生成失败",
          description: "所有思路生成均失败，请检查网络或重试",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error("生成多思路失败:", error);
      toast({
        title: "生成失败",
        description: error instanceof Error ? error.message : "未知错误",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingMultipleSolutions(false);
    }
  };

  // 生成多思路解题
  const handleGenerateMultipleSolutions = async () => {
    if (!questionText && !questionImage) {
      toast({
        title: "请先输入题目",
        variant: "destructive"
      });
      return;
    }

    if (!selectedApi) {
      toast({
        title: "请选择API",
        variant: "destructive"
      });
      return;
    }

    setIsGeneratingMultipleSolutions(true);
    const newSolutions: Array<{answer: string, process: string}> = [];

    try {
      // 定义三种不同的解题思路方向
      const approaches = [
        {
          name: "常规方法",
          description: "使用最直接、最常见的解题方法，适合初学者理解"
        },
        {
          name: "技巧方法",
          description: "使用巧妙的技巧或特殊方法，能够简化计算过程"
        },
        {
          name: "拓展方法",
          description: "从不同角度分析问题，可能涉及多种知识点的综合运用"
        }
      ];

      // 生成3个不同思路的解答
      for (let i = 0; i < 3; i++) {
        const approach = approaches[i];
        console.log(`开始生成思路${i + 1}: ${approach.name}`);
        
        const systemPrompt = `你是一位经验丰富的教师，请用"${approach.name}"来解答这道题目。

【解题要求】
1. 解题思路：${approach.description}
2. 格式要求：
   - 每个步骤之间必须空一行
   - 使用清晰的标题标注每个步骤（如：## 步骤一、## 步骤二）
   - 重要公式或结论单独成行
   - 计算过程要详细，每一步都要说明
3. 内容要求：
   - 先说明本思路的核心思想
   - 详细展示解题步骤
   - 每步都要有充分的说明
   - 在最后明确标注"答案："

【格式示例】
## 思路说明
[说明本方法的核心思想]

## 步骤一：[步骤名称]
[详细说明]

## 步骤二：[步骤名称]
[详细说明]

## 步骤三：[步骤名称]
[详细说明]

答案：[最终答案]`;

        const messages: any[] = [];

        if (questionImage) {
          messages.push({
            role: 'user',
            content: [
              {
                type: 'text',
                text: `${questionText || '请详细解答这道题目'}\n\n${systemPrompt}`
              },
              {
                type: 'image_url',
                image_url: {
                  url: questionImage
                }
              }
            ]
          });
        } else {
          messages.push({
            role: 'system',
            content: systemPrompt
          });
          messages.push({
            role: 'user',
            content: questionText
          });
        }

        let fullAnswer = "";
        let isCompleted = false;
        let hasError = false;

        // 使用Promise包装sendChatStream，确保等待完成
        await new Promise<void>((resolve, reject) => {
          sendChatStream({
            endpoint: selectedApi,
            apiId: import.meta.env.VITE_APP_ID,
            messages,
            onUpdate: (content: string) => {
              fullAnswer = content;
            },
            onComplete: async () => {
              isCompleted = true;
              console.log(`思路${i + 1}生成完成，内容长度: ${fullAnswer.length}`);
              
              const parsed = parseAnswer(fullAnswer);
              console.log(`思路${i + 1}解析结果 - 答案: ${parsed.answer.substring(0, 50)}..., 过程长度: ${parsed.process.length}`);
              
              newSolutions.push({
                answer: parsed.answer,
                process: parsed.process
              });
              
              resolve();
            },
            onError: (error: Error) => {
              hasError = true;
              console.error(`生成思路${i + 1}失败:`, error);
              reject(error);
            }
          });

          // 设置超时，防止无限等待
          setTimeout(() => {
            if (!isCompleted && !hasError) {
              console.warn(`思路${i + 1}生成超时`);
              reject(new Error(`思路${i + 1}生成超时`));
            }
          }, 60000); // 60秒超时
        });

        console.log(`思路${i + 1}处理完成，当前已生成${newSolutions.length}个思路`);
      }

      console.log(`所有思路生成完成，共${newSolutions.length}个思路`);

      if (newSolutions.length > 0) {
        setSolutions(newSolutions);
        setCurrentSolutionIndex(0);
        setAnswer(newSolutions[0].answer);
        setSolutionProcess(newSolutions[0].process);
        
        // 如果已有题目ID，更新数据库中的solutions字段
        if (currentQuestionId && user?.id) {
          try {
            await questionApi.updateQuestion(currentQuestionId, {
              solutions: newSolutions
            });
          } catch (error) {
            console.error("保存多思路失败:", error);
          }
        }
        
        toast({
          title: "多思路生成成功",
          description: `已生成${newSolutions.length}种解题思路`
        });
      } else {
        toast({
          title: "生成失败",
          description: "未能生成任何思路，请重试",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error("生成多思路失败:", error);
      toast({
        title: "生成失败",
        description: error instanceof Error ? error.message : "请稍后重试",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingMultipleSolutions(false);
    }
  };

  // 切换思路
  const handleSwitchSolution = (index: number) => {
    if (index >= 0 && index < solutions.length) {
      setCurrentSolutionIndex(index);
      currentSolutionIndexRef.current = index; // 同步更新 ref
      setAnswer(solutions[index].answer);
      setSolutionProcess(solutions[index].process);
    }
  };

  const renderDifficultyStars = () => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`h-5 w-5 ${
              star <= difficultyStars
                ? "fill-yellow-400 text-yellow-400"
                : "text-gray-300"
            }`}
          />
        ))}
        <span className="ml-2 text-sm text-muted-foreground">
          难度等级
        </span>
      </div>
    );
  };

  if (!isStarted) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-4">
        <div className="text-center space-y-6 max-w-2xl">
          <div className="space-y-4">
            <h1 className="text-5xl md:text-6xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
              慧解
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground">
              智能解题助手，让学习更高效
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-8">
            <div className="flex flex-col items-center space-y-2 p-4">
              <div className="h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                <Camera className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="font-semibold">拍照解题</h3>
              <p className="text-sm text-muted-foreground text-center">
                随时随地拍照上传题目
              </p>
            </div>
            <div className="flex flex-col items-center space-y-2 p-4">
              <div className="h-12 w-12 rounded-full bg-purple-100 dark:bg-purple-900 flex items-center justify-center">
                <Sparkles className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <h3 className="font-semibold">AI智能分析</h3>
              <p className="text-sm text-muted-foreground text-center">
                多模态理解，精准解答
              </p>
            </div>
            <div className="flex flex-col items-center space-y-2 p-4">
              <div className="h-12 w-12 rounded-full bg-pink-100 dark:bg-pink-900 flex items-center justify-center">
                <BookX className="h-6 w-6 text-pink-600 dark:text-pink-400" />
              </div>
              <h3 className="font-semibold">学习追踪</h3>
              <p className="text-sm text-muted-foreground text-center">
                记录学习轨迹，巩固知识
              </p>
            </div>
          </div>

          <Button
            size="lg"
            onClick={handleStartSolving}
            className="text-lg px-8 py-6 h-auto"
          >
            <Sparkles className="mr-2 h-5 w-5" />
            开始解题
          </Button>
        </div>
      </div>
    );
  }

  // 题目列表页面
  if (showQuestionList) {
    if (selectedQuestion) {
      return (
        <div className="container mx-auto px-4 py-4 md:py-8 max-w-6xl">
          <div className="mb-4">
            <Button variant="ghost" onClick={() => setSelectedQuestion(null)}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回列表
            </Button>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>题目详情</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 题目图片 */}
              {selectedQuestion.question_image && (
                <div className="w-full border-b pb-6">
                  <img
                    src={selectedQuestion.question_image}
                    alt="题目"
                    className="w-full rounded-lg shadow-sm"
                  />
                </div>
              )}
              
              {/* 题目文本 */}
              {selectedQuestion.question_text && (
                <div className="border-b pb-6">
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    <span className="h-5 w-1 bg-primary rounded-full"></span>
                    题目
                  </h3>
                  <div className="text-base leading-relaxed pl-4">
                    <LatexRenderer content={selectedQuestion.question_text} />
                  </div>
                </div>
              )}
              
              {/* 解题过程 */}
              {selectedQuestion.description && (
                <div className="border-b pb-6">
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    <span className="h-5 w-1 bg-primary rounded-full"></span>
                    解题过程
                  </h3>
                  <div className="pl-4 prose prose-sm max-w-none dark:prose-invert">
                    <ReactMarkdown
                      remarkPlugins={[remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                    >
                      {selectedQuestion.description}
                    </ReactMarkdown>
                  </div>
                </div>
              )}
              
              {/* 最终答案 */}
              {selectedQuestion.answer && (
                <div className="border-b pb-6">
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    <span className="h-5 w-1 bg-primary rounded-full"></span>
                    最终答案
                  </h3>
                  <div className="pl-4 prose prose-sm max-w-none dark:prose-invert bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30 p-4 rounded-lg border-2 border-primary/20">
                    <ReactMarkdown
                      remarkPlugins={[remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                    >
                      {selectedQuestion.answer}
                    </ReactMarkdown>
                  </div>
                </div>
              )}
              
              {/* 知识信息 */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <span className="h-5 w-1 bg-primary rounded-full"></span>
                  知识信息
                </h3>
                <div className="pl-4 space-y-4">
                  {selectedQuestion.knowledge_types && selectedQuestion.knowledge_types.length > 0 && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">知识内容类型</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedQuestion.knowledge_types.map((type, index) => (
                          <span
                            key={index}
                            className="px-3 py-1.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full text-sm font-medium cursor-pointer hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedKnowledgeType(type);
                              setSelectedQuestion(null);
                              setShowQuestionList(true);
                            }}
                          >
                            {type}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {selectedQuestion.grade && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">年级</p>
                      <span className="px-3 py-1.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-sm font-medium inline-block cursor-pointer hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors">
                        {selectedQuestion.grade}
                      </span>
                    </div>
                  )}
                  
                  {selectedQuestion.question_type && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">题目类型</p>
                      <span className="px-3 py-1.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-full text-sm font-medium inline-block cursor-pointer hover:bg-purple-200 dark:hover:bg-purple-900/50 transition-colors">
                        {selectedQuestion.question_type}
                      </span>
                    </div>
                  )}
                  
                  {selectedQuestion.difficulty_stars && selectedQuestion.difficulty_stars > 0 && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">难度星级</p>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, index) => (
                          <span
                            key={index}
                            className={`text-xl ${
                              index < selectedQuestion.difficulty_stars
                                ? 'text-yellow-500'
                                : 'text-gray-300 dark:text-gray-600'
                            }`}
                          >
                            ★
                          </span>
                        ))}
                        <span className="ml-2 text-sm text-muted-foreground">
                          ({selectedQuestion.difficulty_stars}/5)
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <div className="container mx-auto px-4 py-4 md:py-8 max-w-6xl">
        <div className="mb-4">
          <Button variant="ghost" onClick={() => setShowQuestionList(false)}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            返回解题
          </Button>
        </div>
        <div className="mb-6">
          <h2 className="text-2xl font-bold mb-2">知识类型：{selectedKnowledgeType}</h2>
          <p className="text-muted-foreground">共找到 {filteredQuestions.length} 道相关题目</p>
        </div>
        {isLoadingQuestions ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : filteredQuestions.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">暂无相关题目</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredQuestions.map((question) => (
              <Card
                key={question.id}
                className="group hover:shadow-lg transition-all duration-200 cursor-pointer overflow-hidden"
                onClick={() => setSelectedQuestion(question)}
              >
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
                <CardContent className="p-4 space-y-2">
                  <p className="text-sm font-medium line-clamp-2">
                    {question.question_text || "图片题目"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(question.created_at), 'yyyy-MM-dd HH:mm', { locale: zhCN })}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-4 md:py-8 max-w-6xl">
      {errorMessage && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>{errorMessage}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={() => setErrorMessage(null)}
            >
              <X className="h-4 w-4" />
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="mb-4 flex items-center justify-between">
        <Button variant="ghost" onClick={handleBackToHome}>
          ← 返回
        </Button>
        <Select value={selectedApi} onValueChange={setSelectedApi}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="选择API" />
          </SelectTrigger>
          <SelectContent>
            {apis.map((api) => (
              <SelectItem key={api.id} value={api.endpoint}>
                {api.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-6">
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div>
              <Textarea
                placeholder="请输入题目文本（可选）..."
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                className="min-h-[120px] resize-none"
              />
            </div>

            {questionImage && (
              <div className="relative">
                <img
                  src={questionImage}
                  alt="题目图片"
                  className="w-full max-h-[400px] object-contain rounded-lg border"
                />
                <Button
                  size="icon"
                  variant="destructive"
                  className="absolute top-2 right-2"
                  onClick={() => setQuestionImage(null)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageUpload}
                className="hidden"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <Button
                variant="outline"
                onClick={() => cameraInputRef.current?.click()}
                className="w-full"
              >
                <Camera className="mr-2 h-4 w-4" />
                拍照
              </Button>
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="w-full"
              >
                <Upload className="mr-2 h-4 w-4" />
                上传图片
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isLoading}
                className="w-full md:col-span-1 col-span-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    解题中...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    开始解题
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {(answer || solutionProcess || isLoading) && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between flex-wrap gap-2">
                <span>解题结果</span>
                <div className="flex items-center gap-2 ml-auto">
                  {difficultyStars > 0 && renderDifficultyStars()}
                  {currentQuestionId && !isGeneratingMultipleSolutions && solutionStatus.every(s => s === 'completed') && (
                    <>
                      <Button
                        size="icon"
                        variant={isFavorite ? "default" : "outline"}
                        onClick={handleAddToFavorites}
                      >
                        <Star className={`h-4 w-4 ${isFavorite ? "fill-current" : ""}`} />
                      </Button>
                      <Button
                        size="icon"
                        variant={isWrong ? "default" : "outline"}
                        onClick={handleAddToWrongQuestions}
                      >
                        <BookX className={`h-4 w-4 ${isWrong ? "fill-current" : ""}`} />
                      </Button>
                      <QuoteQuestionDialog
                        question={{
                          id: currentQuestionId,
                          user_id: user?.id || '',
                          question_text: questionText,
                          question_image: questionImage,
                          answer: solutionProcess && answer 
                            ? `${solutionProcess}\n\n最终答案：${answer}` 
                            : (solutionProcess || answer || ''),
                          api_used: selectedApi,
                          description: solutionProcess,
                          knowledge_types: knowledgeTypes,
                          grade_level: gradeLevel || null,
                          textbook_location: textbookLocation || null,
                          grade: grade || null,
                          question_type: questionType || null,
                          difficulty_stars: difficultyStars || null,
                          grade_tags: null,
                          knowledge_type_tags: null,
                          question_type_tags: null,
                          difficulty_star_tags: null,
                          solutions: solutions.length > 0 ? solutions : null,
                          is_deleted: false,
                          deleted_at: null,
                          created_at: new Date().toISOString()
                        }}
                      />
                    </>
                  )}
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {solutionProcess && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-4">
                    <h3 className="text-lg font-semibold text-primary flex items-center gap-2">
                      <span className="h-6 w-1 bg-primary rounded-full"></span>
                      解题过程
                      {isLoading && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
                    </h3>
                    
                    {/* 多思路切换按钮 - 默认显示3个思路 */}
                    <div className="flex items-center gap-2">
                      {solutions.length > 0 && (
                        <div className="flex items-center gap-2 flex-wrap">
                          {solutions.map((_, index) => {
                            const approachNames = ["常规方法", "技巧方法", "拓展方法"];
                            const status = solutionStatus[index];
                            const isGenerating = status === 'generating';
                            const isCompleted = status === 'completed';
                            
                            return (
                              <Button
                                key={index}
                                variant={currentSolutionIndex === index ? "default" : "outline"}
                                size="sm"
                                onClick={() => handleSwitchSolution(index)}
                                className="min-w-[100px] relative"
                                title={approachNames[index]}
                                disabled={!isCompleted && !isGenerating}
                              >
                                {isGenerating && (
                                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                )}
                                思路{index + 1}
                                <span className="ml-1 text-xs opacity-70">
                                  ({approachNames[index]})
                                </span>
                                {isCompleted && (
                                  <span className="ml-1 text-xs">✓</span>
                                )}
                              </Button>
                            );
                          })}
                        </div>
                      )}
                      
                      {/* 移除了"生成多思路"按钮，现在默认生成3个思路 */}
                    </div>
                  </div>
                  
                  <div className="pl-4 space-y-4">
                    <div className="prose prose-sm max-w-none dark:prose-invert">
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
                            <p className="my-4 leading-relaxed text-base" {...props} />
                          ),
                          ul: ({node, ...props}) => (
                            <ul className="my-4 ml-6 list-disc space-y-3" {...props} />
                          ),
                          ol: ({node, ...props}) => (
                            <ol className="my-4 ml-6 list-decimal space-y-3" {...props} />
                          ),
                          li: ({node, ...props}) => (
                            <li className="leading-relaxed pl-2" {...props} />
                          ),
                          code: ({node, inline, ...props}: any) => 
                            inline ? (
                              <code className="px-1.5 py-0.5 bg-muted rounded text-sm font-mono" {...props} />
                            ) : (
                              <code className="block p-4 bg-muted rounded-lg text-sm font-mono overflow-x-auto my-4" {...props} />
                            ),
                          blockquote: ({node, ...props}) => (
                            <blockquote className="border-l-4 border-primary pl-4 my-4 py-2 italic text-muted-foreground bg-muted/30 rounded-r" {...props} />
                          ),
                          hr: ({node, ...props}) => (
                            <hr className="my-8 border-t-2 border-muted" {...props} />
                          ),
                          strong: ({node, ...props}) => (
                            <strong className="font-bold text-primary" {...props} />
                          ),
                        }}
                      >
                        {solutionProcess}
                      </ReactMarkdown>
                    </div>
                  </div>
                </div>
              )}

              {!solutionProcess && isLoading && (
                <div className="flex flex-col items-center justify-center py-12 space-y-4">
                  <Loader2 className="h-12 w-12 animate-spin text-primary" />
                  <p className="text-muted-foreground">AI正在分析题目...</p>
                </div>
              )}

              {answer && !isLoading && (
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-primary flex items-center gap-2">
                    <span className="h-6 w-1 bg-primary rounded-full"></span>
                    最终答案
                  </h3>
                  <div className="pl-4 prose prose-sm max-w-none dark:prose-invert bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30 p-6 rounded-lg border-2 border-primary/20">
                    <div className="text-lg font-semibold text-primary">
                      <ReactMarkdown
                        remarkPlugins={[remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {answer}
                      </ReactMarkdown>
                    </div>
                  </div>
                </div>
              )}

              {(knowledgeTypes.length > 0 || gradeLevel || textbookLocation || grade || questionType || difficultyStars > 0) && !isLoading && (
                <div className="space-y-3 mt-6">
                  <h3 className="text-lg font-semibold text-primary flex items-center gap-2">
                    <span className="h-6 w-1 bg-primary rounded-full"></span>
                    知识信息
                  </h3>
                  <div className="pl-4 space-y-3">
                    {knowledgeTypes.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">知识内容类型</p>
                        <div className="flex flex-wrap gap-2">
                          {knowledgeTypes.map((type, index) => (
                            <TagBadge key={index} tag={type} />
                          ))}
                        </div>
                      </div>
                    )}
                    {grade && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-1">年级</p>
                        <span 
                          className="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-sm font-medium inline-block"
                        >
                          {grade}
                        </span>
                      </div>
                    )}
                    {questionType && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-1">题目类型</p>
                        <span 
                          className="px-3 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-full text-sm font-medium inline-block"
                        >
                          {questionType}
                        </span>
                      </div>
                    )}
                    {difficultyStars > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-1">难度星级</p>
                        <div 
                          className="flex items-center gap-1 cursor-pointer hover:opacity-80 transition-opacity inline-flex"
                          onClick={() => {
                            navigate(`/forum/search-results?q=难度${difficultyStars}星`);
                          }}
                        >
                          {Array.from({ length: 5 }).map((_, index) => (
                            <span
                              key={index}
                              className={`text-xl ${
                                index < difficultyStars
                                  ? 'text-yellow-500'
                                  : 'text-gray-300 dark:text-gray-600'
                              }`}
                            >
                              ★
                            </span>
                          ))}
                          <span className="ml-2 text-sm text-muted-foreground">
                            ({difficultyStars}/5)
                          </span>
                        </div>
                      </div>
                    )}
                    {gradeLevel && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-1">相关年级/阶段</p>
                        <p className="text-base">{gradeLevel}</p>
                      </div>
                    )}
                    {textbookLocation && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-1">相关教材位置</p>
                        <p className="text-base">{textbookLocation}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {showFolderSelector && (
        <FavoriteFolderSelector
          folders={favoriteFolders}
          onSelect={handleFolderSelect}
          onClose={() => setShowFolderSelector(false)}
          onCreateFolder={handleCreateFavoriteFolder}
        />
      )}

      {showWrongQuestionFolderSelector && (
        <WrongQuestionFolderSelector
          folders={wrongQuestionFolders}
          onSelect={handleWrongQuestionFolderSelect}
          onClose={() => setShowWrongQuestionFolderSelector(false)}
          onCreateFolder={handleCreateWrongQuestionFolder}
        />
      )}
    </div>
  );
}
