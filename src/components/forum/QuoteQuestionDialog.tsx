import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "miaoda-auth-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Share2, X } from "lucide-react";
import { forumApi } from "@/db/api";
import { latexToText } from "@/lib/latex-utils";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { containsSensitiveWords, findSensitiveWords } from "@/utils/sensitive-words";
import type { Question } from "@/types/types";

interface QuoteQuestionDialogProps {
  question: Question;
  trigger?: React.ReactNode;
}

// 解析答案和解题过程
const parseAnswer = (fullAnswer: string): { answer: string; process: string } => {
  if (!fullAnswer) {
    return { answer: '', process: '' };
  }

  // 更全面的答案标记模式
  const answerPatterns = [
    /(?:最终答案|答案|ANSWER|Final Answer)[：:]\s*([^\n]+)/i,
    /(?:^|\n)(?:所以|因此|故|综上所述|综上|即)[，,、\s]*(?:答案|最终答案)[为是]?[：:]\s*([^\n]+)/i,
    /(?:^|\n)答案[为是]?[：:]\s*([^\n]+)/i,
    /(?:^|\n)最终答案[为是]?[：:]\s*([^\n]+)/i,
  ];
  
  let answer = '';
  let answerIndex = -1;
  let matchLength = 0;
  
  // 尝试匹配答案标记
  for (const pattern of answerPatterns) {
    const match = fullAnswer.match(pattern);
    if (match) {
      answer = match[match.length - 1].trim(); // 获取最后一个捕获组
      answerIndex = match.index || 0;
      matchLength = match[0].length;
      break;
    }
  }
  
  // 清理答案格式
  if (answer) {
    // 移除开头的连接词
    answer = answer.replace(/^(所以|因此|故|综上所述|综上|即)[，,、\s]*/g, '');
    
    // 处理选择题答案
    const choiceMatch = answer.match(/^([A-D])[、\.,，\s]/i);
    if (choiceMatch) {
      answer = choiceMatch[1].toUpperCase();
    } else if (/^[A-D]$/i.test(answer)) {
      answer = answer.toUpperCase();
    }
    
    // 移除末尾的句号
    answer = answer.replace(/[。\.]+$/g, '');
    
    // 如果答案太长，尝试提取等号后的内容
    if (answer.length > 50) {
      const equalMatch = answer.match(/[=＝]\s*(.+)$/);
      if (equalMatch) {
        answer = equalMatch[1].trim();
      }
      // 如果还是太长，截断
      if (answer.length > 50) {
        answer = answer.substring(0, 50) + '...';
      }
    }
  }
  
  let process = '';
  
  if (answer && answerIndex >= 0) {
    // 找到了答案标记，解题过程是答案标记之前的所有内容
    process = fullAnswer.substring(0, answerIndex).trim();
    
    // 如果解题过程为空，但答案标记后面还有内容，可能整个答案标记之前的内容都是过程
    if (!process && answerIndex > 0) {
      process = fullAnswer.substring(0, answerIndex).trim();
    }
  } else if (!answer) {
    // 没有找到明确的答案标记，尝试智能分割
    const lines = fullAnswer.split('\n').filter(line => line.trim());
    
    if (lines.length === 0) {
      return { answer: '', process: '' };
    }
    
    // 如果只有一行且很短，整个作为答案
    if (lines.length === 1 && fullAnswer.length < 100) {
      answer = fullAnswer.trim();
      process = '';
    } else {
      // 多行内容，尝试找到最后的答案行
      // 查找最后一行是否像答案（短且可能包含等号或选项）
      const lastLine = lines[lines.length - 1].trim();
      const isLikelyAnswer = 
        lastLine.length < 100 && 
        (lastLine.includes('=') || /^[A-D]$/i.test(lastLine) || /^\d+/.test(lastLine));
      
      if (isLikelyAnswer && lines.length > 1) {
        answer = lastLine;
        process = lines.slice(0, -1).join('\n').trim();
      } else {
        // 无法智能分割，将整个内容作为解题过程
        process = fullAnswer.trim();
        answer = '';
      }
    }
  }
  
  return { answer, process };
};

