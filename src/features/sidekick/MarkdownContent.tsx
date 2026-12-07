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
    <div className="my-2.5 rounded-xl border-2 border-[#3F292B] bg-[#3F292B] text-[#FFFDD0] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/15 bg-black/20">
        <span className="font-mono-label text-[10px] font-bold text-[#FEFFAF]">
          {langMatch ? langMatch[1].toLowerCase() : 'code'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 font-mono-label text-[10px] font-bold text-[#FFFDD0]/85 hover:text-[#FEFFAF] cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'copied' : 'copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs leading-relaxed font-mono-label">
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
    <div className={`text-sm leading-relaxed space-y-2 break-words ${textColor}`}>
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
          li: ({ children }) => <li className="leading-snug">{children}</li>,
          h1: ({ children }) => <h3 className="text-base font-extrabold pt-1">{children}</h3>,
          h2: ({ children }) => <h3 className="text-base font-extrabold pt-1">{children}</h3>,
          h3: ({ children }) => <h4 className="text-sm font-extrabold pt-1">{children}</h4>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-[#670626] pl-3 py-0.5 bg-[#FFFDD0]/70 rounded-r-lg text-[#3F292B]">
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
          code: ({ className, children }) => {
            const raw = String(children ?? '');
            const isBlock = Boolean(className) || raw.includes('\n');
            if (!isBlock) {
              return (
                <code className="px-1.5 py-0.5 rounded-md border border-[#3F292B]/25 bg-[#FEFFAF] text-[#3F292B] font-mono-label text-xs font-bold">
                  {children}
                </code>
              );
            }
            return <CodeBlock className={className}>{children}</CodeBlock>;
          },
          pre: ({ children }) => <>{children}</>,
          table: ({ children }) => (
            <div className="overflow-x-auto my-2">
              <table className="w-full text-xs border-collapse border-2 border-[#3F292B]">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-[#3F292B] bg-[#CDBDFF] px-2 py-1 text-left font-extrabold text-[#3F292B]">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-[#3F292B] bg-white px-2 py-1 text-[#3F292B]">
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
