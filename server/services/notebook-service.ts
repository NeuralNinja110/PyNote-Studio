import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs/promises';
import * as path from 'path';
import { storage } from '../storage';
import { type NotebookCell, type InsertNotebookCell } from '@shared/schema';

export interface ExecutionResult {
  success: boolean;
  output?: string;
  error?: string;
  executionTime: number;
}

export class NotebookService {
  private runningProcesses: Map<string, ChildProcess> = new Map();

  async executeCell(cellId: string): Promise<ExecutionResult> {
    const cell = await storage.getCell(cellId);
    if (!cell || cell.type !== 'code') {
      throw new Error('Invalid cell for execution');
    }

    // Mark cell as executing
    await storage.updateCell(cellId, { isExecuting: true, error: null });

    const startTime = Date.now();
    
    try {
      const result = await this.executePythonCode(cell.content, cellId);
      const executionTime = Date.now() - startTime;
      
      // Update cell with results
      await storage.updateCell(cellId, {
        isExecuting: false,
        output: result.output,
        error: result.error,
        executionCount: (cell.executionCount || 0) + 1,
      });

      return {
        success: result.success,
        output: result.output,
        error: result.error,
        executionTime,
      };
    } catch (error) {
      const executionTime = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      await storage.updateCell(cellId, {
        isExecuting: false,
        error: errorMessage,
      });

      return {
        success: false,
        error: errorMessage,
        executionTime,
      };
    }
  }

  async stopCellExecution(cellId: string): Promise<boolean> {
    const process = this.runningProcesses.get(cellId);
    if (process) {
      process.kill('SIGTERM');
      this.runningProcesses.delete(cellId);
      
      await storage.updateCell(cellId, {
        isExecuting: false,
        error: 'Execution stopped by user',
      });
      
      return true;
    }
    return false;
  }

