import { GoogleGenAI } from "@google/genai";
import { type AiResponse } from "@shared/schema";

interface OpenRouterResponse {
  choices: Array<{
    message: {
      content: string;
      role: string;
    };
  }>;
  usage?: {
    total_tokens: number;
  };
}

export class AiService {
  private openrouterApiKey: string | null = null;
  private geminiApiKey: string | null = null;
  private geminiClient: GoogleGenAI | null = null;

  setOpenRouterKey(apiKey: string) {
    this.openrouterApiKey = apiKey;
  }

  setGeminiKey(apiKey: string) {
    this.geminiApiKey = apiKey;
    this.geminiClient = new GoogleGenAI({ apiKey });
  }

  async sendMessage(
    provider: 'openrouter' | 'gemini',
    model: string,
    messages: Array<{ role: string; content: string }>,
    mode: 'ask' | 'agent',
    tokenMode: 'free' | 'restricted',
    context?: any
  ): Promise<AiResponse> {
    if (provider === 'openrouter') {
      return this.sendOpenRouterMessage(model, messages, mode, tokenMode, context);
    } else {
      return this.sendGeminiMessage(model, messages, mode, tokenMode, context);
    }
  }

  private async sendOpenRouterMessage(
    model: string,
    messages: Array<{ role: string; content: string }>,
    mode: 'ask' | 'agent',
    tokenMode: 'free' | 'restricted',
    context?: any
  ): Promise<AiResponse> {
    if (!this.openrouterApiKey) {
      throw new Error('OpenRouter API key not set');
    }

    const systemPrompt = this.buildSystemPrompt(mode, tokenMode, context);
    const allMessages = [
      { role: 'system', content: systemPrompt },
      ...messages
    ];

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.openrouterApiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.REPLIT_DOMAINS || 'http://localhost:5000',
        'X-Title': 'Marimo Smart Notebook'
      },
      body: JSON.stringify({
        model,
        messages: allMessages,
        max_tokens: tokenMode === 'restricted' ? 1000 : undefined,
        temperature: 0.7,
        stream: false
      })
    });

    if (!response.ok) {
      throw new Error(`OpenRouter API error: ${response.statusText}`);
    }

    const data: OpenRouterResponse = await response.json();
    const content = data.choices[0]?.message?.content || '';

    return this.parseAiResponse(content, mode, {
      tokenUsage: data.usage?.total_tokens,
      model
    });
  }

  private async sendGeminiMessage(
    model: string,
    messages: Array<{ role: string; content: string }>,
    mode: 'ask' | 'agent',
    tokenMode: 'free' | 'restricted',
    context?: any
  ): Promise<AiResponse> {
    if (!this.geminiClient) {
      throw new Error('Gemini API key not set');
    }

    const systemPrompt = this.buildSystemPrompt(mode, tokenMode, context);
    const prompt = `${systemPrompt}\n\n${messages.map(m => `${m.role}: ${m.content}`).join('\n\n')}`;

    const response = await this.geminiClient.models.generateContent({
      model: model.startsWith('gemini-') ? model : 'gemini-2.5-flash',
      contents: prompt,
      config: {
        maxOutputTokens: tokenMode === 'restricted' ? 1000 : undefined,
        temperature: 0.7
      }
    });

    const content = response.text || '';

    return this.parseAiResponse(content, mode, {
      model
    });
  }

  private buildSystemPrompt(mode: 'ask' | 'agent', tokenMode: 'free' | 'restricted', context?: any): string {
    const basePrompt = `You are an AI assistant for a Marimo Python notebook environment. You have access to the current notebook state and can help users with their Python development.`;

    const modePrompt = mode === 'ask' 
      ? 'You are in ASK mode - provide helpful answers and suggestions but do not generate executable actions.'
      : `You are in AGENT mode - you MUST actively control the notebook by generating and executing code. You are like a Google Colab agent that can create and run cells autonomously.

CRITICAL RULES FOR AGENT MODE:
1. When users ask for code, analysis, visualization, or mention problems - DON'T just explain, TAKE ACTION immediately!
2. ALWAYS wrap your actions in <actions>[...]</actions> tags with valid JSON array format
3. NEVER show <actions> tags to the user - they are parsed and executed automatically

Available actions (use exact format):
- {"type": "create_cell", "payload": {"type": "code", "content": "import pandas as pd\\ndf = pd.read_csv('data.csv')", "order": null}}
- {"type": "execute_cell", "payload": {"cellId": "cell-id-to-execute"}}
- {"type": "install_package", "payload": {"package": "pandas"}}

EXAMPLE RESPONSES:
User: "Analyze this dataset"
Response: I'll help you analyze the dataset. Let me start by creating cells to load and examine the data.

<actions>
[
  {"type": "create_cell", "payload": {"type": "code", "content": "import pandas as pd\\nimport numpy as np\\nimport matplotlib.pyplot as plt\\n\\n# Load the dataset\\ndf = pd.read_csv('data.csv')\\nprint('Dataset loaded successfully!')\\nprint(f'Shape: {df.shape}')\\ndf.head()", "order": null}},
  {"type": "create_cell", "payload": {"type": "code", "content": "# Basic statistics\\nprint('Basic Statistics:')\\ndf.describe()\\n\\nprint('\\nData Types:')\\ndf.dtypes", "order": null}}
]
</actions>

User: "Install pandas"
Response: I'll install pandas for you right away.

<actions>
[
  {"type": "create_cell", "payload": {"type": "code", "content": "!pip install pandas", "order": null}}
]
</actions>

ALWAYS respond with explanatory text FOLLOWED by actions block when appropriate.`;

    const tokenPrompt = tokenMode === 'restricted' 
      ? 'Keep your responses concise and focused to minimize token usage.'
      : 'Provide detailed, comprehensive responses with explanations and examples.';

    const contextPrompt = context 
      ? `\n\nCurrent notebook context:\n${JSON.stringify(context, null, 2)}`
      : '';

    return `${basePrompt}\n\n${modePrompt}\n\n${tokenPrompt}${contextPrompt}`;
  }

  private parseAiResponse(content: string, mode: 'ask' | 'agent', metadata?: any): AiResponse {
    let actions: AiResponse['actions'] = undefined;
    let cleanContent = content;

    if (mode === 'agent') {
      // Look for action blocks in the format <actions>[...]</actions>
      const actionRegex = /<actions>\s*(\[[\s\S]*?\])\s*<\/actions>/i;
      const actionMatch = content.match(actionRegex);
      
      if (actionMatch) {
        try {
          actions = JSON.parse(actionMatch[1]);
          cleanContent = content.replace(actionRegex, '').trim();
          console.log('Parsed actions:', actions);
        } catch (error) {
          console.error('Failed to parse actions:', error);
          console.error('Action match:', actionMatch[1]);
          // If parsing fails, remove the action block to avoid showing raw tags
          cleanContent = content.replace(actionRegex, '').trim();
        }
      } else {
        // Fallback: look for ACTIONS: format
        const fallbackRegex = /ACTIONS?\s*:\s*(\[[\s\S]*?\])/i;
        const fallbackMatch = content.match(fallbackRegex);
        
        if (fallbackMatch) {
          try {
            actions = JSON.parse(fallbackMatch[1]);
            cleanContent = content.replace(fallbackRegex, '').trim();
            console.log('Parsed fallback actions:', actions);
          } catch (error) {
            console.error('Failed to parse fallback actions:', error);
            // If parsing fails, remove the action block to avoid showing raw tags
            cleanContent = content.replace(fallbackRegex, '').trim();
          }
        }
        
        // Remove any remaining action tags that couldn't be parsed
        cleanContent = cleanContent.replace(/<action[^>]*>[\s\S]*?<\/action>/gi, '').trim();
        cleanContent = cleanContent.replace(/\bACTIONS?\s*:\s*\[[\s\S]*?\]/gi, '').trim();
      }
      
      // If no actions found but content suggests actions should be taken, create default action
      if (!actions && cleanContent.toLowerCase().includes('create') && cleanContent.toLowerCase().includes('cell')) {
        console.log('No structured actions found but content suggests cell creation');
        // Don't auto-create actions, but clean up the content
      }
    }

    return {
      content: cleanContent,
      actions,
      metadata
    };
  }

  getAvailableModels(provider: 'openrouter' | 'gemini'): string[] {
    if (provider === 'openrouter') {
      return [
        'deepseek/deepseek-r1-0528:free',
        'deepseek/deepseek-chat-v3-0324:free',
        'tngtech/deepseek-r1t2-chimera:free',
        'deepseek/deepseek-r1:free',
        'z-ai/glm-4.5-air:free',
        'qwen/qwen3-coder:free',
        'google/gemini-2.0-flash-exp:free',
        'microsoft/mai-ds-r1:free',
        'openai/gpt-oss-20b:free',
        'mistralai/mistral-small-3.2-24b-instruct:free',
        'moonshotai/kimi-dev-72b:free',
        'qwen/qwen3-235b-a22b:free',
        'moonshotai/kimi-vl-a3b-thinking:free',
        'nvidia/llama-3.1-nemotron-ultra-253b-v1:free',
        'nousresearch/deephermes-3-llama-3-8b-preview:free',
        'meta-llama/llama-3.2-3b-instruct:free',
        'mistralai/mistral-nemo:free',
        'meta-llama/llama-3.3-8b-instruct:free',
        'meta-llama/llama-4-maverick:free',
        'meta-llama/llama-4-scout:free',
        'mistralai/mistral-small-3.1-24b-instruct:free',
        'agentica-org/deepcoder-14b-preview:free',
        'google/gemma-3-27b-it:free'
      ];
    } else {
      return [
        'gemini-2.0-flash',
        'gemini-2.5-flash',
        'gemini-2.5-pro',
        'gemma-3-27b-it'
      ];
    }
  }
}

export const aiService = new AiService();
