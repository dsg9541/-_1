import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, ChevronRight, ChevronLeft, Star } from "lucide-react";
import { Question } from "@/types/types";

interface HierarchicalTagSelectorProps {
  questions: Question[];
  onFilterChange: (filters: TagFilters) => void;
}

export interface TagFilters {
  gradeTags: string[];
  knowledgeTypeTags: string[];
  questionTypeTags: string[];
  difficultyStars: number[];
}

// 年级排序函数：小学 → 初中 → 高中 → 大学
const sortGrades = (grades: string[]): string[] => {
  const gradeOrder: { [key: string]: number } = {
    '小学一年级': 1, '小学二年级': 2, '小学三年级': 3, '小学四年级': 4, '小学五年级': 5, '小学六年级': 6,
    '初中一年级': 7, '初中二年级': 8, '初中三年级': 9, '初一': 7, '初二': 8, '初三': 9,
    '高中一年级': 10, '高中二年级': 11, '高中三年级': 12, '高一': 10, '高二': 11, '高三': 12,
    '大学一年级': 13, '大学二年级': 14, '大学三年级': 15, '大学四年级': 16, '大一': 13, '大二': 14, '大三': 15, '大四': 16,
    '小学': 0, '初中': 6.5, '高中': 9.5, '大学': 12.5,
  };

  return grades.sort((a, b) => {
    const orderA = gradeOrder[a] ?? 999;
    const orderB = gradeOrder[b] ?? 999;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return a.localeCompare(b, 'zh-CN');
  });
};

