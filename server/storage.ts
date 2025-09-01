import { 
  type File, 
  type InsertFile, 
  type NotebookCell, 
  type InsertNotebookCell,
  type AiSession,
  type InsertAiSession,
  type ChatMessage,
  type InsertChatMessage,
  type KnowledgeNode,
  type InsertKnowledgeNode,
  type KnowledgeRelationship,
  type InsertKnowledgeRelationship,
  type FileTreeNode,
  type NotebookData
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // File operations
  getFile(id: string): Promise<File | undefined>;
  getFileByPath(path: string): Promise<File | undefined>;
  getFilesByParent(parentId: string | null): Promise<File[]>;
  getFileTree(): Promise<FileTreeNode[]>;
  createFile(file: InsertFile): Promise<File>;
  updateFile(id: string, updates: Partial<InsertFile>): Promise<File>;
  deleteFile(id: string): Promise<boolean>;
  
  // Notebook operations
  getNotebook(id: string): Promise<NotebookData | undefined>;
  getNotebookCells(notebookId: string): Promise<NotebookCell[]>;
  getCell(id: string): Promise<NotebookCell | undefined>;
  createCell(cell: InsertNotebookCell): Promise<NotebookCell>;
  updateCell(id: string, updates: Partial<InsertNotebookCell>): Promise<NotebookCell>;
  deleteCell(id: string): Promise<boolean>;
  reorderCells(notebookId: string, cellOrders: Array<{ id: string; order: number }>): Promise<boolean>;
  
  // AI operations
  createAiSession(session: InsertAiSession): Promise<AiSession>;
  getAiSession(id: string): Promise<AiSession | undefined>;
  updateAiSession(id: string, updates: Partial<InsertAiSession>): Promise<AiSession>;
  getChatMessages(sessionId: string): Promise<ChatMessage[]>;
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  
  // Knowledge graph operations
  getKnowledgeNodes(notebookId?: string): Promise<KnowledgeNode[]>;
  createKnowledgeNode(node: InsertKnowledgeNode): Promise<KnowledgeNode>;
  updateKnowledgeNode(id: string, updates: Partial<InsertKnowledgeNode>): Promise<KnowledgeNode>;
  getKnowledgeRelationships(nodeId?: string): Promise<KnowledgeRelationship[]>;
  createKnowledgeRelationship(relationship: InsertKnowledgeRelationship): Promise<KnowledgeRelationship>;
}

export class MemStorage implements IStorage {
  private files: Map<string, File>;
  private cells: Map<string, NotebookCell>;
  private sessions: Map<string, AiSession>;
  private messages: Map<string, ChatMessage>;
  private knowledgeNodes: Map<string, KnowledgeNode>;
  private knowledgeRelationships: Map<string, KnowledgeRelationship>;

  constructor() {
    this.files = new Map();
    this.cells = new Map();
    this.sessions = new Map();
    this.messages = new Map();
    this.knowledgeNodes = new Map();
    this.knowledgeRelationships = new Map();
    
    this.initializeDefaultStructure();
  }

  private initializeDefaultStructure() {
    const now = new Date();
    
    // Create root folder
    const rootFolder: File = {
      id: randomUUID(),
      name: "my-notebook-project",
      path: "/",
      type: "folder",
      content: null,
      parentId: null,
      size: 0,
      mimeType: null,
      createdAt: now,
      updatedAt: now,
    };
    this.files.set(rootFolder.id, rootFolder);

    // Create notebooks folder
    const notebooksFolder: File = {
      id: randomUUID(),
      name: "notebooks",
      path: "/notebooks",
      type: "folder",
      content: null,
      parentId: rootFolder.id,
      size: 0,
      mimeType: null,
      createdAt: now,
      updatedAt: now,
    };
    this.files.set(notebooksFolder.id, notebooksFolder);

    // Create data folder
    const dataFolder: File = {
      id: randomUUID(),
      name: "data",
      path: "/data",
      type: "folder",
      content: null,
      parentId: rootFolder.id,
      size: 0,
      mimeType: null,
      createdAt: now,
      updatedAt: now,
    };
    this.files.set(dataFolder.id, dataFolder);

    // Create sample notebook
    const sampleNotebook: File = {
      id: randomUUID(),
      name: "data_analysis.py",
      path: "/notebooks/data_analysis.py",
      type: "notebook",
      content: "",
      parentId: notebooksFolder.id,
      size: 0,
      mimeType: "application/x-python",
      createdAt: now,
      updatedAt: now,
    };
    this.files.set(sampleNotebook.id, sampleNotebook);

    // Create sample cells for the notebook
    const importCell: NotebookCell = {
      id: randomUUID(),
      notebookId: sampleNotebook.id,
      type: "code",
      content: "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\nprint(\"Libraries imported successfully!\")",
      output: "Libraries imported successfully!",
      executionCount: 1,
      order: 0,
      isExecuting: false,
      error: null,
      createdAt: now,
      updatedAt: now,
    };
    this.cells.set(importCell.id, importCell);

    const markdownCell: NotebookCell = {
      id: randomUUID(),
      notebookId: sampleNotebook.id,
      type: "markdown",
      content: "# Data Analysis Report\n\nThis notebook demonstrates basic data analysis using pandas and numpy libraries. We'll explore the dataset structure and generate insights.",
      output: null,
      executionCount: null,
      order: 1,
      isExecuting: false,
      error: null,
      createdAt: now,
      updatedAt: now,
    };
    this.cells.set(markdownCell.id, markdownCell);
  }

