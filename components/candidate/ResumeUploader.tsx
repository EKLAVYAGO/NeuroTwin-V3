'use client';

import { useState, useRef, useCallback } from 'react';
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { extractTextFromPDF } from '@/lib/pdfExtractor';

interface ResumeUploaderProps {
  onExtracted: (text: string, fileName: string) => void;
}

export function ResumeUploader({ onExtracted }: ResumeUploaderProps) {
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>(
    'idle'
  );
  const [fileName, setFileName] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        setErrorMsg('Only PDF files are supported.');
        setState('error');
        return;
      }
      setState('loading');
      setFileName(file.name);
      try {
        const text = await extractTextFromPDF(file);
        if (!text || text.length < 50) {
          throw new Error(
            'Could not extract meaningful text. Ensure the PDF is not scanned or image-only.'
          );
        }
        const words = text.split(/\s+/).filter(Boolean).length;
        setWordCount(words);
        setState('success');
        onExtracted(text, file.name);
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Failed to extract text.'
        );
        setState('error');
      }
    },
    [onExtracted]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Upload PDF resume"
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && state === 'idle') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      onClick={() => state === 'idle' && inputRef.current?.click()}
      className={`rounded-lg border border-dashed p-8 flex flex-col items-center gap-3 text-center transition-colors duration-150 ${
        state === 'idle' ? 'cursor-pointer' : ''
      } ${
        isDragOver
          ? 'border-[#FAFAFA] bg-[#1F1F23]'
          : 'border-[#27272A] bg-[#111113] hover:border-[#3F3F46] hover:bg-[#1F1F23]/60'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && processFile(e.target.files[0])}
      />

      {state === 'idle' && (
        <>
          <div className="w-9 h-9 rounded-md bg-[#18181B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA]">
            <Upload size={16} strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-sm font-medium text-[#FAFAFA]">
              Drop your PDF resume here, or click to browse
            </p>
            <p className="text-xs text-[#71717A] mt-1">
              PDF only · Extracted locally in your browser
            </p>
          </div>
        </>
      )}

      {state === 'loading' && (
        <>
          <Loader2
            size={18}
            strokeWidth={1.5}
            className="text-[#A1A1AA] animate-spin"
          />
          <div>
            <p className="text-sm font-medium text-[#FAFAFA]">
              Extracting resume text...
            </p>
            <p className="text-xs font-mono text-[#71717A] mt-0.5">
              {fileName}
            </p>
          </div>
        </>
      )}

      {state === 'success' && (
        <>
          <CheckCircle2
            size={18}
            strokeWidth={1.5}
            className="text-emerald-400"
          />
          <div>
            <p className="text-sm font-medium text-emerald-400">
              Resume extracted
            </p>
            <div className="flex items-center justify-center gap-3 mt-1.5 text-xs text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1">
                <FileText size={13} strokeWidth={1.5} />
                {fileName}
              </span>
              <span className="font-mono text-[#71717A] tabular-nums">
                {wordCount.toLocaleString()} words
              </span>
            </div>
          </div>
        </>
      )}

      {state === 'error' && (
        <>
          <AlertCircle size={18} strokeWidth={1.5} className="text-rose-400" />
          <div>
            <p className="text-sm font-medium text-rose-400">
              Extraction failed
            </p>
            <p className="text-xs text-[#A1A1AA] mt-1 max-w-sm">{errorMsg}</p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setState('idle');
                setErrorMsg('');
              }}
              className="mt-3 px-3 py-1.5 rounded-md text-xs font-medium border border-[#27272A] bg-[#18181B] text-[#FAFAFA] hover:bg-[#27272A] transition-colors duration-150"
            >
              Try again
            </button>
          </div>
        </>
      )}
    </div>
  );
}
