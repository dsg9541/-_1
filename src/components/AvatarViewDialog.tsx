import { Dialog, DialogContent } from "@/components/ui/dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AvatarViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  avatarUrl: string;
  userName?: string;
}

export default function AvatarViewDialog({
  open,
  onOpenChange,
  avatarUrl,
  userName
}: AvatarViewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 bg-black/95 border-none">
        <div className="relative">
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-2 right-2 z-10 text-white hover:bg-white/20"
            onClick={() => onOpenChange(false)}
          >
            <X className="h-5 w-5" />
          </Button>
          <img
            src={avatarUrl}
            alt={userName || "用户头像"}
            className="w-full h-auto max-h-[80vh] object-contain"
          />
          {userName && (
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
              <p className="text-white text-center">{userName}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
