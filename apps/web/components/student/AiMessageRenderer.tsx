'use client';

import React, { useState } from 'react';
import { Copy, Check, Sparkles, HelpCircle, Terminal, CheckCircle2, ArrowRight } from 'lucide-react';

interface AiMessageRendererProps {
  content: string;
  onFollowUpClick?: (prompt: string) => void;
}

export const AiMessageRenderer: React.FC<AiMessageRendererProps> = ({ content, onFollowUpClick }) => {
  // Pre-process: Clean up raw LaTeX dollar signs on simple single digits like $0$ and $1$
  const cleanContent = content
    .replace(/\$([0-1])\$/g, '$1')
    .replace(/\$([a-zA-Z0-9_\-+*/=<>]+)\$/g, '$1');

  // Split into code block tokens vs normal text
  const tokens = splitCodeBlocks(cleanContent);

  return (
    <div className="space-y-3 text-xs sm:text-sm text-[#1F2937] leading-relaxed">
      {tokens.map((token, index) => {
        if (token.type === 'code') {
          return <CodeBlock key={index} language={token.language} code={token.content} />;
        }
        return <FormattedTextBlock key={index} text={token.content} onFollowUpClick={onFollowUpClick} />;
      })}
    </div>
  );
};

// ============================================================================
// Code Block Component with Copy Action
// ============================================================================
const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const displayLang = (language || 'code').toUpperCase();

  return (
    <div className="my-3 rounded-2xl overflow-hidden border border-[#2D2B3D] bg-[#181622] shadow-sm">
      {/* Code Header Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#221F30] border-b border-[#2D2B3D] text-[11px]">
        <div className="flex items-center gap-2">
          <Terminal size={13} className="text-[#A78BFA]" />
          <span className="font-mono font-bold text-gray-300 tracking-wider">{displayLang}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#2E2A42] hover:bg-[#3B3654] text-gray-300 hover:text-white transition-all text-[10px] font-semibold cursor-pointer"
        >
          {copied ? (
            <>
              <Check size={11} className="text-emerald-400" />
              <span className="text-emerald-400 font-bold">Copied</span>
            </>
          ) : (
            <>
              <Copy size={11} />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>

      {/* Code Area */}
      <pre className="p-4 overflow-x-auto text-xs font-mono text-[#E2E8F0] leading-relaxed selection:bg-[#7655C9]">
        <code>{code}</code>
      </pre>
    </div>
  );
};