export default function QuoteQuestionDialog({ question, trigger }: QuoteQuestionDialogProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [customTag, setCustomTag] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentSolutionIndex, setCurrentSolutionIndex] = useState(0);

  // 从题目中解析答案和解题过程
  const parsed = question.solutions && question.solutions.length > 0 && currentSolutionIndex < question.solutions.length
    ? question.solutions[currentSolutionIndex]
    : (question.answer ? parseAnswer(question.answer) : { answer: '', process: '' });

  const { answer: parsedAnswer, process: parsedProcess } = parsed;

  // 从题目中提取标签
  const getQuestionTags = (): string[] => {
    const questionTags: string[] = [];
    
    if (question.grade) questionTags.push(question.grade);
    if (question.question_type) questionTags.push(question.question_type);
    if (question.knowledge_types && question.knowledge_types.length > 0) {
      questionTags.push(...question.knowledge_types);
    }
    if (question.difficulty_stars) {
      questionTags.push(`难度${question.difficulty_stars}星`);
    }
    
    return questionTags;
  };

  const handleAddTag = () => {
    const trimmedTag = customTag.trim();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      setTags([...tags, trimmedTag]);
      setCustomTag("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      toast({
        title: "请填写标题",
        description: "标题不能为空",
        variant: "destructive"
      });
      return;
    }

    // 敏感词检测
    if (containsSensitiveWords(title)) {
      const sensitiveWords = findSensitiveWords(title);
      toast({
        title: "标题包含敏感词",
        description: `请修改标题，检测到敏感词：${sensitiveWords.join('、')}`,
        variant: "destructive"
      });
      return;
    }

    if (content && containsSensitiveWords(content)) {
      const sensitiveWords = findSensitiveWords(content);
      toast({
        title: "内容包含敏感词",
        description: `请修改内容，检测到敏感词：${sensitiveWords.join('、')}`,
        variant: "destructive"
      });
      return;
    }

    if (!user?.id) {
      toast({
        title: "请先登录",
        variant: "destructive"
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const images: string[] = [];
      if (question.question_image) {
        images.push(question.question_image);
      }

      // 合并题目标签和自定义标签
      const questionTags = getQuestionTags();
      const allTags = [...new Set([...questionTags, ...tags])];

      // 转换LaTeX格式
      const convertedContent = content ? latexToText(content) : "";
      
      // 处理答案和解题过程
      let finalAnswer = parsedAnswer ? latexToText(parsedAnswer) : "";
      let finalSolution = parsedProcess ? latexToText(parsedProcess) : "";
      
      // 如果没有解析到解题过程，但有原始答案，将整个原始答案作为解题过程
      if (!finalSolution && question.answer) {
        finalSolution = latexToText(question.answer);
      }

      const post = await forumApi.createPost({
        user_id: user.id,
        title,
        content: convertedContent || null,
        answer: finalAnswer || null,
        solution: finalSolution || null,
        images: images.length > 0 ? images : null,
        referenced_question_id: question.id,
        tags: allTags.length > 0 ? allTags : null
      });

      toast({
        title: "发帖成功",
        description: "已成功引用题目发布帖子"
      });

      setTitle("");
      setContent("");
      setTags([]);
      setCustomTag("");
      setIsOpen(false);

      if (post?.id) {
        navigate(`/forum/${post.id}`);
      }
    } catch (error) {
      console.error("发帖失败:", error);
      toast({
        title: "发帖失败",
        description: "请稍后重试",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const questionTags = getQuestionTags();

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <Share2 className="h-4 w-4 mr-1" />
            分享到论坛
          </Button>
        )}
      </DialogTrigger>
      <DialogContent 
        className="max-w-3xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <DialogHeader>
          <DialogTitle>引用题目发帖</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* 题目预览 */}
          <div className="border rounded-lg p-4 bg-muted/30">
            <h3 className="text-sm font-semibold mb-2 text-muted-foreground">📚 引用的题目</h3>
            {question.question_image && (
              <div className="mb-3">
                <img
                  src={question.question_image}
                  alt="题目"
                  className="max-w-full rounded border"
                />
              </div>
            )}
            {question.question_text && (
              <div className="text-sm mb-2">
                <ReactMarkdown
                  remarkPlugins={[remarkMath]}
                  rehypePlugins={[rehypeKatex]}
                  components={{
                    h1: ({ node, ...props }) => <h1 className="text-base font-bold my-2" {...props} />,
                    h2: ({ node, ...props }) => <h2 className="text-base font-bold my-2" {...props} />,
                    h3: ({ node, ...props }) => <h3 className="text-base font-bold my-2" {...props} />,
                    h4: ({ node, ...props }) => <h4 className="text-base font-bold my-2" {...props} />,
                    h5: ({ node, ...props }) => <h5 className="text-base font-bold my-2" {...props} />,
                    h6: ({ node, ...props }) => <h6 className="text-base font-bold my-2" {...props} />,
                  }}
                >
                  {question.question_text}
                </ReactMarkdown>
              </div>
            )}
          </div>

          {/* 多思路切换按钮 */}
          {question.solutions && question.solutions.length > 1 && (
            <div className="flex gap-2 flex-wrap">
              {question.solutions.map((_, index) => (
                <Button
                  key={index}
                  variant={currentSolutionIndex === index ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCurrentSolutionIndex(index)}
                >
                  思路{index + 1}
                </Button>
              ))}
            </div>
          )}

          {/* 解题过程（只读，自动提取） */}
          {parsedProcess && (
            <div className="border-l-4 border-primary rounded-r-lg p-4 bg-primary/5">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-semibold text-primary flex items-center gap-2">
                  📝 解题过程
                </label>
                <span className="text-xs text-muted-foreground bg-background px-2 py-1 rounded">
                  自动提取，不可编辑
                </span>
              </div>
              <div className="text-sm whitespace-pre-wrap max-h-[300px] overflow-y-auto bg-background/50 p-3 rounded border">
                <ReactMarkdown
                  remarkPlugins={[remarkMath]}
                  rehypePlugins={[rehypeKatex]}
                  components={{
                    h1: ({ node, ...props }) => <h1 className="text-base font-bold my-2" {...props} />,
                    h2: ({ node, ...props }) => <h2 className="text-base font-bold my-2" {...props} />,
                    h3: ({ node, ...props }) => <h3 className="text-base font-bold my-2" {...props} />,
                    h4: ({ node, ...props }) => <h4 className="text-base font-bold my-2" {...props} />,
                    h5: ({ node, ...props }) => <h5 className="text-base font-bold my-2" {...props} />,
                    h6: ({ node, ...props }) => <h6 className="text-base font-bold my-2" {...props} />,
                  }}
                >
                  {parsedProcess}
                </ReactMarkdown>
              </div>
            </div>
          )}

          {/* 答案（只读，自动提取） */}
          {parsedAnswer && (
            <div className="border-l-4 border-green-500 rounded-r-lg p-4 bg-green-50 dark:bg-green-950/20">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-semibold text-green-700 dark:text-green-400 flex items-center gap-2">
                  💡 答案
                </label>
                <span className="text-xs text-muted-foreground bg-background px-2 py-1 rounded">
                  自动提取，不可编辑
                </span>
              </div>
              <div className="text-sm font-medium bg-background/50 p-3 rounded border">
                <ReactMarkdown
                  remarkPlugins={[remarkMath]}
                  rehypePlugins={[rehypeKatex]}
                  components={{
                    h1: ({ node, ...props }) => <h1 className="text-base font-bold my-2" {...props} />,
                    h2: ({ node, ...props }) => <h2 className="text-base font-bold my-2" {...props} />,
                    h3: ({ node, ...props }) => <h3 className="text-base font-bold my-2" {...props} />,
                    h4: ({ node, ...props }) => <h4 className="text-base font-bold my-2" {...props} />,
                    h5: ({ node, ...props }) => <h5 className="text-base font-bold my-2" {...props} />,
                    h6: ({ node, ...props }) => <h6 className="text-base font-bold my-2" {...props} />,
                  }}
                >
                  {parsedAnswer}
                </ReactMarkdown>
              </div>
            </div>
          )}

          {/* 如果没有解析到解题过程，显示提示 */}
          {!parsedProcess && !parsedAnswer && question.answer && (
            <div className="border rounded-lg p-4 bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-800">
              <div className="flex items-start gap-2">
                <span className="text-yellow-600 dark:text-yellow-400">⚠️</span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-yellow-800 dark:text-yellow-300 mb-1">
                    未能自动提取解题过程
                  </p>
                  <p className="text-xs text-yellow-700 dark:text-yellow-400">
                    系统无法从题目中自动分离解题过程和答案。原始内容将作为解题过程发布。
                  </p>
                  <div className="mt-2 text-xs bg-background/50 p-2 rounded border max-h-[150px] overflow-y-auto">
                    <ReactMarkdown
                      remarkPlugins={[remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                      components={{
                        h1: ({ node, ...props }) => <h1 className="text-base font-bold my-2" {...props} />,
                        h2: ({ node, ...props }) => <h2 className="text-base font-bold my-2" {...props} />,
                        h3: ({ node, ...props }) => <h3 className="text-base font-bold my-2" {...props} />,
                        h4: ({ node, ...props }) => <h4 className="text-base font-bold my-2" {...props} />,
                        h5: ({ node, ...props }) => <h5 className="text-base font-bold my-2" {...props} />,
                        h6: ({ node, ...props }) => <h6 className="text-base font-bold my-2" {...props} />,
                      }}
                    >
                      {question.answer}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 帖子标题 */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              帖子标题 <span className="text-destructive">*</span>
            </label>
            <Input
              placeholder="请输入标题，例如：这道题的解法分享"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* 帖子内容 */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              帖子内容 <span className="text-muted-foreground text-xs">(可选)</span>
            </label>
            <Textarea
              placeholder="分享你的解题思路、心得体会或疑问..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="min-h-[100px]"
            />
          </div>

          {/* 标签 */}
          <div>
            <label className="text-sm font-medium mb-2 block">标签</label>
            <div className="space-y-2">
              {/* 题目标签 */}
              {questionTags.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">题目标签（自动添加）</p>
                  <div className="flex flex-wrap gap-1">
                    {questionTags.map((tag, index) => (
                      <span
                        key={index}
                        className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full text-xs font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              
              {/* 自定义标签 */}
              <div>
                <p className="text-xs text-muted-foreground mb-1">自定义标签</p>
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
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {tags.map((tag, index) => (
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
            </div>
          </div>

          {/* 提交按钮 */}
          <div className="flex gap-2">
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="flex-1"
            >
              {isSubmitting ? "发布中..." : "发布到论坛"}
            </Button>
            <Button
              variant="outline"
              onClick={() => setIsOpen(false)}
              disabled={isSubmitting}
            >
              取消
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
