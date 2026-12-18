import React, { useState, useEffect, useRef } from 'react';
import { Bot, Send, Sparkles, User, RefreshCw, Loader2, MessageSquare } from 'lucide-react';

interface ScriptAssistantProps {
    currentScript: string;
    onUpdateScript: (newScript: string) => void;
}

interface Message {
    role: 'user' | 'assistant';
    content: string;
}

export const ScriptAssistant = ({ currentScript, onUpdateScript }: ScriptAssistantProps) => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [charCount, setCharCount] = useState(0);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Update character count
    useEffect(() => {
        // Count alphabets and numbers, ignore spaces for "character/alphabet" count if strictly requested,
        // but usually "character count" includes spaces. User said "number of character/alphabets numbers".
        // Let's count all characters for standard length, and maybe show non-space count too if needed.
        // For now, standard length.
        setCharCount(currentScript.length);
    }, [currentScript]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSendMessage = async (text: string, targetLen?: number) => {
        if (!text.trim() && !targetLen) return;

        const userMsg = text || (targetLen ? `Adjust length to ~${targetLen} characters` : 'Refine script');
        const newMessages = [...messages, { role: 'user', content: userMsg } as Message];
        setMessages(newMessages);
        setInput('');
        setIsLoading(true);

        try {
            const response = await fetch('/api/ai/refine', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    script: currentScript,
                    instruction: text,
                    targetLength: targetLen
                })
            });

            if (!response.ok) throw new Error('Failed to refine');
            if (!response.body) throw new Error('No stream');

            // Create a temporary message for the streaming response
            const assistantMsgIndex = newMessages.length;
            const updatedMessages = [...newMessages, { role: 'assistant', content: '' } as Message];
            setMessages(updatedMessages);

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let streamedScript = '';

            while (true) {
                const { value, done } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value);
                streamedScript += chunk;

                // Update the chat message to show "Thinking..." or result? 
                // Actually, we want to UPDATE the script directly or show it in chat?
                // User said "chat in the ai script", "send to another model", "send to model to response accurately".
                // Usually, assistants reply in chat AND update the script.
                // Let's update the SCRIPT in real-time as it streams, that's the cool way.
            }

            // Update the actual script editor
            onUpdateScript(streamedScript);

            // Update chat to say "Done!"
            setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last.role === 'assistant') {
                    return [...prev.slice(0, -1), { role: 'assistant', content: 'Script updated!' }];
                }
                return prev;
            });

        } catch (error) {
            console.error(error);
            setMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }]);
        } finally {
            setIsLoading(false);
        }
    };

    const getSuggestions = () => {
        if (charCount === 0) return [];

        // Round to nearest 50
        const rounded = Math.round(charCount / 50) * 50;
        const suggestions = [
            Math.max(50, rounded - 50),
            rounded,
            rounded + 50
        ];

        // Remove current roughly equal count
        return [...new Set(suggestions)].filter(s => Math.abs(s - charCount) > 10).sort((a, b) => a - b);
    };

    return (
        <div className="flex flex-col h-[300px] border-t border-[#1f1f1f] bg-[#0F0F0F]">
            {/* Header / Stats */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-[#1f1f1f] bg-[#141414]">
                <div className="flex items-center gap-2 text-xs text-gray-400">
                    <Bot className="w-3.5 h-3.5 text-purple-400" />
                    <span className="font-bold text-gray-300">AI Assistant</span>
                </div>
                <div className="text-[10px] font-mono text-gray-500 bg-[#1a1a1a] px-2 py-0.5 rounded border border-[#2a2a2a]">
                    {charCount} chars
                </div>
            </div>

            {/* Chat Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 modern-scrollbar">
                {messages.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-full opacity-50 space-y-2">
                        <Sparkles className="w-8 h-8 text-purple-500/50" />
                        <p className="text-xs text-gray-500 text-center max-w-[200px]">
                            Ask me to make the script funnier, shorter, or verify facts. Here are some length suggestions:
                        </p>
                    </div>
                )}

                {messages.map((msg, i) => (
                    <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        {msg.role === 'assistant' && (
                            <div className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center shrink-0">
                                <Bot className="w-3.5 h-3.5 text-purple-400" />
                            </div>
                        )}
                        <div className={`text-xs py-2 px-3 rounded-lg max-w-[85%] ${msg.role === 'user'
                                ? 'bg-purple-600 text-white rounded-br-none'
                                : 'bg-[#1f1f1f] text-gray-200 rounded-bl-none'
                            }`}>
                            {msg.content}
                        </div>
                        {msg.role === 'user' && (
                            <div className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center shrink-0">
                                <User className="w-3.5 h-3.5 text-gray-300" />
                            </div>
                        )}
                    </div>
                ))}
                {isLoading && (
                    <div className="flex gap-2">
                        <div className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center shrink-0">
                            <Bot className="w-3.5 h-3.5 text-purple-400" />
                        </div>
                        <div className="bg-[#1f1f1f] py-2 px-3 rounded-lg rounded-bl-none text-xs text-gray-400 flex items-center gap-2">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Writing...
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Suggestion Chips */}
            <div className="px-4 py-2 flex gap-2 overflow-x-auto modern-scrollbar no-scrollbar">
                {getSuggestions().map(len => (
                    <button
                        key={len}
                        onClick={() => handleSendMessage('', len)}
                        disabled={isLoading}
                        className="text-[10px] whitespace-nowrap bg-[#1f1f1f] hover:bg-[#2a2a2a] border border-[#2a2a2a] px-2.5 py-1 rounded-full text-purple-300 transition flex items-center gap-1"
                    >
                        Make {len} chars
                    </button>
                ))}
            </div>

            {/* Input Area */}
            <div className="p-3 bg-[#141414] border-t border-[#1f1f1f] flex gap-2">
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage(input)}
                    placeholder="Resize to 500 characters, make it funnier..."
                    className="flex-1 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500 placeholder-gray-600"
                    disabled={isLoading}
                />
                <button
                    onClick={() => handleSendMessage(input)}
                    disabled={isLoading || !input.trim()}
                    className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white p-2 rounded-lg transition"
                >
                    <Send className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
};
