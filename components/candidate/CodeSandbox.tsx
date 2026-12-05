'use client';

import { useState } from 'react';
import Editor from '@monaco-editor/react';
import { GlowCard } from '@/components/ui/GlowCard';
import {
  Play,
  Check,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Terminal,
} from 'lucide-react';

interface CodeSandboxProps {
  onComplete: (sandboxResult: string) => void;
}

export function CodeSandbox({ onComplete }: CodeSandboxProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [code, setCode] = useState(
    'def twoSum(nums, target):\n    # Write your solution here\n    pass\n'
  );
  const [output, setOutput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [isPassed, setIsPassed] = useState<boolean | null>(null);

  const runCode = async () => {
    setIsRunning(true);
    setIsExpanded(true);
    try {
      const res = await fetch('https://emacsx.com/api/v2/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: 'python',
          version: '*',
          files: [{ name: 'main.py', content: code }],
        }),
      });
      const data = await res.json();

      const out = data.run?.output || data.compile?.output || 'No output.';
      setOutput(out);

      const passed =
        data.run?.code === 0 && !out.toLowerCase().includes('traceback');
      setIsPassed(passed);

      const resultStr = `[CODE SANDBOX EXECUTION]\nCode:\n${code}\n\nOutput:\n${out}\n\nStatus: ${passed ? 'PASS' : 'FAIL'}`;
      onComplete(resultStr);
    } catch (e) {
      setOutput('Execution failed. ' + String(e));
      setIsPassed(false);
      onComplete(`[CODE SANDBOX EXECUTION]\nStatus: FAIL\nError: ${String(e)}`);
    }
    setIsRunning(false);
  };

  return (
    <GlowCard
      glowColor="cyan"
      hover={false}
      className="overflow-hidden flex flex-col bg-[#1e1e1e]"
    >
      <div className="px-4 py-3 border-b border-gray-800/80 bg-nt-bg flex justify-between items-center gap-3">
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          className="flex items-center gap-2.5 text-left flex-1 min-w-0"
        >
          <div className="w-7 h-7 rounded-lg bg-nt-cyan/10 border border-nt-cyan/25 flex items-center justify-center flex-shrink-0">
            <Terminal size={13} className="text-nt-cyan" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-semibold text-white">
                Algorithm Challenge (Optional)
              </h3>
              {isPassed === true && (
                <span className="text-[10px] font-mono text-green-400 flex items-center gap-0.5">
                  <Check size={10} /> PASS
                </span>
              )}
              {isPassed === false && (
                <span className="text-[10px] font-mono text-red-400 flex items-center gap-0.5">
                  <AlertCircle size={10} /> FAIL
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-500 truncate">
              Two Sum in Python ·{' '}
              {isExpanded
                ? 'Click to minimize'
                : 'Click to expand editor & terminal'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 flex-shrink-0">
          {isExpanded && (
            <button
              type="button"
              onClick={runCode}
              disabled={isRunning}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-nt-cyan/10 text-nt-cyan text-xs font-medium hover:bg-nt-cyan/20 transition-all border border-nt-cyan/30 disabled:opacity-50"
            >
              {isRunning ? (
                'Running...'
              ) : (
                <>
                  <Play size={11} /> Run Code
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            className="p-1.5 rounded-lg bg-nt-bg-2 border border-gray-800 text-gray-400 hover:text-white transition-colors"
            title={
              isExpanded
                ? 'Minimize coding challenge'
                : 'Expand coding challenge'
            }
          >
            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <>
          <div className="relative h-[150px]">
            <Editor
              height="100%"
              defaultLanguage="python"
              theme="vs-dark"
              value={code}
              onChange={(v) => setCode(v || '')}
              options={{
                minimap: { enabled: false },
                fontSize: 12,
                scrollBeyondLastLine: false,
                lineNumbersMinChars: 3,
              }}
            />
          </div>

          <div className="px-3 py-2 border-t border-gray-800 bg-black min-h-[56px] max-h-[90px] font-mono text-[11px] overflow-y-auto">
            <div className="text-gray-500 mb-1 flex items-center gap-2">
              Terminal Output
              {isPassed === true && (
                <span className="text-green-400 flex items-center gap-1">
                  <Check size={11} /> PASS
                </span>
              )}
              {isPassed === false && (
                <span className="text-red-400 flex items-center gap-1">
                  <AlertCircle size={11} /> FAIL
                </span>
              )}
            </div>
            <pre className="text-gray-300 whitespace-pre-wrap">
              {output || 'Click Run Code to execute.'}
            </pre>
          </div>
        </>
      )}
    </GlowCard>
  );
}