  private async ensureRequirements(): Promise<void> {
    try {
      const requirementsPath = path.join(process.cwd(), 'requirements.txt');
      
      // Check if requirements.txt exists
      try {
        await fs.access(requirementsPath);
      } catch {
        // Create empty requirements.txt if it doesn't exist
        await fs.writeFile(requirementsPath, '');
        return;
      }

      // Read requirements.txt
      const requirements = await fs.readFile(requirementsPath, 'utf-8');
      if (requirements.trim()) {
        // Install requirements
        await new Promise<void>((resolve, reject) => {
          const pip = spawn('python3', ['-m', 'pip', 'install', '-r', 'requirements.txt'], {
            stdio: 'inherit',
            cwd: process.cwd()
          });
          pip.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`pip install failed with code ${code}`));
          });
        });
      }
    } catch (error) {
      console.error('Error ensuring requirements:', error);
    }
  }

  private async updateRequirements(packageName: string): Promise<void> {
    try {
      const requirementsPath = path.join(process.cwd(), 'requirements.txt');
      let requirements = '';
      
      try {
        requirements = await fs.readFile(requirementsPath, 'utf-8');
      } catch {
        // File doesn't exist, create it
      }

      const packages = requirements.split('\n').filter(line => line.trim());
      const packageBase = packageName.split('==')[0].split('>=')[0].split('<=')[0];
      
      if (!packages.some(pkg => pkg.startsWith(packageBase))) {
        packages.push(packageName);
        await fs.writeFile(requirementsPath, packages.join('\n') + '\n');
      }
    } catch (error) {
      console.error('Error updating requirements:', error);
    }
  }

  private async executePythonCode(code: string, cellId: string): Promise<ExecutionResult> {
    // Ensure requirements are installed
    await this.ensureRequirements();

    // Check if code contains pip install commands
    const pipInstallRegex = /!pip\s+install\s+([^\n]+)/g;
    let match;
    const pipPackages: string[] = [];
    
    while ((match = pipInstallRegex.exec(code)) !== null) {
      pipPackages.push(...match[1].split(/\s+/).filter(pkg => pkg.trim()));
    }

    // Install packages and update requirements.txt
    for (const pkg of pipPackages) {
      try {
        await new Promise<void>((resolve, reject) => {
          const pip = spawn('python3', ['-m', 'pip', 'install', pkg], {
            stdio: 'inherit',
            cwd: process.cwd()
          });
          pip.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`pip install ${pkg} failed`));
          });
        });
        await this.updateRequirements(pkg);
      } catch (error) {
        console.error(`Failed to install ${pkg}:`, error);
      }
    }

    // Remove pip install commands from code before execution
    const cleanCode = code.replace(/!pip\s+install\s+[^\n]+/g, '').trim();
    
    if (!cleanCode) {
      return {
        success: true,
        output: `Installed packages: ${pipPackages.join(', ')}`,
        executionTime: 0
      };
    }

    return new Promise((resolve) => {
      let output = '';
      let error = '';

      const pythonProcess = spawn('python3', ['-c', cleanCode], {
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: process.cwd(),
        env: { 
          ...process.env, 
          PYTHONUNBUFFERED: '1',
          PYTHONPATH: process.cwd()
        }
      });

      this.runningProcesses.set(cellId, pythonProcess);

      pythonProcess.stdout.on('data', (data) => {
        output += data.toString();
      });

      pythonProcess.stderr.on('data', (data) => {
        error += data.toString();
      });

      pythonProcess.on('close', (code) => {
        this.runningProcesses.delete(cellId);
        
        let finalOutput = output.trim();
        if (pipPackages.length > 0) {
          finalOutput = `Installed: ${pipPackages.join(', ')}\n\n${finalOutput}`;
        }
        
        resolve({
          success: code === 0,
          output: finalOutput,
          error: error.trim() || undefined,
          executionTime: 0, // Will be calculated by caller
        });
      });

      pythonProcess.on('error', (err) => {
        this.runningProcesses.delete(cellId);
        resolve({
          success: false,
          error: err.message,
          executionTime: 0,
        });
      });
    });
  }

  async createCell(
    notebookId: string, 
    type: 'code' | 'markdown' | 'raw', 
    content: string = '', 
    order?: number
  ): Promise<NotebookCell> {
    // Get the current highest order if not specified
    if (order === undefined) {
      const cells = await storage.getNotebookCells(notebookId);
      order = cells.length > 0 ? Math.max(...cells.map(c => c.order)) + 1 : 0;
    }

    const cellData: InsertNotebookCell = {
      notebookId,
      type,
      content,
      output: null,
      executionCount: null,
      order,
      isExecuting: false,
      error: null,
    };

    return await storage.createCell(cellData);
  }

  async insertCellAt(
    notebookId: string, 
    insertAfterOrder: number, 
    type: 'code' | 'markdown' | 'raw', 
    content: string = ''
  ): Promise<NotebookCell> {
    // Get all cells and shift orders
    const cells = await storage.getNotebookCells(notebookId);
    const cellsToShift = cells.filter(cell => cell.order > insertAfterOrder);
    
    // Shift existing cells
    for (const cell of cellsToShift) {
      await storage.updateCell(cell.id, { order: cell.order + 1 });
    }

    // Create new cell
    return await this.createCell(notebookId, type, content, insertAfterOrder + 1);
  }

  async deleteCell(cellId: string): Promise<boolean> {
    const cell = await storage.getCell(cellId);
    if (!cell) return false;

    // Stop execution if running
    await this.stopCellExecution(cellId);

    // Get all cells in the same notebook with higher order
    const cells = await storage.getNotebookCells(cell.notebookId);
    const cellsToShift = cells.filter(c => c.order > cell.order);

    // Delete the cell
    await storage.deleteCell(cellId);

    // Shift remaining cells down
    for (const cellToShift of cellsToShift) {
      await storage.updateCell(cellToShift.id, { order: cellToShift.order - 1 });
    }

    return true;
  }

  async moveCellUp(cellId: string): Promise<boolean> {
    const cell = await storage.getCell(cellId);
    if (!cell || cell.order === 0) return false;

    const cells = await storage.getNotebookCells(cell.notebookId);
    const previousCell = cells.find(c => c.order === cell.order - 1);
    
    if (!previousCell) return false;

    // Swap orders
    await storage.updateCell(cell.id, { order: cell.order - 1 });
    await storage.updateCell(previousCell.id, { order: previousCell.order + 1 });

    return true;
  }

  async moveCellDown(cellId: string): Promise<boolean> {
    const cell = await storage.getCell(cellId);
    if (!cell) return false;

    const cells = await storage.getNotebookCells(cell.notebookId);
    const nextCell = cells.find(c => c.order === cell.order + 1);
    
    if (!nextCell) return false;

    // Swap orders
    await storage.updateCell(cell.id, { order: cell.order + 1 });
    await storage.updateCell(nextCell.id, { order: nextCell.order - 1 });

    return true;
  }

  async runAllCells(notebookId: string): Promise<ExecutionResult[]> {
    const cells = await storage.getNotebookCells(notebookId);
    const codeCells = cells.filter(cell => cell.type === 'code');
    
    const results: ExecutionResult[] = [];
    
    for (const cell of codeCells) {
      const result = await this.executeCell(cell.id);
      results.push(result);
      
      // Stop execution if a cell fails
      if (!result.success) {
        break;
      }
    }
    
    return results;
  }

  async installPackage(packageName: string): Promise<ExecutionResult> {
    const installCode = `import subprocess
import sys

try:
    subprocess.check_call([sys.executable, "-m", "pip", "install", "${packageName}"])
    print(f"Successfully installed {packageName}")
except subprocess.CalledProcessError as e:
    print(f"Failed to install {packageName}: {e}")
    raise`;

    return this.executePythonCode(installCode, 'install-' + Date.now());
  }
}

export const notebookService = new NotebookService();