  // File operations
  async getFile(id: string): Promise<File | undefined> {
    return this.files.get(id);
  }

  async getFileByPath(path: string): Promise<File | undefined> {
    return Array.from(this.files.values()).find(file => file.path === path);
  }

  async getFilesByParent(parentId: string | null): Promise<File[]> {
    return Array.from(this.files.values()).filter(file => file.parentId === parentId);
  }

  async getFileTree(): Promise<FileTreeNode[]> {
    const buildTree = (parentId: string | null): FileTreeNode[] => {
      const children = Array.from(this.files.values())
        .filter(file => file.parentId === parentId)
        .sort((a, b) => {
          if (a.type === 'folder' && b.type !== 'folder') return -1;
          if (a.type !== 'folder' && b.type === 'folder') return 1;
          return a.name.localeCompare(b.name);
        });

      return children.map(file => ({
        ...file,
        children: file.type === 'folder' ? buildTree(file.id) : undefined,
      }));
    };

    return buildTree(null);
  }

  async createFile(insertFile: InsertFile): Promise<File> {
    const id = randomUUID();
    const now = new Date();
    
    // Generate path if not provided
    let filePath = insertFile.path;
    if (!filePath) {
      const parentPath = insertFile.parentId 
        ? (await this.getFile(insertFile.parentId))?.path || '/' 
        : '/';
      filePath = parentPath === '/' 
        ? `/${insertFile.name}` 
        : `${parentPath}/${insertFile.name}`;
    }
    
    const file: File = {
      id,
      name: insertFile.name,
      path: filePath,
      type: insertFile.type,
      content: insertFile.content || null,
      parentId: insertFile.parentId || null,
      size: insertFile.size || 0,
      mimeType: insertFile.mimeType || null,
      createdAt: now,
      updatedAt: now,
    };
    this.files.set(id, file);
    return file;
  }

  async updateFile(id: string, updates: Partial<InsertFile>): Promise<File> {
    const file = this.files.get(id);
    if (!file) throw new Error('File not found');
    
    const updated: File = {
      ...file,
      ...updates,
      updatedAt: new Date(),
    };
    this.files.set(id, updated);
    return updated;
  }

  async deleteFile(id: string): Promise<boolean> {
    const file = this.files.get(id);
    if (!file) return false;
    
    // Delete children recursively if it's a folder
    if (file.type === 'folder') {
      const children = await this.getFilesByParent(id);
      for (const child of children) {
        await this.deleteFile(child.id);
      }
    }
    
    // Delete associated cells if it's a notebook
    if (file.type === 'notebook') {
      const cells = await this.getNotebookCells(id);
      for (const cell of cells) {
        this.cells.delete(cell.id);
      }
    }
    
    return this.files.delete(id);
  }

  // Notebook operations
  async getNotebook(id: string): Promise<NotebookData | undefined> {
    const file = await this.getFile(id);
    if (!file || file.type !== 'notebook') return undefined;
    
    const cells = await this.getNotebookCells(id);
    return {
      id: file.id,
      name: file.name,
      cells,
    };
  }

  async getNotebookCells(notebookId: string): Promise<NotebookCell[]> {
    return Array.from(this.cells.values())
      .filter(cell => cell.notebookId === notebookId)
      .sort((a, b) => a.order - b.order);
  }

  async getCell(id: string): Promise<NotebookCell | undefined> {
    return this.cells.get(id);
  }

  async createCell(insertCell: InsertNotebookCell): Promise<NotebookCell> {
    const id = randomUUID();
    const now = new Date();
    const cell: NotebookCell = {
      id,
      notebookId: insertCell.notebookId,
      type: insertCell.type,
      content: insertCell.content,
      output: insertCell.output || null,
      executionCount: insertCell.executionCount || null,
      order: insertCell.order,
      isExecuting: insertCell.isExecuting || false,
      error: insertCell.error || null,
      createdAt: now,
      updatedAt: now,
    };
    this.cells.set(id, cell);
    return cell;
  }

