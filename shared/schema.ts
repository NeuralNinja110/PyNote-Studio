import { sql } from "drizzle-orm";
import { pgTable, text, varchar, jsonb, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// File System
export const files = pgTable("files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  path: text("path").notNull().unique(),
  type: text("type").notNull(), // 'file' | 'folder' | 'notebook'
  content: text("content"), // For text files and notebooks
  parentId: varchar("parent_id"),
  size: integer("size").default(0),
  mimeType: text("mime_type"),
  createdAt: timestamp("created_at").default(sql`now()`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`now()`).notNull(),
});

// Notebook Cells
export const notebookCells = pgTable("notebook_cells", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  notebookId: varchar("notebook_id").references(() => files.id).notNull(),
  type: text("type").notNull(), // 'code' | 'markdown' | 'raw'
  content: text("content").notNull(),
  output: text("output"),
  executionCount: integer("execution_count"),
  order: integer("order").notNull(),
  isExecuting: boolean("is_executing").default(false),
  error: text("error"),
  createdAt: timestamp("created_at").default(sql`now()`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`now()`).notNull(),
});

// AI Sessions
export const aiSessions = pgTable("ai_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  provider: text("provider").notNull(), // 'openrouter' | 'gemini'
  model: text("model").notNull(),
  mode: text("mode").notNull(), // 'ask' | 'agent'
  tokenMode: text("token_mode").notNull(), // 'free' | 'restricted'
  apiKey: text("api_key").notNull(),
  context: jsonb("context"), // Knowledge graph and session context
  createdAt: timestamp("created_at").default(sql`now()`).notNull(),
});

// Chat Messages
export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").references(() => aiSessions.id).notNull(),
  role: text("role").notNull(), // 'user' | 'assistant' | 'system'
  content: text("content").notNull(),
  metadata: jsonb("metadata"), // Token usage, model info, etc.
  createdAt: timestamp("created_at").default(sql`now()`).notNull(),
});

// Knowledge Graph Nodes
export const knowledgeNodes = pgTable("knowledge_nodes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(), // 'concept' | 'function' | 'library' | 'variable'
  name: text("name").notNull(),
  description: text("description"),
  properties: jsonb("properties"),
  notebookId: varchar("notebook_id").references(() => files.id),
  cellId: varchar("cell_id").references(() => notebookCells.id),
  createdAt: timestamp("created_at").default(sql`now()`).notNull(),
});

// Knowledge Graph Relationships
export const knowledgeRelationships = pgTable("knowledge_relationships", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fromNodeId: varchar("from_node_id").references(() => knowledgeNodes.id).notNull(),
  toNodeId: varchar("to_node_id").references(() => knowledgeNodes.id).notNull(),
  relationship: text("relationship").notNull(), // 'uses' | 'depends_on' | 'related_to'
  weight: integer("weight").default(1),
  createdAt: timestamp("created_at").default(sql`now()`).notNull(),
});

// Insert Schemas
export const insertFileSchema = createInsertSchema(files).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertNotebookCellSchema = createInsertSchema(notebookCells).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAiSessionSchema = createInsertSchema(aiSessions).omit({
  id: true,
  createdAt: true,
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true,
});

export const insertKnowledgeNodeSchema = createInsertSchema(knowledgeNodes).omit({
  id: true,
  createdAt: true,
});

export const insertKnowledgeRelationshipSchema = createInsertSchema(knowledgeRelationships).omit({
  id: true,
  createdAt: true,
});

// Types
export type File = typeof files.$inferSelect;
export type InsertFile = z.infer<typeof insertFileSchema>;

export type NotebookCell = typeof notebookCells.$inferSelect;
export type InsertNotebookCell = z.infer<typeof insertNotebookCellSchema>;

export type AiSession = typeof aiSessions.$inferSelect;
export type InsertAiSession = z.infer<typeof insertAiSessionSchema>;

export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;

export type KnowledgeNode = typeof knowledgeNodes.$inferSelect;
export type InsertKnowledgeNode = z.infer<typeof insertKnowledgeNodeSchema>;

export type KnowledgeRelationship = typeof knowledgeRelationships.$inferSelect;
export type InsertKnowledgeRelationship = z.infer<typeof insertKnowledgeRelationshipSchema>;

// Additional Types
export interface FileTreeNode extends File {
  children?: FileTreeNode[];
}

export interface NotebookData {
  id: string;
  name: string;
  cells: NotebookCell[];
}

export interface AiResponse {
  content: string;
  actions?: Array<{
    type: 'create_cell' | 'execute_cell' | 'install_package';
    payload: any;
  }>;
  metadata?: {
    tokenUsage?: number;
    model?: string;
  };
}

export interface KnowledgeGraph {
  nodes: KnowledgeNode[];
  relationships: KnowledgeRelationship[];
}
