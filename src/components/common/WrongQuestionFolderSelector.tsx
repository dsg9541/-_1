import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WrongQuestionFolder } from "@/types/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface WrongQuestionFolderSelectorProps {
  folders: WrongQuestionFolder[];
  onSelect: (folderIds: string[]) => void;
  onClose: () => void;
  onCreateFolder?: (name: string) => Promise<void>;
}

export default function WrongQuestionFolderSelector({
  folders,
  onSelect,
  onClose,
  onCreateFolder
}: WrongQuestionFolderSelectorProps) {
  const [selectedFolders, setSelectedFolders] = useState<Set<string>>(new Set());
  const [showCreateInput, setShowCreateInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // 过滤掉默认错题夹（因为总是会添加到默认错题夹）
  const customFolders = folders.filter(f => !f.is_default);

  const toggleFolder = (folderId: string) => {
    const newSelected = new Set(selectedFolders);
    if (newSelected.has(folderId)) {
      newSelected.delete(folderId);
    } else {
      newSelected.add(folderId);
    }
    setSelectedFolders(newSelected);
  };

  const handleConfirm = () => {
    onSelect(Array.from(selectedFolders));
    onClose();
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim() || !onCreateFolder) return;
    
    setIsCreating(true);
    try {
      await onCreateFolder(newFolderName.trim());
      setNewFolderName("");
      setShowCreateInput(false);
    } catch (error) {
      console.error("创建错题夹失败:", error);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 animate-in fade-in">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            选择错题夹
          </h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          题目将自动添加到默认错题夹，您可以额外选择其他错题夹
        </p>
        
        {/* 错题夹列表 - 固定高度，可滚动 */}
        <div className="border border-gray-200 dark:border-gray-700 rounded-lg mb-4">
          <div className="max-h-64 overflow-y-auto p-2 space-y-2">
            {customFolders.length === 0 ? (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                暂无自定义错题夹
              </div>
            ) : (
              customFolders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => toggleFolder(folder.id)}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-lg transition-all",
                    selectedFolders.has(folder.id)
                      ? "bg-red-50 dark:bg-red-900/20 border-2 border-red-500"
                      : "bg-gray-50 dark:bg-gray-700/50 border-2 border-transparent hover:border-gray-300 dark:hover:border-gray-600"
                  )}
                >
                  <div
                    className={cn(
                      "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0",
                      selectedFolders.has(folder.id)
                        ? "border-red-500 bg-red-500"
                        : "border-gray-300 dark:border-gray-600"
                    )}
                  >
                    {selectedFolders.has(folder.id) && (
                      <Check className="w-3 h-3 text-white" />
                    )}
                  </div>
                  <span className="text-sm font-medium text-gray-900 dark:text-white flex-1 text-left">
                    {folder.name}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* 创建新错题夹 */}
        {showCreateInput ? (
          <div className="mb-4 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
            <div className="flex gap-2">
              <Input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="输入错题夹名称"
                className="flex-1"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleCreateFolder();
                  }
                }}
                autoFocus
              />
              <Button
                onClick={handleCreateFolder}
                disabled={!newFolderName.trim() || isCreating}
                size="sm"
              >
                {isCreating ? "创建中..." : "创建"}
              </Button>
              <Button
                onClick={() => {
                  setShowCreateInput(false);
                  setNewFolderName("");
                }}
                variant="outline"
                size="sm"
              >
                取消
              </Button>
            </div>
          </div>
        ) : (
          <Button
            onClick={() => setShowCreateInput(true)}
            variant="outline"
            className="w-full mb-4"
          >
            <Plus className="w-4 h-4 mr-2" />
            创建新错题夹
          </Button>
        )}

        {/* 操作按钮 */}
        <div className="flex gap-3">
          <Button
            onClick={handleConfirm}
            className="flex-1 bg-red-600 hover:bg-red-700"
          >
            确认选择
          </Button>
          <Button
            onClick={onClose}
            variant="outline"
          >
            取消
          </Button>
        </div>
      </div>
    </div>
  );
}
