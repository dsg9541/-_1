import { useEffect, useRef } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface LatexRendererProps {
  content: string;
  className?: string;
}

export function LatexRenderer({ content, className = '' }: LatexRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || !content) return;

    try {
      // 渲染LaTeX公式
      // 支持行内公式 $...$ 和块级公式 $$...$$
      let processedContent = content;
      
      // 处理块级公式 $$...$$
      processedContent = processedContent.replace(/\$\$([\s\S]+?)\$\$/g, (match, formula) => {
        try {
          const html = katex.renderToString(formula.trim(), {
            displayMode: true,
            throwOnError: false
          });
          return `<div class="katex-block my-4">${html}</div>`;
        } catch (e) {
          return match;
        }
      });
      
      // 处理行内公式 $...$
      processedContent = processedContent.replace(/\$([^\$]+?)\$/g, (match, formula) => {
        try {
          const html = katex.renderToString(formula.trim(), {
            displayMode: false,
            throwOnError: false
          });
          return `<span class="katex-inline">${html}</span>`;
        } catch (e) {
          return match;
        }
      });
      
      // 处理换行符
      processedContent = processedContent.replace(/\n/g, '<br/>');
      
      containerRef.current.innerHTML = processedContent;
    } catch (error) {
      console.error('LaTeX渲染错误:', error);
      containerRef.current.textContent = content;
    }
  }, [content]);

  return (
    <div 
      ref={containerRef} 
      className={`latex-content ${className}`}
    />
  );
}
