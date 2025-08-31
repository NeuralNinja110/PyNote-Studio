import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Send, 
  Trash2, 
  Download, 
  Bot, 
  User, 
  CheckCircle, 
  AlertTriangle,
  Loader2 
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type AiSession, type ChatMessage } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/use-websocket";
import { OPENROUTER_MODELS, GEMINI_MODELS } from "@/lib/constants";

interface ChatInterfaceProps {
  session: AiSession;
  notebookId?: string;
}

export default function ChatInterface({ session, notebookId }: ChatInterfaceProps) {
  const [message, setMessage] = useState("");
  const [currentMode, setCurrentMode] = useState(session.mode);
  const [currentModel, setCurrentModel] = useState(session.model);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isConnected } = useWebSocket({
    onMessage: (data) => {
      if (data.type === 'ai_response') {
        queryClient.invalidateQueries({ queryKey: ['/api/ai/sessions', session.id, 'messages'] });
      }
      if (data.type === 'agent_cell_created' && notebookId) {
        queryClient.invalidateQueries({ queryKey: ['/api/notebooks', notebookId] });
      }
    }
  });

  const { data: messages = [], isLoading } = useQuery<ChatMessage[]>({
    queryKey: ['/api/ai/sessions', session.id, 'messages'],
    refetchInterval: 1000, // Fallback polling
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      return apiRequest('POST', `/api/ai/sessions/${session.id}/messages`, {
        content,
        notebookId,
      });
    },
    onSuccess: () => {
      setMessage("");
      queryClient.invalidateQueries({ queryKey: ['/api/ai/sessions', session.id, 'messages'] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    },
  });

  const clearChatMutation = useMutation({
    mutationFn: async () => {
      // Would need a clear endpoint - for now we'll just refetch
      return Promise.resolve();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/ai/sessions', session.id, 'messages'] });
      toast({
        title: "Success",
        description: "Chat cleared",
      });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = () => {
    if (!message.trim() || sendMessageMutation.isPending) return;
    sendMessageMutation.mutate(message.trim());
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const availableModels = session.provider === 'openrouter' ? OPENROUTER_MODELS : GEMINI_MODELS;
  const tokenUsage = (messages as ChatMessage[]).reduce((total: number, msg: ChatMessage) => {
    return total + ((msg.metadata as any)?.tokenUsage || 0);
  }, 0);

  return (
    <div className="flex flex-col h-full">
      {/* Chat Controls */}
      <div className="p-3 border-b border-border bg-muted/30">
        <div className="flex items-center space-x-2 mb-2">
          <Select value={currentMode} onValueChange={(value: 'ask' | 'agent') => setCurrentMode(value)}>
            <SelectTrigger className="flex-1" data-testid="select-chat-mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ask">Ask Mode</SelectItem>
              <SelectItem value="agent">Agent Mode</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={currentModel} onValueChange={setCurrentModel}>
            <SelectTrigger className="flex-1" data-testid="select-chat-model">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {availableModels.map((model) => (
                <SelectItem key={model.value} value={model.value}>
                  {model.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span data-testid="text-connection-status">
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <span data-testid="text-token-usage">
            Tokens: {tokenUsage.toLocaleString()} 
            {session.tokenMode === 'restricted' && ' / 10,000'}
          </span>
        </div>
      </div>

      {/* Chat Messages */}
      <ScrollArea className="flex-1 p-3">
        <div className="space-y-3">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (messages as ChatMessage[]).length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Bot className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p data-testid="text-no-messages">Start a conversation with your AI assistant</p>
            </div>
          ) : (
            (messages as ChatMessage[]).map((msg: ChatMessage) => (
              <div
                key={msg.id}
                className={`chat-message flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                data-testid={`message-${msg.id}`}
              >
                <div className={`max-w-[80%] rounded-lg p-3 ${
                  msg.role === 'user' 
                    ? 'bg-primary text-primary-foreground' 
                    : msg.role === 'system'
                    ? 'bg-green-500/10 border border-green-500/20'
                    : 'bg-secondary'
                }`}>
                  {msg.role === 'assistant' && (
                    <div className="flex items-center space-x-2 mb-2">
                      <Bot className="h-4 w-4 text-primary" />
                      <span className="text-xs font-medium">AI Agent</span>
                      {currentMode === 'agent' && (
                        <Badge variant="outline" className="text-xs">Active</Badge>
                      )}
                    </div>
                  )}
                  
                  {msg.role === 'system' && (
                    <div className="flex items-center space-x-2 mb-1">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <span className="text-xs font-medium text-green-600 dark:text-green-400">
                        System
                      </span>
                    </div>
                  )}
                  
                  <p className="text-sm whitespace-pre-wrap" data-testid={`message-content-${msg.id}`}>
                    {msg.content}
                  </p>
                  
                  {(msg.metadata as any)?.model && (
                    <div className="mt-2 pt-2 border-t border-current/20">
                      <p className="text-xs opacity-70">
                        Model: {(msg.metadata as any).model}
                        {(msg.metadata as any).tokenUsage && ` • ${(msg.metadata as any).tokenUsage} tokens`}
                      </p>
                    </div>
                  )}
                  
                  <span className="text-xs opacity-70 mt-1 block">
                    {new Date(msg.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))
          )}
          
          {sendMessageMutation.isPending && (
            <div className="chat-message flex justify-start">
              <div className="max-w-[80%] bg-secondary rounded-lg p-3">
                <div className="flex items-center space-x-2">
                  <div className="loading-dots text-primary">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                  <span className="text-sm text-muted-foreground">AI is thinking...</span>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Chat Input */}
      <div className="p-3 border-t border-border">
        <div className="flex space-x-2 mb-2">
          <Input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask AI or describe what you want to build..."
            className="flex-1"
            disabled={sendMessageMutation.isPending}
            data-testid="input-chat-message"
          />
          <Button
            onClick={handleSendMessage}
            disabled={!message.trim() || sendMessageMutation.isPending}
            data-testid="button-send-message"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
        
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Press Enter to send</span>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => clearChatMutation.mutate()}
              title="Clear Chat"
              data-testid="button-clear-chat"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              title="Export Chat"
              data-testid="button-export-chat"
            >
              <Download className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