// ============================================================================
// Formatted Text Block Component
// ============================================================================
const FormattedTextBlock: React.FC<{ text: string; onFollowUpClick?: (p: string) => void }> = ({ text }) => {
  const paragraphs = text.split(/\n{2,}/);

  return (
    <div className="space-y-3">
      {paragraphs.map((para, pIdx) => {
        const trimmed = para.trim();
        if (!trimmed) return null;

        // Divider
        if (trimmed === '---' || trimmed === '***') {
          return <hr key={pIdx} className="my-3 border-t border-[#EAE7F0]" />;
        }

        // Callout / Practice Check Card
        if (
          trimmed.toLowerCase().includes('quick practice check') ||
          trimmed.toLowerCase().includes('practice check:') ||
          trimmed.startsWith('🎯') ||
          trimmed.startsWith('💡') ||
          trimmed.startsWith('> ')
        ) {
          const cardText = trimmed.replace(/^>\s*/, '');
          return (
            <div
              key={pIdx}
              className="my-3 p-4 rounded-2xl bg-gradient-to-br from-[#F4F0FF] to-[#FAF8FF] border border-[#DDD4F4] shadow-2xs space-y-2"
            >
              <div className="flex items-center gap-2 text-[#7655C9] font-bold text-xs uppercase tracking-wider">
                <HelpCircle size={15} />
                <span>Cambridge Concept Check</span>
              </div>
              <div className="text-xs sm:text-sm text-[#2D2B3D] leading-relaxed">
                {renderInlineMarkdown(cardText)}
              </div>
            </div>
          );
        }

        // Headings
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={pIdx} className="text-sm sm:text-base font-extrabold text-[#1F2937] pt-2 pb-0.5 flex items-center gap-2">
              <span className="w-1.5 h-4 bg-[#7655C9] rounded-full inline-block" />
              <span>{renderInlineMarkdown(trimmed.replace(/^###\s+/, ''))}</span>
            </h4>
          );
        }

        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={pIdx} className="text-base sm:text-lg font-black text-[#1F2937] pt-3 pb-1">
              {renderInlineMarkdown(trimmed.replace(/^##\s+/, ''))}
            </h3>
          );
        }

        if (trimmed.startsWith('# ')) {
          return (
            <h2 key={pIdx} className="text-lg sm:text-xl font-black text-[#1F2937] pt-3 pb-1">
              {renderInlineMarkdown(trimmed.replace(/^#\s+/, ''))}
            </h2>
          );
        }

        // Check if paragraph is a list
        const lines = trimmed.split('\n');
        const isBulletList = lines.every((line) => /^\s*[-*]\s+/.test(line));
        const isNumberedList = lines.every((line) => /^\s*\d+\.\s+/.test(line));

        if (isBulletList) {
          return (
            <ul key={pIdx} className="space-y-1.5 my-2 pl-1">
              {lines.map((line, lIdx) => {
                const itemContent = line.replace(/^\s*[-*]\s+/, '');
                return (
                  <li key={lIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#2D2B3D]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7655C9] mt-2 shrink-0" />
                    <span className="flex-1">{renderInlineMarkdown(itemContent)}</span>
                  </li>
                );
              })}
            </ul>
          );
        }

        if (isNumberedList) {
          return (
            <ol key={pIdx} className="space-y-2 my-2 pl-1">
              {lines.map((line, lIdx) => {
                const match = line.match(/^\s*(\d+)\.\s+(.*)/);
                const num = match ? match[1] : `${lIdx + 1}`;
                const itemContent = match ? match[2] : line;

                return (
                  <li key={lIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#2D2B3D]">
                    <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#F4F0FF] text-[#7655C9] font-bold text-[11px] shrink-0 border border-[#EAE3F7]">
                      {num}
                    </span>
                    <span className="flex-1 pt-0.5">{renderInlineMarkdown(itemContent)}</span>
                  </li>
                );
              })}
            </ol>
          );
        }

        // Mixed lines or standard paragraph
        return (
          <p key={pIdx} className="text-xs sm:text-sm text-[#2D2B3D] leading-relaxed">
            {renderInlineMarkdown(trimmed)}
          </p>
        );
      })}
    </div>
  );
};

// ============================================================================
// Helper: Inline Markdown Renderer (Bold, Inline Code, Em)
// ============================================================================
function renderInlineMarkdown(rawText: string): React.ReactNode {
  // Replace line breaks inside a single paragraph with <br />
  const lines = rawText.split('\n');

  return (
    <>
      {lines.map((line, lineIndex) => (
        <React.Fragment key={lineIndex}>
          {lineIndex > 0 && <br />}
          {parseInlineText(line)}
        </React.Fragment>
      ))}
    </>
  );
}

function parseInlineText(text: string): React.ReactNode[] {
  // Regex to detect:
  // 1. `inline code`
  // 2. **bold**
  // 3. *italic*
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  const parts = text.split(pattern);

  return parts.map((part, i) => {
    if (!part) return null;

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-[#F4F0FF] text-[#7655C9] font-mono font-bold text-[11px] border border-[#DDD4F4]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-extrabold text-[#111827]">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={i} className="italic text-[#374151]">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

// ============================================================================
// Helper: Split Markdown Code Blocks
// ============================================================================
function splitCodeBlocks(text: string): Array<{ type: 'text' | 'code'; language: string; content: string }> {
  const result: Array<{ type: 'text' | 'code'; language: string; content: string }> = [];
  const regex = /```([a-zA-Z0-9_\-+]*)\n([\s\S]*?)```/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result.push({
        type: 'text',
        language: '',
        content: text.substring(lastIndex, match.index),
      });
    }

    result.push({
      type: 'code',
      language: match[1] || 'code',
      content: match[2].trim(),
    });

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    result.push({
      type: 'text',
      language: '',
      content: text.substring(lastIndex),
    });
  }

  return result;
}
