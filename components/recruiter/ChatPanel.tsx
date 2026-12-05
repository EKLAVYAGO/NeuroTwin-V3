'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, MessageSquare } from 'lucide-react';
import { MessageBubble } from './MessageBubble';
import { MicButton } from './MicButton';
import { LoadingPulse } from '@/components/ui/LoadingPulse';
import type { TwinMessage, MicState } from '@/types';

interface ChatPanelProps {
  messages: TwinMessage[];
  isLoading: boolean;
  micState: MicState;
  playingMessageId: string | null;
  onSendQuestion: (question: string) => void;
  onMicStart: () => void;
  onMicStop: () => void;
}

export function ChatPanel({
  messages,
  isLoading,
  micState,
  playingMessageId,
  onSendQuestion,
  onMicStart,
  onMicStop,
}: ChatPanelProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [textInput, setTextInput] = useState('');

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleTextSend = () => {
    if (!textInput.trim() || isLoading) return;
    onSendQuestion(textInput.trim());
    setTextInput('');
  };

  return (
    <div className="flex flex-col h-full bg-[#09090B]">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-center py-12">
            <div className="w-9 h-9 rounded-md bg-[#18181B] border border-[#27272A] flex items-center justify-center text-[#71717A]">
              <MessageSquare size={16} strokeWidth={1.5} />
            </div>
            <p className="text-sm text-[#A1A1AA]">
              Ask a question to query the candidate&apos;s knowledge base
            </p>
            <p className="text-xs font-mono text-[#71717A]">
              All responses are grounded in verified candidate records
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isPlaying={playingMessageId === msg.id}
          />
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-[#18181B] border border-[#27272A] rounded-lg">
              <LoadingPulse label="Querying knowledge base..." />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="p-3.5 border-t border-[#27272A] bg-[#111113]">
        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleTextSend();
                }
              }}
              placeholder="Type a question or hold mic to speak..."
              rows={1}
              className="w-full bg-[#09090B] border border-[#27272A] rounded-md px-3 py-2 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#3F3F46] resize-none transition-colors duration-150"
              style={{ minHeight: '38px', maxHeight: '110px' }}
            />
          </div>
          <button
            type="button"
            onClick={handleTextSend}
            disabled={isLoading || !textInput.trim()}
            aria-label="Send question"
            className="h-[38px] px-3 rounded-md bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-40 transition-colors duration-150"
          >
            <Send size={14} strokeWidth={1.5} />
          </button>
          <MicButton state={micState} onStart={onMicStart} onStop={onMicStop} />
        </div>
      </div>
    </div>
  );
}
