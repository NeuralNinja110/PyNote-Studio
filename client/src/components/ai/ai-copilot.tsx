import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Bot, CheckCircle, Settings } from "lucide-react";
import { useAi } from "@/hooks/use-ai";
import ChatInterface from "./chat-interface";
import { OPENROUTER_MODELS, GEMINI_MODELS } from "@/lib/constants";

interface AiCopilotProps {
  notebookId?: string;
}

export default function AiCopilot({ notebookId }: AiCopilotProps) {
  const [provider, setProvider] = useState<'openrouter' | 'gemini'>('openrouter');
  const [apiKey, setApiKey] = useState("");
  const [selectedModel, setSelectedModel] = useState("");
  const [mode, setMode] = useState<'ask' | 'agent'>('ask');
  const [tokenMode, setTokenMode] = useState<'free' | 'restricted'>('free');
  
  const {
    session,
    isInitialized,
    initializeSession,
    isInitializing
  } = useAi();

  const handleInitialize = async () => {
    if (!apiKey.trim() || !selectedModel) {
      return;
    }

    await initializeSession({
      provider,
      model: selectedModel,
      mode,
      tokenMode,
      apiKey: apiKey.trim(),
    });
  };

  const availableModels = provider === 'openrouter' ? OPENROUTER_MODELS : GEMINI_MODELS;

  if (isInitialized && session) {
    return <ChatInterface session={session} notebookId={notebookId} />;
  }

  return (
    <div className="flex flex-col h-full">
      {/* AI Copilot Header */}
      <div className="p-4 border-b border-border gradient-bg text-primary-foreground">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-lg flex items-center" data-testid="text-ai-copilot-title">
            <Bot className="h-5 w-5 mr-2" />
            AI Copilot
          </h2>
          <div className="flex items-center space-x-2">
            {/* Token Mode Toggle */}
            <div className="flex items-center space-x-1 bg-white/20 rounded-md p-1">
              <Button
                variant={tokenMode === 'free' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setTokenMode('free')}
                className={tokenMode === 'free' ? 'bg-white/30 text-primary-foreground' : 'text-primary-foreground hover:bg-white/20'}
                data-testid="button-token-mode-free"
              >
                Free
              </Button>
              <Button
                variant={tokenMode === 'restricted' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setTokenMode('restricted')}
                className={tokenMode === 'restricted' ? 'bg-white/30 text-primary-foreground' : 'text-primary-foreground hover:bg-white/20'}
                data-testid="button-token-mode-restricted"
              >
                Restricted
              </Button>
            </div>
          </div>
        </div>

        {/* AI Configuration */}
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">AI Provider</label>
            <Select value={provider} onValueChange={(value: 'openrouter' | 'gemini') => setProvider(value)}>
              <SelectTrigger 
                className="w-full bg-white/20 border-white/30 text-white placeholder:text-white/70"
                data-testid="select-ai-provider"
              >
                <SelectValue placeholder="Select provider" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="openrouter">OpenRouter</SelectItem>
                <SelectItem value="gemini">Google Gemini</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">API Key</label>
            <Input
              type="password"
              placeholder="Enter your API key..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full bg-white/20 border-white/30 text-white placeholder:text-white/70"
              data-testid="input-api-key"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Model</label>
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger 
                className="w-full bg-white/20 border-white/30 text-white placeholder:text-white/70"
                data-testid="select-model"
              >
                <SelectValue placeholder="Select a model..." />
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

          <div>
            <label className="block text-sm font-medium mb-1">Mode</label>
            <Select value={mode} onValueChange={(value: 'ask' | 'agent') => setMode(value)}>
              <SelectTrigger 
                className="w-full bg-white/20 border-white/30 text-white placeholder:text-white/70"
                data-testid="select-mode"
              >
                <SelectValue placeholder="Select mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ask">Ask (Chat Only)</SelectItem>
                <SelectItem value="agent">Agent (Code Generation)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            onClick={handleInitialize}
            disabled={!apiKey.trim() || !selectedModel || isInitializing}
            className="w-full bg-white/30 hover:bg-white/40 text-primary-foreground"
            data-testid="button-initialize-ai"
          >
            {isInitializing ? 'Initializing...' : 'Continue'}
          </Button>
        </div>
      </div>

      {/* Setup Instructions */}
      <div className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <Bot className="h-12 w-12 text-muted-foreground mx-auto mb-2" />
            <CardTitle data-testid="text-setup-title">AI Copilot Setup</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground text-center">
              Enter your API key and select a model to start using the AI assistant.
            </p>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Code generation and execution</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Automatic error detection and fixing</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Knowledge graph context awareness</span>
              </div>
            </div>
            <div className="pt-4 border-t">
              <p className="text-xs text-muted-foreground">
                <strong>Ask Mode:</strong> Chat-based assistance and suggestions
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                <strong>Agent Mode:</strong> Autonomous code generation and execution
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
