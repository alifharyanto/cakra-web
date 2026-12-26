"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-[#334155]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="font-heading text-xl font-bold text-[#0F172A] pt-1">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-heading text-base font-bold text-[#0F172A] pt-2">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-heading text-sm font-bold text-[#0F172A] pt-1.5">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="text-sm text-[#475569]">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5 text-sm text-[#475569]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5 text-sm text-[#475569]">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#8B1E2B] underline hover:text-[#6E1420]"
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="rounded-xl border-l-4 border-[#8B1E2B] bg-[#FDF2F4]/60 px-4 py-2.5 text-xs text-[#0F172A]">
              {children}
            </blockquote>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className?.includes("language-"));
            if (isBlock) {
              return (
                <code className="block overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-slate-100">
                  {children}
                </code>
              );
            }
            return (
              <code className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#8B1E2B]">
                {children}
              </code>
            );
          },
          pre: ({ children }) => <pre className="my-2">{children}</pre>,
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-[#E2E8F0] text-xs">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left font-bold text-[#0F172A]">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-[#E2E8F0] px-3 py-2 text-[#475569]">
              {children}
            </td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
