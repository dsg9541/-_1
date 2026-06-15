import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "miaoda-auth-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Camera, User } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { profileApi } from "@/db/api";
import AvatarCropper from "@/components/AvatarCropper";

export default function Onboarding() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [nickname, setNickname] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [cropperOpen, setCropperOpen] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string>("");
  const [avatarPreview, setAvatarPreview] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 处理头像选择
  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;

    // 验证文件类型
    if (!file.type.startsWith('image/')) {
      toast({
        title: "文件类型错误",
        description: "请选择图片文件",
        variant: "destructive",
      });
      return;
    }

    // 验证文件大小（最大5MB）
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "文件过大",
        description: "图片大小不能超过5MB",
        variant: "destructive",
      });
      return;
    }

    // 读取文件并打开裁剪器
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setImageToCrop(result);
      setCropperOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const handleCropComplete = async (croppedImage: Blob) => {
    if (!user?.id) return;

    setIsUploadingAvatar(true);
    try {
      // 创建文件对象
      const file = new File([croppedImage], 'avatar.jpg', { type: 'image/jpeg' });

      // 上传头像
      const avatarUrl = await profileApi.uploadAvatar(user.id, file);

      // 更新数据库
      await profileApi.updateAvatar(user.id, avatarUrl);

      // 设置预览
      setAvatarPreview(avatarUrl);

      toast({
        title: "成功",
        description: "头像上传成功",
      });

      // 触发头像更新事件
      window.dispatchEvent(new CustomEvent('avatarUpdated'));
    } catch (error) {
      console.error("上传头像失败:", error);
      toast({
        title: "错误",
        description: "上传头像失败，请重试",
        variant: "destructive",
      });
    } finally {
      setIsUploadingAvatar(false);
      setCropperOpen(false);
    }
  };

  // 完成设置
  const handleComplete = async () => {
    if (!user?.id) return;

    // 如果没有输入昵称，使用默认昵称
    const finalNickname = nickname.trim() || `用户${Math.random().toString(36).substring(2, 8)}`;

    setIsSubmitting(true);
    try {
      await profileApi.updateProfile(user.id, { nickname: finalNickname });

      // 标记引导已完成，防止因数据同步延迟导致重复跳转
      sessionStorage.setItem('onboarding_completed', user.id);

      toast({
        title: "欢迎",
        description: "欢迎来到慧解！",
      });

      navigate("/");
    } catch (error) {
      console.error("保存设置失败:", error);
      toast({
        title: "错误",
        description: "保存设置失败，请重试",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl text-center">
            完善个人信息
          </CardTitle>
          <CardDescription className="text-center">
            设置昵称和头像，让大家认识你
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* 头像设置 */}
          <div className="flex flex-col items-center gap-4">
            <div 
              className="w-32 h-32 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity border-4 border-primary/20"
              onClick={handleAvatarClick}
            >
              {avatarPreview ? (
                <img 
                  src={avatarPreview} 
                  alt="头像预览" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="h-16 w-16 text-gray-400" />
              )}
            </div>

            <Button
              variant="outline"
              onClick={handleAvatarClick}
              disabled={isUploadingAvatar}
            >
              <Camera className="h-4 w-4 mr-2" />
              {isUploadingAvatar ? "上传中..." : avatarPreview ? "更换头像" : "上传头像"}
            </Button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />

            <p className="text-xs text-muted-foreground text-center">
              支持 JPG、PNG 格式，文件大小不超过 5MB
            </p>
          </div>

          {/* 昵称设置 */}
          <div className="space-y-2">
            <label className="text-sm font-medium">昵称（可选）</label>
            <Input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="请输入昵称（支持中文、英文、数字、特殊字符）"
              maxLength={20}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isSubmitting) {
                  handleComplete();
                }
              }}
            />
            <p className="text-xs text-muted-foreground">
              {nickname.length}/20 {!nickname.trim() && "（留空将自动生成昵称）"}
            </p>
          </div>

          {/* 完成按钮 */}
          <Button
            onClick={handleComplete}
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? "保存中..." : "完成"}
          </Button>
        </CardContent>
      </Card>

      {/* 头像裁剪器 */}
      <AvatarCropper
        open={cropperOpen}
        onClose={() => setCropperOpen(false)}
        image={imageToCrop}
        onCropComplete={handleCropComplete}
      />
    </div>
  );
}
