import { useState, useEffect } from "react";
import { useAuth } from "miaoda-auth-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { Database, Download, Eye, Trash2, Search, Settings, Plus } from "lucide-react";
import { profileApi, globalQuestionApi, apiRecordConfigApi, apiConfigApi } from "@/db/api";
import type { Profile, GlobalQuestion, ApiRecordConfig, ApiConfig } from "@/types/types";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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

// 缓存配置
const CACHE_DURATION = 5 * 60 * 1000; // 5分钟
let cachedQuestions: GlobalQuestion[] | null = null;
let cacheTimestamp = 0;

export default function DatabaseManagement() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [currentUserProfile, setCurrentUserProfile] = useState<Profile | null>(null);
  const [globalQuestions, setGlobalQuestions] = useState<GlobalQuestion[]>([]);
  const [filteredQuestions, setFilteredQuestions] = useState<GlobalQuestion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showQuestionDialog, setShowQuestionDialog] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<GlobalQuestion | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  
  // API配置相关状态
  const [apiConfigs, setApiConfigs] = useState<ApiRecordConfig[]>([]);
  const [showApiConfigDialog, setShowApiConfigDialog] = useState(false);
  const [availableApis, setAvailableApis] = useState<ApiConfig[]>([]);
  const [selectedApiId, setSelectedApiId] = useState<string>("");

  useEffect(() => {
    if (user?.id) {
      checkPermission();
    }
  }, [user]);

  useEffect(() => {
    filterQuestions();
  }, [globalQuestions, searchTerm]);

  const checkPermission = async () => {
    if (!user?.id) return;

    try {
      const profile = await profileApi.getProfile(user.id);
      setCurrentUserProfile(profile);

      if (!profile || (profile.role !== 'admin' && profile.role !== 'master')) {
        toast({
          title: "权限不足",
          description: "只有管理员和Master可以访问此页面",
          variant: "destructive"
        });
        navigate('/');
        return;
      }

      // 并行加载数据以提高速度
      await Promise.all([
        loadGlobalQuestions(),
        profile.role === 'master' ? loadApiConfigs() : Promise.resolve(),
        loadAvailableApis()
      ]);
    } catch (error) {
      console.error("检查权限失败:", error);
      navigate('/');
    } finally {
      setIsLoading(false);
    }
  };

  const loadGlobalQuestions = async () => {
    try {
      // 检查缓存是否有效
      const now = Date.now();
      if (cachedQuestions && (now - cacheTimestamp) < CACHE_DURATION) {
        setGlobalQuestions(cachedQuestions);
        return;
      }

      const data = await globalQuestionApi.getAllGlobalQuestions();
      setGlobalQuestions(data);
      
      // 更新缓存
      cachedQuestions = data;
      cacheTimestamp = now;
    } catch (error) {
      console.error("加载全局题目数据失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载全局题目数据",
        variant: "destructive"
      });
    }
  };

  const filterQuestions = () => {
    if (!searchTerm.trim()) {
      setFilteredQuestions(globalQuestions);
      return;
    }

    const term = searchTerm.toLowerCase();
    const filtered = globalQuestions.filter(q => 
      q.question_text?.toLowerCase().includes(term) ||
      q.answer?.toLowerCase().includes(term) ||
      q.knowledge_types?.some(kt => kt.toLowerCase().includes(term)) ||
      q.grade?.toLowerCase().includes(term) ||
      q.question_type?.toLowerCase().includes(term)
    );
    setFilteredQuestions(filtered);
  };

  const handleExportQuestions = async () => {
    try {
      const data = await globalQuestionApi.exportGlobalQuestions();
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `global_questions_${format(new Date(), 'yyyyMMdd_HHmmss')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({
        title: "导出成功",
        description: "题目数据已导出"
      });
    } catch (error) {
      console.error("导出失败:", error);
      toast({
        title: "导出失败",
        description: "无法导出题目数据",
        variant: "destructive"
      });
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    try {
      await globalQuestionApi.deleteGlobalQuestion(questionId);
      setGlobalQuestions(prev => prev.filter(q => q.id !== questionId));
      toast({
        title: "删除成功",
        description: "题目已删除"
      });
    } catch (error) {
      console.error("删除失败:", error);
      toast({
        title: "删除失败",
        description: "无法删除题目",
        variant: "destructive"
      });
    }
  };

  const loadApiConfigs = async () => {
    try {
      const data = await apiRecordConfigApi.getAll();
      setApiConfigs(data);
    } catch (error) {
      console.error("加载API配置失败:", error);
    }
  };

  const loadAvailableApis = async () => {
    try {
      const data = await apiConfigApi.getAllApis();
      setAvailableApis(data.filter(api => api.is_active));
    } catch (error) {
      console.error("加载可用API失败:", error);
    }
  };

  const handleAddApiConfig = async () => {
    if (!selectedApiId) {
      toast({
        title: "请选择API",
        variant: "destructive"
      });
      return;
    }

    const selectedApi = availableApis.find(api => api.id === selectedApiId);
    if (!selectedApi) return;

    try {
      await apiRecordConfigApi.create(selectedApi.name);
      await loadApiConfigs();
      setSelectedApiId("");
      setShowApiConfigDialog(false);
      toast({
        title: "添加成功"
      });
    } catch (error: any) {
      if (error.message?.includes('duplicate') || error.message?.includes('unique')) {
        toast({
          title: "API名称已存在",
          variant: "destructive"
        });
      } else {
        toast({
          title: "添加失败",
          description: "请稍后重试",
          variant: "destructive"
        });
      }
    }
  };

  const handleToggleApiConfig = async (id: string, currentEnabled: boolean) => {
    try {
      await apiRecordConfigApi.update(id, !currentEnabled);
      setApiConfigs(prev => prev.map(config => 
        config.id === id ? { ...config, is_enabled: !currentEnabled } : config
      ));
      toast({
        title: !currentEnabled ? "已启用记录" : "已停用记录"
      });
    } catch (error) {
      toast({
        title: "操作失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    }
  };

  const handleDeleteApiConfig = async (id: string) => {
    try {
      await apiRecordConfigApi.delete(id);
      setApiConfigs(prev => prev.filter(config => config.id !== id));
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

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8">
          <Skeleton className="h-9 w-48 mb-2" />
          <Skeleton className="h-5 w-96" />
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-8 w-64" />
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">数据库管理</h1>
        <p className="text-muted-foreground">
          {currentUserProfile?.role === 'master' 
            ? '管理和导出全局题目数据，配置API记录规则' 
            : '查看全局题目数据'}
        </p>
      </div>

      {/* API记录配置 - 只对Master显示 */}
      {currentUserProfile?.role === 'master' && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                <span>API记录配置</span>
                <span className="text-sm font-normal text-muted-foreground">
                  (控制哪些API的数据会被记录到数据库)
                </span>
              </div>
              <Button
                variant="default"
                size="sm"
                onClick={() => setShowApiConfigDialog(true)}
              >
                <Plus className="h-4 w-4 mr-1" />
                添加API
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {apiConfigs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                暂无API配置，点击"添加API"开始配置
              </div>
            ) : (
              <div className="space-y-3">
                {apiConfigs.map((config) => (
                  <div
                    key={config.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50"
                  >
                    <div className="flex-1">
                      <p className="font-medium">{config.api_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {config.is_enabled ? '正在记录数据' : '已停止记录'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Switch
                        checked={config.is_enabled}
                        onCheckedChange={() => handleToggleApiConfig(config.id, config.is_enabled)}
                      />
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>确认删除</AlertDialogTitle>
                            <AlertDialogDescription>
                              确定要删除这个API配置吗？此操作无法撤销。
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>取消</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDeleteApiConfig(config.id)}>确定</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              <span>全局题目数据库</span>
              <span className="text-sm font-normal text-muted-foreground">
                (共 {filteredQuestions.length} 道题目)
              </span>
            </div>
            <div className="flex gap-2">
              {currentUserProfile?.role === 'master' && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleExportQuestions}
                >
                  <Download className="h-4 w-4 mr-1" />
                  导出数据
                </Button>
              )}
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* 搜索框 */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="搜索题目、答案、知识类型、年级、题型..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              {searchTerm && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSearchTerm("")}
                >
                  清除
                </Button>
              )}
            </div>

            {/* 题目列表 */}
            {filteredQuestions.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                {searchTerm ? '未找到匹配的题目' : '暂无题目数据'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="sticky top-0 bg-background border-b">
                    <tr>
                      <th className="text-left py-3 px-4 font-medium">题目</th>
                      <th className="text-left py-3 px-4 font-medium">知识类型</th>
                      <th className="text-left py-3 px-4 font-medium">年级</th>
                      <th className="text-left py-3 px-4 font-medium">题型</th>
                      <th className="text-left py-3 px-4 font-medium">难度</th>
                      <th className="text-left py-3 px-4 font-medium">创建时间</th>
                      <th className="text-left py-3 px-4 font-medium">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredQuestions.map((question) => (
                      <tr key={question.id} className="border-b hover:bg-muted/50">
                        <td className="py-3 px-4 max-w-xs">
                          <div className="truncate">
                            {question.question_text || '图片题目'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {question.knowledge_types?.slice(0, 2).map((type, idx) => (
                              <span key={idx} className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded text-xs">
                                {type}
                              </span>
                            ))}
                            {(question.knowledge_types?.length || 0) > 2 && (
                              <span className="text-xs text-muted-foreground">+{(question.knowledge_types?.length || 0) - 2}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-sm">
                          {question.grade || '-'}
                        </td>
                        <td className="py-3 px-4 text-sm">
                          {question.question_type || '-'}
                        </td>
                        <td className="py-3 px-4">
                          {question.difficulty_stars ? (
                            <div className="flex items-center gap-1">
                              {Array.from({ length: question.difficulty_stars }).map((_, idx) => (
                                <span key={idx} className="text-yellow-500">★</span>
                              ))}
                            </div>
                          ) : '-'}
                        </td>
                        <td className="py-3 px-4 text-sm text-muted-foreground">
                          {format(new Date(question.created_at), 'yyyy-MM-dd', { locale: zhCN })}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedQuestion(question);
                                setShowQuestionDialog(true);
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {currentUserProfile?.role === 'master' && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                  >
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>确认删除</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      确定要删除这道题目吗？此操作无法撤销。
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>取消</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleDeleteQuestion(question.id)}>确定</AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 题目详情对话框 */}
      <Dialog open={showQuestionDialog} onOpenChange={setShowQuestionDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>题目详情</DialogTitle>
            <DialogDescription>
              查看题目的完整信息
            </DialogDescription>
          </DialogHeader>
          {selectedQuestion && (
            <div className="space-y-6">
              {selectedQuestion.question_image && (
                <div className="border-b pb-4">
                  <h3 className="font-semibold mb-2">题目图片</h3>
                  <img
                    src={selectedQuestion.question_image}
                    alt="题目"
                    className="w-full rounded-lg"
                  />
                </div>
              )}
              
              {selectedQuestion.question_text && (
                <div className="border-b pb-4">
                  <h3 className="font-semibold mb-2">题目文本</h3>
                  <p className="text-base leading-relaxed">{selectedQuestion.question_text}</p>
                </div>
              )}
              
              {selectedQuestion.description && (
                <div className="border-b pb-4">
                  <h3 className="font-semibold mb-2">解题过程</h3>
                  <div className="prose prose-sm max-w-none dark:prose-invert">
                    {selectedQuestion.description}
                  </div>
                </div>
              )}
              
              {selectedQuestion.answer && (
                <div className="border-b pb-4">
                  <h3 className="font-semibold mb-2">答案</h3>
                  <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30 p-4 rounded-lg border-2 border-primary/20">
                    {selectedQuestion.answer}
                  </div>
                </div>
              )}
              
              <div className="space-y-3">
                <h3 className="font-semibold">知识信息</h3>
                <div className="grid grid-cols-2 gap-4">
                  {selectedQuestion.knowledge_types && selectedQuestion.knowledge_types.length > 0 && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">知识类型</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedQuestion.knowledge_types.map((type, idx) => (
                          <span key={idx} className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full text-sm">
                            {type}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {selectedQuestion.grade && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">年级</p>
                      <span className="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-sm inline-block">
                        {selectedQuestion.grade}
                      </span>
                    </div>
                  )}
                  
                  {selectedQuestion.question_type && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">题目类型</p>
                      <span className="px-3 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-full text-sm inline-block">
                        {selectedQuestion.question_type}
                      </span>
                    </div>
                  )}
                  
                  {selectedQuestion.difficulty_stars && selectedQuestion.difficulty_stars > 0 && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">难度星级</p>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`text-xl ${
                              idx < selectedQuestion.difficulty_stars!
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
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 添加API配置对话框 */}
      <Dialog open={showApiConfigDialog} onOpenChange={setShowApiConfigDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>添加API配置</DialogTitle>
            <DialogDescription>
              从"我的设置"中选择需要记录数据的API
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Select value={selectedApiId} onValueChange={setSelectedApiId}>
                <SelectTrigger>
                  <SelectValue placeholder="请选择API" />
                </SelectTrigger>
                <SelectContent>
                  {availableApis.length === 0 ? (
                    <div className="p-2 text-sm text-muted-foreground text-center">
                      暂无可用API，请先在"我的设置"中添加
                    </div>
                  ) : (
                    availableApis.map(api => (
                      <SelectItem key={api.id} value={api.id}>
                        {api.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowApiConfigDialog(false);
                  setSelectedApiId("");
                }}
              >
                取消
              </Button>
              <Button onClick={handleAddApiConfig} disabled={!selectedApiId}>
                添加
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
