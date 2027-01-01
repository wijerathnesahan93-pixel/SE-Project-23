'use client';

import React, { useState } from 'react';
import { Copy, Check, HelpCircle, Terminal } from 'lucide-react';

interface AiMessageRendererProps {
  content: string;
  onFollowUpClick?: (prompt: string) => void;
}

/**
 * Clean up LaTeX markup into human-readable Unicode mathematical expressions
 */
export function cleanLatexMath(str: string): string {
  return str
    .replace(/\$\$/g, '')
    .replace(/\$/g, '')
    .replace(/\\left\s*([([{])/g, '$1')
    .replace(/\\right\s*([)\]}])/g, '$1')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\approx/g, '≈')
    .replace(/\\pm/g, '±')
    .replace(/\\cdot/g, '·')
    .replace(/\\le(q)?/g, '≤')
    .replace(/\\ge(q)?/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\mathrm\{([^}]+)\}/g, '$1')
    .replace(/\\mathbf\{([^}]+)\}/g, '$1')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1 ÷ $2)')
    .replace(/\\quad|\\;|\\,|\\!/g, ' ')
    .replace(/\\circ/g, '°')
    .replace(/\\/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export const AiMessageRenderer: React.FC<AiMessageRendererProps> = ({ content, onFollowUpClick }) => {
  // Pre-process: Clean up inline single-variable/math dollar delimiters without corrupting currency ($50 to $100)
  const preProcessed = content
    .replace(/\$([0-1])\$/g, '$1')
    .replace(/\$([a-zA-Z][a-zA-Z0-9_\-+*/=<>]*)\$/g, '$1');

  // Split into code block tokens vs normal text
  const tokens = splitCodeBlocks(preProcessed);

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
// Cambridge Formula Card Component
// ============================================================================
const FormulaCard: React.FC<{ formula: string }> = ({ formula }) => {
  const [copied, setCopied] = useState(false);
  const clean = cleanLatexMath(formula);

  const handleCopy = () => {
    navigator.clipboard.writeText(clean);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-2.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-[#F6F3FE] via-[#FAF8FF] to-white border border-[#DDD4F4] shadow-2xs flex items-center justify-between gap-3 group">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-6 h-6 rounded-lg bg-[#EFE9FC] text-[#7655C9] flex items-center justify-center text-xs shrink-0 font-bold font-mono">
          fx
        </span>
        <span className="font-mono text-xs sm:text-sm font-bold text-[#4B2994] tracking-wide break-words select-all">
          {clean}
        </span>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="text-[10px] font-semibold text-gray-400 group-hover:text-[#7655C9] transition-colors shrink-0 px-2 py-0.5 rounded-md hover:bg-white"
        title="Copy formula"
      >
        {copied ? (
          <span className="text-emerald-600 font-bold flex items-center gap-1">
            <Check size={11} /> Copied
          </span>
        ) : (
          <span className="flex items-center gap-1">
            <Copy size={11} /> Copy
          </span>
        )}
      </button>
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

        // Dedicated Formula Block
        if (trimmed.startsWith('$$') && trimmed.endsWith('$$')) {
          return <FormulaCard key={pIdx} formula={trimmed} />;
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

        // Step Lines (e.g. "Step 1: Calculate the total number of pixels*")
        const stepMatch = trimmed.match(/^(\*?\s*Step\s+\d+:?\s*\*?)\s*(.*)/i);
        if (stepMatch && !trimmed.includes('\n')) {
          const stepLabel = stepMatch[1].replace(/[*:]/g, '').trim();
          const stepRest = stepMatch[2].replace(/\*+$/, '').trim();
          return (
            <div key={pIdx} className="pt-2 pb-0.5">
              <div className="font-extrabold text-[#1F2937] text-xs sm:text-sm flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-[#F4F0FF] text-[#7655C9] font-mono font-bold text-[11px] border border-[#DDD4F4]">
                  {stepLabel}
                </span>
                <span>{renderInlineMarkdown(stepRest)}</span>
              </div>
            </div>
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

        // Multi-line paragraph containing embedded formulas or steps
        if (lines.length > 1) {
          return (
            <div key={pIdx} className="space-y-2 text-xs sm:text-sm text-[#2D2B3D] leading-relaxed">
              {lines.map((line, lIdx) => {
                const lineTrimmed = line.trim();
                if (!lineTrimmed) return null;

                if (lineTrimmed.startsWith('$$') && lineTrimmed.endsWith('$$')) {
                  return <FormulaCard key={lIdx} formula={lineTrimmed} />;
                }

                const lineStepMatch = lineTrimmed.match(/^(\*?\s*Step\s+\d+:?\s*\*?)\s*(.*)/i);
                if (lineStepMatch) {
                  const stepLabel = lineStepMatch[1].replace(/[*:]/g, '').trim();
                  const stepRest = lineStepMatch[2].replace(/\*+$/, '').trim();
                  return (
                    <div key={lIdx} className="pt-2 pb-0.5">
                      <div className="font-extrabold text-[#1F2937] text-xs sm:text-sm flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-[#F4F0FF] text-[#7655C9] font-mono font-bold text-[11px] border border-[#DDD4F4]">
                          {stepLabel}
                        </span>
                        <span>{renderInlineMarkdown(stepRest)}</span>
                      </div>
                    </div>
                  );
                }

                return (
                  <p key={lIdx}>
                    {renderInlineMarkdown(lineTrimmed)}
                  </p>
                );
              })}
            </div>
          );
        }

        // Standard paragraph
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
// Helper: Inline Markdown Renderer (Bold, Inline Code, Formulas, Em)
// ============================================================================
function renderInlineMarkdown(rawText: string): React.ReactNode {
  // Strip dangling asterisks at the end of the line (e.g. "pixels*")
  const cleaned = rawText.replace(/([^\s*]+)\*$/, '$1');

  // Replace line breaks inside a single paragraph with <br />
  const lines = cleaned.split('\n');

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
  // 2. $$math formula$$ or $math$
  // 3. **bold**
  // 4. *italic*
  const pattern = /(\$\$[^\$]+\$\$|\$[^\$]+\$|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  const parts = text.split(pattern);

  return parts.map((part, i) => {
    if (!part) return null;

    // Math formula inline
    if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
      const cleanMath = cleanLatexMath(part);
      return (
        <span
          key={i}
          className="px-2 py-0.5 mx-1 rounded-md bg-[#F4F0FF] text-[#4F2D9C] font-mono font-bold text-xs border border-[#DDD4F4] inline-block"
        >
          {cleanMath}
        </span>
      );
    }

    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      const cleanMath = cleanLatexMath(part);
      return (
        <span
          key={i}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-[#F4F0FF] text-[#4F2D9C] font-mono font-bold text-xs border border-[#DDD4F4] inline-block"
        >
          {cleanMath}
        </span>
      );
    }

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
  const regex = /```([a-zA-Z0-9_\-+]*)\r?\n([\s\S]*?)```/g;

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
