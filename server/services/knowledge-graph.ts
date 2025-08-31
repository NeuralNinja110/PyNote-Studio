import { storage } from '../storage';
import { 
  type KnowledgeNode, 
  type KnowledgeRelationship, 
  type InsertKnowledgeNode, 
  type InsertKnowledgeRelationship,
  type NotebookCell 
} from '@shared/schema';

export interface KnowledgeContext {
  nodes: KnowledgeNode[];
  relationships: KnowledgeRelationship[];
  summary: string;
}

export class KnowledgeGraphService {
  async analyzeAndUpdateFromCell(cell: NotebookCell): Promise<void> {
    if (cell.type !== 'code') return;

    // Extract knowledge from the code
    const extractedNodes = this.extractNodesFromCode(cell.content, cell.notebookId!, cell.id);
    
    // Create or update knowledge nodes
    for (const nodeData of extractedNodes) {
      await this.createOrUpdateNode(nodeData);
    }

    // Analyze relationships
    await this.analyzeRelationships(cell.notebookId!);
  }

  private extractNodesFromCode(code: string, notebookId: string, cellId: string): InsertKnowledgeNode[] {
    const nodes: InsertKnowledgeNode[] = [];
    const lines = code.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      
      // Extract imports
      const importMatch = trimmed.match(/^import\s+([a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)*)/);
      if (importMatch) {
        nodes.push({
          type: 'library',
          name: importMatch[1],
          description: `Imported library: ${importMatch[1]}`,
          properties: { 
            importType: 'direct',
            line: trimmed 
          },
          notebookId,
          cellId,
        });
        continue;
      }

      // Extract from imports
      const fromImportMatch = trimmed.match(/^from\s+([a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)*)\s+import\s+(.+)/);
      if (fromImportMatch) {
        const library = fromImportMatch[1];
        const imports = fromImportMatch[2].split(',').map(s => s.trim());
        
        nodes.push({
          type: 'library',
          name: library,
          description: `Library with selective imports: ${library}`,
          properties: { 
            importType: 'selective',
            imports,
            line: trimmed 
          },
          notebookId,
          cellId,
        });
        continue;
      }

      // Extract function definitions
      const functionMatch = trimmed.match(/^def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
      if (functionMatch) {
        nodes.push({
          type: 'function',
          name: functionMatch[1],
          description: `Function definition: ${functionMatch[1]}`,
          properties: { 
            line: trimmed,
            definedInCell: cellId 
          },
          notebookId,
          cellId,
        });
        continue;
      }

      // Extract variable assignments
      const varMatch = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=/);
      if (varMatch && !trimmed.includes('def ') && !trimmed.includes('class ')) {
        nodes.push({
          type: 'variable',
          name: varMatch[1],
          description: `Variable assignment: ${varMatch[1]}`,
          properties: { 
            line: trimmed,
            assignedInCell: cellId 
          },
          notebookId,
          cellId,
        });
      }

      // Extract class definitions
      const classMatch = trimmed.match(/^class\s+([a-zA-Z_][a-zA-Z0-9_]*)/);
      if (classMatch) {
        nodes.push({
          type: 'concept',
          name: classMatch[1],
          description: `Class definition: ${classMatch[1]}`,
          properties: { 
            line: trimmed,
            type: 'class',
            definedInCell: cellId 
          },
          notebookId,
          cellId,
        });
      }
    }

