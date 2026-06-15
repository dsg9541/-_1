import { useState, useEffect } from "react";
import { useAuth } from "miaoda-auth-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, RotateCcw, Trash2, FileQuestion, MessageSquare } from "lucide-react";
import { trashApi } from "@/db/api";
import type { Question, ForumPostWithProfile } from "@/types/types";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import TagBadge from "@/components/common/TagBadge";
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

export default function Trash() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [deletedQuestions, setDeletedQuestions] = useState<Question[]>([]);
  const [deletedPosts, setDeletedPosts] = useState<ForumPostWithProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("questions");

  useEffect(() => {
    if (user?.id) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user?.id) return;

    try {
      setIsLoading(true);
      const [questions, posts] = await Promise.all([
        trashApi.getDeletedQuestions(user.id),
        trashApi.getDeletedPosts(user.id)
      ]);

      setDeletedQuestions(questions);
      setDeletedPosts(posts);
    } catch (error) {
      console.error("加载垃圾箱失败:", error);
      toast({
        title: "加载失败",
        description: "无法加载垃圾箱数据",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRestoreQuestion = async (questionId: string) => {
    try {
      await trashApi.restoreQuestion(questionId);
      toast({
        title: "恢复成功",
        description: "题目已恢复"
      });
      setDeletedQuestions(prev => prev.filter(q => q.id !== questionId));
    } catch (error) {
      console.error("恢复题目失败:", error);
      toast({
        title: "恢复失败",
        description: "无法恢复题目",
        variant: "destructive"
      });
    }
  };

  const handleRestorePost = async (postId: string) => {
    try {
      await trashApi.restorePost(postId);
      toast({
        title: "恢复成功",
        description: "帖子已恢复"
      });
      setDeletedPosts(prev => prev.filter(p => p.id !== postId));
    } catch (error) {
      console.error("恢复帖子失败:", error);
      toast({
        title: "恢复失败",
        description: "无法恢复帖子",
        variant: "destructive"
      });
    }
  };

  const handlePermanentlyDeleteQuestion = async (questionId: string) => {
    try {
      await trashApi.permanentlyDeleteQuestion(questionId);
      toast({
        title: "删除成功",
        description: "题目已永久删除"
      });
      setDeletedQuestions(prev => prev.filter(q => q.id !== questionId));
    } catch (error) {
      console.error("永久删除题目失败:", error);
      toast({
        title: "删除失败",
        description: "无法永久删除题目",
        variant: "destructive"
      });
    }
  };

  const handlePermanentlyDeletePost = async (postId: string) => {
    try {
      await trashApi.permanentlyDeletePost(postId);
      toast({
        title: "删除成功",
        description: "帖子已永久删除"
      });
      setDeletedPosts(prev => prev.filter(p => p.id !== postId));
    } catch (error) {
      console.error("永久删除帖子失败:", error);
      toast({
        title: "删除失败",
        description: "无法永久删除帖子",
        variant: "destructive"
      });
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-6">
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="mb-4"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回
        </Button>
        <h1 className="text-3xl font-bold mb-2">垃圾箱</h1>
        <p className="text-muted-foreground">查看和恢复已删除的题目和帖子</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="questions" className="flex items-center gap-2">
            <FileQuestion className="h-4 w-4" />
            题目 ({deletedQuestions.length})
          </TabsTrigger>
          <TabsTrigger value="posts" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            帖子 ({deletedPosts.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="questions" className="mt-6">
          {deletedQuestions.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FileQuestion className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">垃圾箱中没有已删除的题目</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {deletedQuestions.map((question) => (
                <Card key={question.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        {question.question_image && (
                          <img
                            src={question.question_image}
                            alt="题目"
                            className="w-full max-w-md rounded-lg border"
                          />
                        )}
                        {question.question_text && (
                          <p className="text-sm">{question.question_text}</p>
                        )}
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>
                            删除时间：{question.deleted_at ? format(new Date(question.deleted_at), 'PPP HH:mm', { locale: zhCN }) : '未知'}
                          </span>
                          {question.grade && <span>年级：{question.grade}</span>}
                          {question.question_type && <span>类型：{question.question_type}</span>}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRestoreQuestion(question.id)}
                        >
                          <RotateCcw className="mr-2 h-4 w-4" />
                          恢复
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="destructive"
                              size="sm"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>确认永久删除</AlertDialogTitle>
                              <AlertDialogDescription>
                                此操作无法撤销，题目将被永久删除。
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>取消</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handlePermanentlyDeleteQuestion(question.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                确定删除
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="posts" className="mt-6">
          {deletedPosts.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <MessageSquare className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">垃圾箱中没有已删除的帖子</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {deletedPosts.map((post) => (
                <Card key={post.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <h3 className="font-semibold text-lg">{post.title}</h3>
                        {post.content && (
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {post.content}
                          </p>
                        )}
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>
                            删除时间：{post.deleted_at ? format(new Date(post.deleted_at), 'PPP HH:mm', { locale: zhCN }) : '未知'}
                          </span>
                          <span>帖子ID：#{post.post_id}</span>
                          {post.tags && post.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 items-center">
                              <span>标签：</span>
                              {post.tags.map((tag, idx) => (
                                <TagBadge key={idx} tag={tag} size="sm" />
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRestorePost(post.id)}
                        >
                          <RotateCcw className="mr-2 h-4 w-4" />
                          恢复
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="destructive"
                              size="sm"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>确认永久删除</AlertDialogTitle>
                              <AlertDialogDescription>
                                此操作无法撤销，帖子将被永久删除。
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>取消</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handlePermanentlyDeletePost(post.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                确定删除
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