export default function HierarchicalTagSelector({ questions, onFilterChange }: HierarchicalTagSelectorProps) {
  const [currentLevel, setCurrentLevel] = useState<1 | 2 | 3 | 4>(1);
  const [selectedGrades, setSelectedGrades] = useState<string[]>([]);
  const [selectedKnowledgeTypes, setSelectedKnowledgeTypes] = useState<string[]>([]);
  const [selectedQuestionTypes, setSelectedQuestionTypes] = useState<string[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<number[]>([]);

  // 从题目中提取可用的标签，基于前一级的筛选结果
  const getAvailableTags = () => {
    const grades = new Set<string>();
    const knowledgeTypes = new Set<string>();
    const questionTypes = new Set<string>();
    const difficulties = new Set<number>();

    // 根据当前级别和已选标签，筛选可用的题目
    let filteredQuestions = questions;

    // 如果在第2级或更高，且已选择年级，则只显示这些年级下的标签
    if (currentLevel >= 2 && selectedGrades.length > 0) {
      filteredQuestions = filteredQuestions.filter((q) =>
        q.grade_tags?.some((tag) => selectedGrades.includes(tag))
      );
    }

    // 如果在第3级或更高，且已选择知识类型，则只显示这些知识类型下的标签
    if (currentLevel >= 3 && selectedKnowledgeTypes.length > 0) {
      filteredQuestions = filteredQuestions.filter((q) =>
        q.knowledge_type_tags?.some((tag) => selectedKnowledgeTypes.includes(tag))
      );
    }

    // 如果在第4级，且已选择题目类型，则只显示这些题目类型下的标签
    if (currentLevel >= 4 && selectedQuestionTypes.length > 0) {
      filteredQuestions = filteredQuestions.filter((q) =>
        q.question_type_tags?.some((tag) => selectedQuestionTypes.includes(tag))
      );
    }

    // 从筛选后的题目中提取标签
    filteredQuestions.forEach((q) => {
      q.grade_tags?.forEach((tag) => grades.add(tag));
      q.knowledge_type_tags?.forEach((tag) => knowledgeTypes.add(tag));
      q.question_type_tags?.forEach((tag) => questionTypes.add(tag));
      q.difficulty_star_tags?.forEach((star) => difficulties.add(star));
    });

    return {
      grades: sortGrades(Array.from(grades)),
      knowledgeTypes: Array.from(knowledgeTypes).sort(),
      questionTypes: Array.from(questionTypes).sort(),
      difficulties: Array.from(difficulties).sort((a, b) => a - b)
    };
  };

  const availableTags = getAvailableTags();

  useEffect(() => {
    onFilterChange({
      gradeTags: selectedGrades,
      knowledgeTypeTags: selectedKnowledgeTypes,
      questionTypeTags: selectedQuestionTypes,
      difficultyStars: selectedDifficulties
    });
  }, [selectedGrades, selectedKnowledgeTypes, selectedQuestionTypes, selectedDifficulties]);

  const toggleTag = (level: 1 | 2 | 3 | 4, value: string | number) => {
    switch (level) {
      case 1:
        setSelectedGrades((prev) =>
          prev.includes(value as string)
            ? prev.filter((g) => g !== value)
            : [...prev, value as string]
        );
        break;
      case 2:
        setSelectedKnowledgeTypes((prev) =>
          prev.includes(value as string)
            ? prev.filter((k) => k !== value)
            : [...prev, value as string]
        );
        break;
      case 3:
        setSelectedQuestionTypes((prev) =>
          prev.includes(value as string)
            ? prev.filter((q) => q !== value)
            : [...prev, value as string]
        );
        break;
      case 4:
        setSelectedDifficulties((prev) =>
          prev.includes(value as number)
            ? prev.filter((d) => d !== value)
            : [...prev, value as number]
        );
        break;
    }
  };

  const removeTag = (level: 1 | 2 | 3 | 4, value: string | number) => {
    // 检查是否可以删除该标签（只能从最后一级开始删除）
    const canRemove = () => {
      if (level === 1) {
        // 如果有后续级别的标签，不能删除年级标签
        return selectedKnowledgeTypes.length === 0 && 
               selectedQuestionTypes.length === 0 && 
               selectedDifficulties.length === 0;
      } else if (level === 2) {
        // 如果有后续级别的标签，不能删除知识类型标签
        return selectedQuestionTypes.length === 0 && 
               selectedDifficulties.length === 0;
      } else if (level === 3) {
        // 如果有难度标签，不能删除题目类型标签
        return selectedDifficulties.length === 0;
      }
      // 难度标签总是可以删除
      return true;
    };

    if (!canRemove()) {
      return;
    }

    // 检查删除后该级别是否为空，如果为空则跳转到该级别
    let shouldJumpToLevel = false;
    let targetLevel: 1 | 2 | 3 | 4 = level;

    switch (level) {
      case 1:
        const remainingGrades = selectedGrades.filter((g) => g !== value);
        setSelectedGrades(remainingGrades);
        if (remainingGrades.length === 0) {
          shouldJumpToLevel = true;
          targetLevel = 1;
        }
        break;
      case 2:
        const remainingKnowledgeTypes = selectedKnowledgeTypes.filter((k) => k !== value);
        setSelectedKnowledgeTypes(remainingKnowledgeTypes);
        if (remainingKnowledgeTypes.length === 0) {
          shouldJumpToLevel = true;
          targetLevel = 2;
        }
        break;
      case 3:
        const remainingQuestionTypes = selectedQuestionTypes.filter((q) => q !== value);
        setSelectedQuestionTypes(remainingQuestionTypes);
        if (remainingQuestionTypes.length === 0) {
          shouldJumpToLevel = true;
          targetLevel = 3;
        }
        break;
      case 4:
        const remainingDifficulties = selectedDifficulties.filter((d) => d !== value);
        setSelectedDifficulties(remainingDifficulties);
        if (remainingDifficulties.length === 0) {
          shouldJumpToLevel = true;
          targetLevel = 4;
        }
        break;
    }

    // 如果删除后该级别为空，跳转到该级别
    if (shouldJumpToLevel) {
      setCurrentLevel(targetLevel);
    }
  };

  const clearCurrentLevel = () => {
    switch (currentLevel) {
      case 1:
        setSelectedGrades([]);
        break;
      case 2:
        setSelectedKnowledgeTypes([]);
        break;
      case 3:
        setSelectedQuestionTypes([]);
        break;
      case 4:
        setSelectedDifficulties([]);
        break;
    }
  };

  const goToNextLevel = () => {
    if (currentLevel < 4) {
      setCurrentLevel((currentLevel + 1) as 1 | 2 | 3 | 4);
    }
  };

  const goToPreviousLevel = () => {
    if (currentLevel > 1) {
      setCurrentLevel((currentLevel - 1) as 1 | 2 | 3 | 4);
    }
  };

  const getLevelName = (level: number) => {
    switch (level) {
      case 1:
        return "年级";
      case 2:
        return "知识类型";
      case 3:
        return "题目类型";
      case 4:
        return "难度";
      default:
        return "";
    }
  };

  const renderCurrentLevelTags = () => {
    switch (currentLevel) {
      case 1:
        return availableTags.grades.length > 0 ? (
          availableTags.grades.map((grade) => (
            <Button
              key={grade}
              size="sm"
              variant={selectedGrades.includes(grade) ? "default" : "outline"}
              onClick={() => toggleTag(1, grade)}
            >
              {grade}
            </Button>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">暂无可用的年级标签</p>
        );
      case 2:
        return availableTags.knowledgeTypes.length > 0 ? (
          availableTags.knowledgeTypes.map((type) => (
            <Button
              key={type}
              size="sm"
              variant={selectedKnowledgeTypes.includes(type) ? "default" : "outline"}
              onClick={() => toggleTag(2, type)}
            >
              {type}
            </Button>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">暂无可用的知识类型标签</p>
        );
      case 3:
        return availableTags.questionTypes.length > 0 ? (
          availableTags.questionTypes.map((type) => (
            <Button
              key={type}
              size="sm"
              variant={selectedQuestionTypes.includes(type) ? "default" : "outline"}
              onClick={() => toggleTag(3, type)}
            >
              {type}
            </Button>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">暂无可用的题目类型标签</p>
        );
      case 4:
        return availableTags.difficulties.length > 0 ? (
          availableTags.difficulties.map((star) => (
            <Button
              key={star}
              size="sm"
              variant={selectedDifficulties.includes(star) ? "default" : "outline"}
              onClick={() => toggleTag(4, star)}
              className="flex items-center gap-1"
            >
              {Array.from({ length: star }).map((_, i) => (
                <Star key={i} className="h-3 w-3 fill-current" />
              ))}
            </Button>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">暂无可用的难度标签</p>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
      {/* 已选标签显示 */}
      {(selectedGrades.length > 0 ||
        selectedKnowledgeTypes.length > 0 ||
        selectedQuestionTypes.length > 0 ||
        selectedDifficulties.length > 0) && (
        <div className="space-y-2">
          <div className="text-sm font-medium">已选标签：</div>
          <div className="flex flex-wrap gap-2">
            {selectedGrades.map((grade) => {
              const canRemove = selectedKnowledgeTypes.length === 0 && 
                               selectedQuestionTypes.length === 0 && 
                               selectedDifficulties.length === 0;
              return (
                <Badge key={grade} variant="secondary" className="gap-1 pr-1">
                  年级: {grade}
                  <button
                    type="button"
                    className={`ml-1 rounded-full p-0.5 ${canRemove ? 'hover:bg-destructive/20 cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeTag(1, grade);
                    }}
                    disabled={!canRemove}
                    title={canRemove ? '删除标签' : '请先删除后续级别的标签'}
                  >
                    <X className={`h-3 w-3 ${canRemove ? 'hover:text-destructive' : ''}`} />
                  </button>
                </Badge>
              );
            })}
            {selectedKnowledgeTypes.map((type) => {
              const canRemove = selectedQuestionTypes.length === 0 && 
                               selectedDifficulties.length === 0;
              return (
                <Badge key={type} variant="secondary" className="gap-1 pr-1">
                  知识: {type}
                  <button
                    type="button"
                    className={`ml-1 rounded-full p-0.5 ${canRemove ? 'hover:bg-destructive/20 cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeTag(2, type);
                    }}
                    disabled={!canRemove}
                    title={canRemove ? '删除标签' : '请先删除后续级别的标签'}
                  >
                    <X className={`h-3 w-3 ${canRemove ? 'hover:text-destructive' : ''}`} />
                  </button>
                </Badge>
              );
            })}
            {selectedQuestionTypes.map((type) => {
              const canRemove = selectedDifficulties.length === 0;
              return (
                <Badge key={type} variant="secondary" className="gap-1 pr-1">
                  类型: {type}
                  <button
                    type="button"
                    className={`ml-1 rounded-full p-0.5 ${canRemove ? 'hover:bg-destructive/20 cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeTag(3, type);
                    }}
                    disabled={!canRemove}
                    title={canRemove ? '删除标签' : '请先删除后续级别的标签'}
                  >
                    <X className={`h-3 w-3 ${canRemove ? 'hover:text-destructive' : ''}`} />
                  </button>
                </Badge>
              );
            })}
            {selectedDifficulties.map((star) => (
              <Badge key={star} variant="secondary" className="gap-1 pr-1 flex items-center">
                难度: 
                <span className="flex items-center">
                  {Array.from({ length: star }).map((_, i) => (
                    <Star key={i} className="h-3 w-3 fill-current inline" />
                  ))}
                </span>
                <button
                  type="button"
                  className="ml-1 rounded-full hover:bg-destructive/20 p-0.5 cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeTag(4, star);
                  }}
                  title="删除标签"
                >
                  <X className="h-3 w-3 hover:text-destructive" />
                </button>
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* 当前级别标签选择 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">
            {getLevelName(currentLevel)} (第 {currentLevel} 级)
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={clearCurrentLevel}
              disabled={
                (currentLevel === 1 && selectedGrades.length === 0) ||
                (currentLevel === 2 && selectedKnowledgeTypes.length === 0) ||
                (currentLevel === 3 && selectedQuestionTypes.length === 0) ||
                (currentLevel === 4 && selectedDifficulties.length === 0)
              }
            >
              清空当前级别
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {renderCurrentLevelTags()}
        </div>

        {/* 级别导航按钮 */}
        <div className="flex items-center justify-between pt-2">
          <Button
            size="sm"
            variant="outline"
            onClick={goToPreviousLevel}
            disabled={currentLevel === 1}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            上一级
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={goToNextLevel}
            disabled={currentLevel === 4}
          >
            下一级
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      </div>
    </div>
  );
}