    return nodes;
  }

  private async createOrUpdateNode(nodeData: InsertKnowledgeNode): Promise<KnowledgeNode> {
    // Check if node already exists
    const existingNodes = await storage.getKnowledgeNodes(nodeData.notebookId!);
    const existing = existingNodes.find(node => 
      node.name === nodeData.name && 
      node.type === nodeData.type && 
      node.notebookId === nodeData.notebookId
    );

    if (existing) {
      // Update existing node
      return await storage.updateKnowledgeNode(existing.id, {
        description: nodeData.description,
        properties: nodeData.properties,
        cellId: nodeData.cellId, // Update to latest cell
      });
    } else {
      // Create new node
      return await storage.createKnowledgeNode(nodeData);
    }
  }

  private async analyzeRelationships(notebookId: string): Promise<void> {
    const nodes = await storage.getKnowledgeNodes(notebookId);
    const cells = await storage.getNotebookCells(notebookId);

    // Analyze dependencies between nodes
    for (const cell of cells.filter(c => c.type === 'code')) {
      const cellNodes = nodes.filter(n => n.cellId === cell.id);
      const usedNodes = this.findUsedNodes(cell.content, nodes);

      // Create "uses" relationships
      for (const cellNode of cellNodes) {
        for (const usedNode of usedNodes) {
          if (cellNode.id !== usedNode.id) {
            await this.createRelationshipIfNotExists(cellNode.id, usedNode.id, 'uses');
          }
        }
      }

      // Create "depends_on" relationships for imports
      const importNodes = cellNodes.filter(n => n.type === 'library');
      const variableNodes = cellNodes.filter(n => n.type === 'variable' || n.type === 'function');
      
      for (const varNode of variableNodes) {
        for (const importNode of importNodes) {
          await this.createRelationshipIfNotExists(varNode.id, importNode.id, 'depends_on');
        }
      }
    }
  }

  private findUsedNodes(code: string, allNodes: KnowledgeNode[]): KnowledgeNode[] {
    const usedNodes: KnowledgeNode[] = [];
    
    for (const node of allNodes) {
      // Check if the node name appears in the code
      const regex = new RegExp(`\\b${node.name}\\b`, 'g');
      if (regex.test(code)) {
        usedNodes.push(node);
      }
    }
    
    return usedNodes;
  }

  private async createRelationshipIfNotExists(
    fromNodeId: string, 
    toNodeId: string, 
    relationship: string
  ): Promise<void> {
    const existingRelationships = await storage.getKnowledgeRelationships(fromNodeId);
    const exists = existingRelationships.some(rel => 
      rel.toNodeId === toNodeId && rel.relationship === relationship
    );

    if (!exists) {
      await storage.createKnowledgeRelationship({
        fromNodeId,
        toNodeId,
        relationship,
        weight: 1,
      });
    }
  }

  async getContextForNotebook(notebookId: string): Promise<KnowledgeContext> {
    const nodes = await storage.getKnowledgeNodes(notebookId);
    const relationships = await storage.getKnowledgeRelationships();
    
    // Filter relationships relevant to this notebook
    const nodeIds = new Set(nodes.map(n => n.id));
    const relevantRelationships = relationships.filter(rel => 
      nodeIds.has(rel.fromNodeId) || nodeIds.has(rel.toNodeId)
    );

    const summary = this.generateContextSummary(nodes, relevantRelationships);

    return {
      nodes,
      relationships: relevantRelationships,
      summary,
    };
  }

  private generateContextSummary(nodes: KnowledgeNode[], relationships: KnowledgeRelationship[]): string {
    const libraries = nodes.filter(n => n.type === 'library');
    const functions = nodes.filter(n => n.type === 'function');
    const variables = nodes.filter(n => n.type === 'variable');
    const concepts = nodes.filter(n => n.type === 'concept');

    let summary = 'Current notebook context:\n\n';

    if (libraries.length > 0) {
      summary += `Libraries: ${libraries.map(l => l.name).join(', ')}\n`;
    }

    if (functions.length > 0) {
      summary += `Functions: ${functions.map(f => f.name).join(', ')}\n`;
    }

    if (variables.length > 0) {
      summary += `Variables: ${variables.map(v => v.name).join(', ')}\n`;
    }

    if (concepts.length > 0) {
      summary += `Classes/Concepts: ${concepts.map(c => c.name).join(', ')}\n`;
    }

    summary += `\nTotal relationships: ${relationships.length}`;

    return summary;
  }

  async clearNotebookContext(notebookId: string): Promise<void> {
    const nodes = await storage.getKnowledgeNodes(notebookId);
    
    for (const node of nodes) {
      // Note: In a real implementation, we would delete relationships and nodes
      // For now, we skip deletion since we can't access private storage maps
    }
  }

  async getGlobalContext(): Promise<KnowledgeContext> {
    const nodes = await storage.getKnowledgeNodes();
    const relationships = await storage.getKnowledgeRelationships();
    const summary = this.generateContextSummary(nodes, relationships);

    return {
      nodes,
      relationships,
      summary,
    };
  }
}

export const knowledgeGraphService = new KnowledgeGraphService();
