import * as fs from 'fs/promises';
import * as path from 'path';
import { storage } from '../storage';
import { type InsertFile } from '@shared/schema';

export class FileService {
  private readonly uploadsDir = path.join(process.cwd(), 'uploads');

  constructor() {
    this.ensureUploadsDir();
  }

  private async ensureUploadsDir() {
    try {
      await fs.access(this.uploadsDir);
    } catch {
      await fs.mkdir(this.uploadsDir, { recursive: true });
    }
  }

  async uploadFile(
    filename: string, 
    content: Buffer, 
    mimeType: string, 
    parentId: string | null = null
  ): Promise<string> {
    const fileId = `${Date.now()}-${filename}`;
    const filePath = path.join(this.uploadsDir, fileId);
    
    await fs.writeFile(filePath, content);

    const file: InsertFile = {
      name: filename,
      path: `/uploads/${fileId}`,
      type: 'file',
      content: null, // Binary files don't store content in DB
      parentId,
      size: content.length,
      mimeType,
    };

    await storage.createFile(file);
    return fileId;
  }

  async readFile(filePath: string): Promise<Buffer> {
    const fullPath = path.join(this.uploadsDir, path.basename(filePath));
    return await fs.readFile(fullPath);
  }

  async deleteFile(filePath: string): Promise<boolean> {
    try {
      const fullPath = path.join(this.uploadsDir, path.basename(filePath));
      await fs.unlink(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  async createDirectory(name: string, parentId: string | null = null): Promise<string> {
    const parentPath = parentId ? (await storage.getFile(parentId))?.path || '/' : '/';
    const fullPath = path.posix.join(parentPath, name);

    const directory: InsertFile = {
      name,
      path: fullPath,
      type: 'folder',
      content: null,
      parentId,
      size: 0,
      mimeType: null,
    };

    const created = await storage.createFile(directory);
    return created.id;
  }

  async renameFile(fileId: string, newName: string): Promise<boolean> {
    const file = await storage.getFile(fileId);
    if (!file) return false;

    const parentPath = file.parentId ? (await storage.getFile(file.parentId))?.path || '/' : '/';
    const newPath = path.posix.join(parentPath, newName);

    await storage.updateFile(fileId, {
      name: newName,
      path: newPath,
    });

    return true;
  }

  async moveFile(fileId: string, newParentId: string | null): Promise<boolean> {
    const file = await storage.getFile(fileId);
    if (!file) return false;

    const parentPath = newParentId ? (await storage.getFile(newParentId))?.path || '/' : '/';
    const newPath = path.posix.join(parentPath, file.name);

    await storage.updateFile(fileId, {
      parentId: newParentId,
      path: newPath,
    });

    return true;
  }

  isValidFileName(name: string): boolean {
    return !name.includes('/') && !name.includes('\\') && name.length > 0 && name.length <= 255;
  }

  getFileExtension(filename: string): string {
    return path.extname(filename).toLowerCase();
  }

  isNotebookFile(filename: string): boolean {
    return this.getFileExtension(filename) === '.py';
  }
}

export const fileService = new FileService();
