import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { messagesApi } from "@/db/api";
import { useAuth } from "miaoda-auth-react";
import { Flag } from "lucide-react";

interface ReportDialogProps {
  type: 'post' | 'comment';
  targetId: string;
  targetTitle?: string;
  children?: React.ReactNode;
}

export default function ReportDialog({ type, targetId, targetTitle, children }: ReportDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!user) {
      toast({
        title: "请先登录",
        description: "需要登录后才能举报",
        variant: "destructive"
      });
      return;
    }

    if (!reason.trim()) {
      toast({
        title: "请填写举报原因",
        description: "举报原因不能为空",
        variant: "destructive"
      });
      return;
    }

    try {
      setIsSubmitting(true);
      
      const title = `${type === 'post' ? '帖子' : '评论'}举报`;
      const content = `用户举报了一个${type === 'post' ? '帖子' : '评论'}：\n\n举报原因：${reason}\n\n${targetTitle ? `相关内容：${targetTitle}` : ''}`;

      await messagesApi.sendReport({
        sender_id: user.id,
        title,
        content,
        related_post_id: type === 'post' ? targetId : null,
        related_comment_id: type === 'comment' ? targetId : null
      });

      toast({
        title: "举报成功",
        description: "您的举报已提交给管理员，感谢您的反馈"
      });

      setReason("");
      setOpen(false);
    } catch (error) {
      console.error("举报失败:", error);
      toast({
        title: "举报失败",
        description: "提交举报时出现错误，请稍后重试",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button variant="ghost" size="sm">
            <Flag className="h-4 w-4 mr-1" />
            举报
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>举报{type === 'post' ? '帖子' : '评论'}</DialogTitle>
          <DialogDescription>
            请详细说明举报原因，我们会尽快处理您的举报。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="reason">举报原因 <span className="text-destructive">*</span></Label>
            <Textarea
              id="reason"
              placeholder="请详细描述举报原因，例如：违规内容、虚假信息、恶意攻击等"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={5}
              className="mt-2"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
            取消
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "提交中..." : "提交举报"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
