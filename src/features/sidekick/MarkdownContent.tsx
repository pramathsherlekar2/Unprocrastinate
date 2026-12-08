import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

interface MarkdownContentProps {
  content: string;
  inverted?: boolean;
}

const CodeBlock: React.FC<{ className?: string; children?: React.ReactNode }> = ({
  className,
  children,
}) => {
  const [copied, setCopied] = useState(false);
  const langMatch = /language-([\w-]+)/.exec(className || '');
  const codeText = String(children ?? '').replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="my-2.5 rounded-[14px] border-2 border-[#3F292B] bg-[#3F292B] text-[#FFFDD0] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/15 bg-black/20">
        <span className="font-mono-label text-[0.8125rem] font-medium text-[#FEFFAF]">
          {langMatch ? langMatch[1].toLowerCase() : 'code'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 font-mono-label text-[0.8125rem] font-medium text-[#FFFDD0]/85 hover:text-[#FEFFAF] cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'copied' : 'copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[0.875rem] leading-relaxed font-mono-label">
        <code>{codeText}</code>
      </pre>
    </div>
  );
};

export const MarkdownContent: React.FC<MarkdownContentProps> = ({
  content,
  inverted = false,
}) => {
  const textColor = inverted ? 'text-[#FFFDD0]' : 'text-[#3F292B]';

  return (
    <div className={`text-[0.9375rem] leading-relaxed space-y-2 break-words ${textColor}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={(url) => {
          const trimmed = url.trim();
          if (/^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed)) {
            return trimmed;
          }
          return '';
        }}
        components={{
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          strong: ({ children }) => <strong className="font-extrabold">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          h1: ({ children }) => <h3 className="font-display text-[1.125rem] font-extrabold pt-1">{children}</h3>,
          h2: ({ children }) => <h3 className="font-display text-[1.125rem] font-extrabold pt-1">{children}</h3>,
          h3: ({ children }) => <h4 className="font-display text-[1rem] font-extrabold pt-1">{children}</h4>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-[#670626] pl-3 py-1 bg-[#FFFDD0]/70 rounded-r-lg text-[#3F292B]">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-bold text-[#670626] break-all"
            >
              {children}
            </a>
          ),
          img: () => null,
          code: ({ className, children }) => {
            const raw = String(children ?? '');
            const isBlock = Boolean(className) || raw.includes('\n');
            if (!isBlock) {
              return (
                <code className="px-1.5 py-0.5 rounded-md border border-[#3F292B]/25 bg-[#FEFFAF] text-[#3F292B] font-mono-label text-[0.875rem] font-medium">
                  {children}
                </code>
              );
            }
            return <CodeBlock className={className}>{children}</CodeBlock>;
          },
          pre: ({ children }) => <>{children}</>,
          table: ({ children }) => (
            <div className="overflow-x-auto my-2">
              <table className="w-full text-[0.875rem] border-collapse border-2 border-[#3F292B]">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-[#3F292B] bg-[#CDBDFF] px-2.5 py-1.5 text-left font-extrabold text-[#3F292B]">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-[#3F292B] bg-white px-2.5 py-1.5 text-[#3F292B]">
              {children}
            </td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
