import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import multer from "multer";
import { storage } from "./storage";
import { fileService } from "./services/file-service";
import { notebookService } from "./services/notebook-service";
import { aiService } from "./services/ai-service";
import { knowledgeGraphService } from "./services/knowledge-graph";
import { 
  insertFileSchema, 
  insertNotebookCellSchema, 
  insertAiSessionSchema, 
  insertChatMessageSchema 
} from "@shared/schema";

const upload = multer({ storage: multer.memoryStorage() });

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  // WebSocket server for real-time updates
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    console.log('WebSocket connection established');
    
    ws.on('message', async (message) => {
      try {
        const data = JSON.parse(message.toString());
        
        switch (data.type) {
          case 'ping':
            ws.send(JSON.stringify({ type: 'pong' }));
            break;
          case 'subscribe':
            // Handle subscription to specific events
            break;
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      console.log('WebSocket connection closed');
    });
  });

  // Broadcast function for real-time updates
  const broadcast = (data: any) => {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(data));
      }
    });
  };

  // File system routes
  app.get('/api/files/tree', async (req, res) => {
    try {
      const tree = await storage.getFileTree();
      res.json(tree);
    } catch (error) {
      res.status(500).json({ error: 'Failed to get file tree' });
    }
  });

  app.get('/api/files/:id', async (req, res) => {
    try {
      const file = await storage.getFile(req.params.id);
      if (!file) {
        return res.status(404).json({ error: 'File not found' });
      }
      res.json(file);
    } catch (error) {
      res.status(500).json({ error: 'Failed to get file' });
    }
  });

  app.post('/api/files', async (req, res) => {
    try {
      console.log('Creating file with data:', req.body);
      
      // Validate required fields manually
      const { name, type, parentId, content } = req.body;
      
      if (!name || !type) {
        return res.status(400).json({ error: 'Name and type are required' });
      }
      
      if (type !== 'file' && type !== 'folder' && type !== 'notebook') {
        return res.status(400).json({ error: 'Invalid file type. Must be file, folder, or notebook.' });
      }
      
      if (type === 'folder') {
        const id = await fileService.createDirectory(name, parentId || null);
        const file = await storage.getFile(id);
        broadcast({ type: 'file_created', data: file });
        res.json(file);
      } else {
        // For file creation, determine if it's a notebook or regular file
        const isNotebook = name.endsWith('.py');
        const fileToCreate = {
          name,
          type: isNotebook ? 'notebook' : 'file',
          content: content || '',
          parentId: parentId || null,
          size: content ? content.length : 0,
          mimeType: isNotebook ? 'text/x-python' : 'text/plain',
          path: '', // Will be set by storage
        };
        
        const file = await storage.createFile(fileToCreate);
        
        // If it's a notebook, create a default cell
        if (isNotebook) {
          try {
            await notebookService.createCell(file.id, 'code', '# Welcome to your new notebook\nprint("Hello, World!")');
          } catch (cellError) {
            console.warn('Failed to create default cell:', cellError);
          }
        }
        
        broadcast({ type: 'file_created', data: file });
        res.json(file);
      }
    } catch (error) {
      console.error('File creation error:', error);
      res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid file data' });
    }
  });

  app.put('/api/files/:id', async (req, res) => {
    try {
      const updates = insertFileSchema.partial().parse(req.body);
      const file = await storage.updateFile(req.params.id, updates);
      broadcast({ type: 'file_updated', data: file });
      res.json(file);
    } catch (error) {
      res.status(400).json({ error: 'Failed to update file' });
    }
  });

  app.delete('/api/files/:id', async (req, res) => {
    try {
      const success = await storage.deleteFile(req.params.id);
      if (success) {
        broadcast({ type: 'file_deleted', data: { id: req.params.id } });
        res.json({ success: true });
      } else {
        res.status(404).json({ error: 'File not found' });
      }
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete file' });
    }
  });

  app.post('/api/files/upload', upload.array('files'), async (req, res) => {
    try {
      if (!req.files || !Array.isArray(req.files)) {
        return res.status(400).json({ error: 'No files uploaded' });
      }

      const parentId = req.body.parentId || null;
      const uploadedFiles = [];

      for (const file of req.files) {
        const fileId = await fileService.uploadFile(
          file.originalname,
          file.buffer,
          file.mimetype,
          parentId
        );
        const uploadedFile = await storage.getFileByPath(`/uploads/${fileId}`);
        uploadedFiles.push(uploadedFile);
      }

      broadcast({ type: 'files_uploaded', data: uploadedFiles });
      res.json(uploadedFiles);
    } catch (error) {
      res.status(500).json({ error: 'Upload failed' });
    }
  });

  // Notebook routes
  app.get('/api/notebooks/:id', async (req, res) => {
    try {
      const notebook = await storage.getNotebook(req.params.id);
      if (!notebook) {
        return res.status(404).json({ error: 'Notebook not found' });
      }
      res.json(notebook);
    } catch (error) {
      res.status(500).json({ error: 'Failed to get notebook' });
    }
  });

  app.get('/api/notebooks/:id/cells', async (req, res) => {
    try {
      const cells = await storage.getNotebookCells(req.params.id);
      res.json(cells);
    } catch (error) {
      res.status(500).json({ error: 'Failed to get cells' });
    }
  });

  app.post('/api/notebooks/:id/cells', async (req, res) => {
    try {
      console.log('Creating cell with data:', req.body);
      
      // Validate required fields manually since the schema might be too strict
      const { type, content = '', order, insertAfter } = req.body;
      
      if (!type || (type !== 'code' && type !== 'markdown' && type !== 'raw')) {
        return res.status(400).json({ error: 'Invalid cell type. Must be code, markdown, or raw.' });
      }
      
      let cell;
      if (insertAfter !== undefined) {
        cell = await notebookService.insertCellAt(
          req.params.id,
          insertAfter,
          type,
          content
        );
      } else {
        cell = await notebookService.createCell(
          req.params.id,
          type,
          content,
          order
        );
      }

      // Update knowledge graph
      try {
        await knowledgeGraphService.analyzeAndUpdateFromCell(cell);
      } catch (kgError) {
        console.warn('Knowledge graph update failed:', kgError);
        // Don't fail the whole request if knowledge graph fails
      }
      
      broadcast({ type: 'cell_created', data: cell });
      res.json(cell);
    } catch (error) {
      console.error('Cell creation error:', error);
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create cell' });
    }
  });

  app.put('/api/cells/:id', async (req, res) => {
    try {
      const updates = insertNotebookCellSchema.partial().parse(req.body);
      const cell = await storage.updateCell(req.params.id, updates);
      
      // Update knowledge graph if content changed
      if (updates.content) {
        await knowledgeGraphService.analyzeAndUpdateFromCell(cell);
      }
      
      broadcast({ type: 'cell_updated', data: cell });
      res.json(cell);
    } catch (error) {
      res.status(400).json({ error: 'Failed to update cell' });
    }
  });

  app.delete('/api/cells/:id', async (req, res) => {
    try {
      const success = await notebookService.deleteCell(req.params.id);
      if (success) {
        broadcast({ type: 'cell_deleted', data: { id: req.params.id } });
        res.json({ success: true });
      } else {
        res.status(404).json({ error: 'Cell not found' });
      }
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete cell' });
    }
  });

  app.post('/api/cells/:id/execute', async (req, res) => {
    try {
      const result = await notebookService.executeCell(req.params.id);
      
      // Get updated cell data
      const cell = await storage.getCell(req.params.id);
      broadcast({ type: 'cell_executed', data: { cell, result } });
      
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: 'Execution failed' });
    }
  });

  app.post('/api/cells/:id/stop', async (req, res) => {
    try {
      const success = await notebookService.stopCellExecution(req.params.id);
      res.json({ success });
    } catch (error) {
      res.status(500).json({ error: 'Failed to stop execution' });
    }
  });

  app.post('/api/notebooks/:id/run-all', async (req, res) => {
    try {
      const results = await notebookService.runAllCells(req.params.id);
      broadcast({ type: 'notebook_executed', data: { notebookId: req.params.id, results } });
      res.json(results);
    } catch (error) {
      res.status(500).json({ error: 'Failed to run all cells' });
    }
  });

  app.post('/api/cells/:id/move-up', async (req, res) => {
    try {
      const success = await notebookService.moveCellUp(req.params.id);
      if (success) {
        const cell = await storage.getCell(req.params.id);
        broadcast({ type: 'cell_moved', data: cell });
      }
      res.json({ success });
    } catch (error) {
      res.status(500).json({ error: 'Failed to move cell' });
    }
  });

  app.post('/api/cells/:id/move-down', async (req, res) => {
    try {
      const success = await notebookService.moveCellDown(req.params.id);
      if (success) {
        const cell = await storage.getCell(req.params.id);
        broadcast({ type: 'cell_moved', data: cell });
      }
      res.json({ success });
    } catch (error) {
      res.status(500).json({ error: 'Failed to move cell' });
    }
  });

  // AI routes
  app.post('/api/ai/sessions', async (req, res) => {
    try {
      const sessionData = insertAiSessionSchema.parse(req.body);
      
      // Set API key for the appropriate service
      if (sessionData.provider === 'openrouter') {
        aiService.setOpenRouterKey(sessionData.apiKey);
      } else {
        aiService.setGeminiKey(sessionData.apiKey);
      }
      
      const session = await storage.createAiSession(sessionData);
      res.json(session);
    } catch (error) {
      res.status(400).json({ error: 'Failed to create AI session' });
    }
  });

  app.get('/api/ai/sessions/:id/messages', async (req, res) => {
    try {
      const messages = await storage.getChatMessages(req.params.id);
      res.json(messages);
    } catch (error) {
      res.status(500).json({ error: 'Failed to get messages' });
    }
  });

  app.post('/api/ai/sessions/:id/messages', async (req, res) => {
    try {
      const { content, notebookId } = req.body;
      const session = await storage.getAiSession(req.params.id);
      
      if (!session) {
        return res.status(404).json({ error: 'AI session not found' });
      }

      // Create user message
      const userMessage = await storage.createChatMessage({
        sessionId: req.params.id,
        role: 'user',
        content,
        metadata: {},
      });

      // Get context for the AI
      let context = {};
      if (notebookId) {
        const knowledgeContext = await knowledgeGraphService.getContextForNotebook(notebookId);
        const notebook = await storage.getNotebook(notebookId);
        context = {
          notebook,
          knowledge: knowledgeContext.summary,
          nodes: knowledgeContext.nodes.slice(0, 20), // Limit context size
        };
      }

      // Get chat history
      const messages = await storage.getChatMessages(req.params.id);
      const chatHistory = messages.slice(-10).map(m => ({ // Last 10 messages
        role: m.role,
        content: m.content,
      }));

      // Send to AI
      const aiResponse = await aiService.sendMessage(
        session.provider as 'openrouter' | 'gemini',
        session.model,
        chatHistory,
        session.mode as 'ask' | 'agent',
        session.tokenMode as 'free' | 'restricted',
        context
      );

      // Create AI response message
      const aiMessage = await storage.createChatMessage({
        sessionId: req.params.id,
        role: 'assistant',
        content: aiResponse.content,
        metadata: aiResponse.metadata || {},
      });

      // Execute actions if in agent mode
      if (session.mode === 'agent' && aiResponse.actions && notebookId) {
        console.log('Executing agent actions:', aiResponse.actions);
        for (const action of aiResponse.actions) {
          try {
            switch (action.type) {
              case 'create_cell':
                console.log('Creating cell:', action.payload);
                const cell = await notebookService.createCell(
                  notebookId,
                  action.payload.type,
                  action.payload.content,
                  action.payload.order
                );
                try {
                  await knowledgeGraphService.analyzeAndUpdateFromCell(cell);
                } catch (kgError) {
                  console.warn('Knowledge graph update failed:', kgError);
                }
                broadcast({ type: 'agent_cell_created', data: cell });
                
                // Auto-execute code cells created by agent
                if (cell.type === 'code') {
                  console.log('Auto-executing created cell:', cell.id);
                  try {
                    const result = await notebookService.executeCell(cell.id);
                    broadcast({ type: 'agent_cell_executed', data: { cellId: cell.id, result } });
                  } catch (execError) {
                    console.error('Failed to execute agent-created cell:', execError);
                  }
                }
                break;
                
              case 'execute_cell':
                console.log('Executing cell:', action.payload.cellId);
                try {
                  const result = await notebookService.executeCell(action.payload.cellId);
                  broadcast({ type: 'agent_cell_executed', data: { cellId: action.payload.cellId, result } });
                } catch (execError) {
                  console.error('Failed to execute cell:', execError);
                }
                break;
                
              case 'install_package':
                console.log('Installing package:', action.payload.package);
                try {
                  const installCode = `!pip install ${action.payload.package}`;
                  const installCell = await notebookService.createCell(notebookId, 'code', installCode);
                  const packageResult = await notebookService.executeCell(installCell.id);
                  broadcast({ type: 'agent_package_installed', data: { package: action.payload.package, result: packageResult } });
                } catch (installError) {
                  console.error('Failed to install package:', installError);
                }
                break;
                
              default:
                console.warn('Unknown action type:', action.type);
            }
          } catch (actionError) {
            console.error('Failed to execute action:', actionError);
          }
        }
      }

      broadcast({ type: 'ai_response', data: { userMessage, aiMessage, actions: aiResponse.actions } });
      res.json({ userMessage, aiMessage, actions: aiResponse.actions });
    } catch (error) {
      res.status(500).json({ error: 'Failed to process AI message' });
    }
  });

  app.get('/api/ai/models/:provider', async (req, res) => {
    try {
      const providerParam = req.params.provider;
      if (providerParam !== 'openrouter' && providerParam !== 'gemini') {
        return res.status(400).json({ error: 'Invalid provider' });
      }
      const provider = providerParam as 'openrouter' | 'gemini';
      const models = aiService.getAvailableModels(provider);
      res.json(models);
    } catch (error) {
      res.status(400).json({ error: 'Invalid provider' });
    }
  });

  // Knowledge graph routes
  app.get('/api/knowledge/:notebookId', async (req, res) => {
    try {
      const context = await knowledgeGraphService.getContextForNotebook(req.params.notebookId);
      res.json(context);
    } catch (error) {
      res.status(500).json({ error: 'Failed to get knowledge context' });
    }
  });

  app.delete('/api/knowledge/:notebookId', async (req, res) => {
    try {
      await knowledgeGraphService.clearNotebookContext(req.params.notebookId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to clear knowledge context' });
    }
  });

  return httpServer;
}