  async updateCell(id: string, updates: Partial<InsertNotebookCell>): Promise<NotebookCell> {
    const cell = this.cells.get(id);
    if (!cell) throw new Error('Cell not found');
    
    const updated: NotebookCell = {
      ...cell,
      ...updates,
      updatedAt: new Date(),
    };
    this.cells.set(id, updated);
    return updated;
  }

  async deleteCell(id: string): Promise<boolean> {
    return this.cells.delete(id);
  }

  async reorderCells(notebookId: string, cellOrders: Array<{ id: string; order: number }>): Promise<boolean> {
    for (const { id, order } of cellOrders) {
      const cell = this.cells.get(id);
      if (cell && cell.notebookId === notebookId) {
        await this.updateCell(id, { order });
      }
    }
    return true;
  }

  // AI operations
  async createAiSession(insertSession: InsertAiSession): Promise<AiSession> {
    const id = randomUUID();
    const now = new Date();
    const session: AiSession = {
      id,
      provider: insertSession.provider,
      model: insertSession.model,
      mode: insertSession.mode,
      tokenMode: insertSession.tokenMode,
      apiKey: insertSession.apiKey,
      context: insertSession.context || null,
      createdAt: now,
    };
    this.sessions.set(id, session);
    return session;
  }

  async getAiSession(id: string): Promise<AiSession | undefined> {
    return this.sessions.get(id);
  }

  async updateAiSession(id: string, updates: Partial<InsertAiSession>): Promise<AiSession> {
    const session = this.sessions.get(id);
    if (!session) throw new Error('AI session not found');
    
    const updated: AiSession = {
      ...session,
      ...updates,
    };
    this.sessions.set(id, updated);
    return updated;
  }

  async getChatMessages(sessionId: string): Promise<ChatMessage[]> {
    return Array.from(this.messages.values())
      .filter(message => message.sessionId === sessionId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async createChatMessage(insertMessage: InsertChatMessage): Promise<ChatMessage> {
    const id = randomUUID();
    const now = new Date();
    const message: ChatMessage = {
      id,
      sessionId: insertMessage.sessionId,
      role: insertMessage.role,
      content: insertMessage.content,
      metadata: insertMessage.metadata || {},
      createdAt: now,
    };
    this.messages.set(id, message);
    return message;
  }

  // Knowledge graph operations
  async getKnowledgeNodes(notebookId?: string): Promise<KnowledgeNode[]> {
    const nodes = Array.from(this.knowledgeNodes.values());
    return notebookId 
      ? nodes.filter(node => node.notebookId === notebookId)
      : nodes;
  }

  async createKnowledgeNode(insertNode: InsertKnowledgeNode): Promise<KnowledgeNode> {
    const id = randomUUID();
    const now = new Date();
    const node: KnowledgeNode = {
      id,
      type: insertNode.type,
      name: insertNode.name,
      description: insertNode.description || null,
      properties: insertNode.properties || {},
      notebookId: insertNode.notebookId || null,
      cellId: insertNode.cellId || null,
      createdAt: now,
    };
    this.knowledgeNodes.set(id, node);
    return node;
  }

  async updateKnowledgeNode(id: string, updates: Partial<InsertKnowledgeNode>): Promise<KnowledgeNode> {
    const node = this.knowledgeNodes.get(id);
    if (!node) throw new Error('Knowledge node not found');
    
    const updated: KnowledgeNode = {
      ...node,
      ...updates,
    };
    this.knowledgeNodes.set(id, updated);
    return updated;
  }

  async getKnowledgeRelationships(nodeId?: string): Promise<KnowledgeRelationship[]> {
    const relationships = Array.from(this.knowledgeRelationships.values());
    return nodeId 
      ? relationships.filter(rel => rel.fromNodeId === nodeId || rel.toNodeId === nodeId)
      : relationships;
  }

  async createKnowledgeRelationship(insertRelationship: InsertKnowledgeRelationship): Promise<KnowledgeRelationship> {
    const id = randomUUID();
    const now = new Date();
    const relationship: KnowledgeRelationship = {
      id,
      fromNodeId: insertRelationship.fromNodeId,
      toNodeId: insertRelationship.toNodeId,
      relationship: insertRelationship.relationship,
      weight: insertRelationship.weight || 1,
      createdAt: now,
    };
    this.knowledgeRelationships.set(id, relationship);
    return relationship;
  }
}

export const storage = new MemStorage();
