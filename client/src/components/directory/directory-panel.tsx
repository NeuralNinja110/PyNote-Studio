import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  FilePlus, 
  FolderPlus, 
  Upload, 
  Search 
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FileTreeNode } from "@shared/schema";
import FileTree from "./file-tree";
import { apiRequest } from "@/lib/queryClient";

interface DirectoryPanelProps {
  fileTree: FileTreeNode[];
}

export default function DirectoryPanel({ fileTree }: DirectoryPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [createType, setCreateType] = useState<'file' | 'folder'>('file');
  const [createName, setCreateName] = useState("");
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createFileMutation = useMutation({
    mutationFn: async (data: { name: string; type: string; parentId: string | null }) => {
      return apiRequest('POST', '/api/files', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/files/tree'] });
      setShowCreateDialog(false);
      setCreateName("");
      toast({
        title: "Success",
        description: `${createType === 'file' ? 'File' : 'Folder'} created successfully`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: `Failed to create ${createType}`,
        variant: "destructive",
      });
    },
  });

  const uploadFilesMutation = useMutation({
    mutationFn: async (files: FileList) => {
      const formData = new FormData();
      Array.from(files).forEach(file => {
        formData.append('files', file);
      });
      if (selectedParentId) {
        formData.append('parentId', selectedParentId);
      }

      const response = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/files/tree'] });
      setShowUploadDialog(false);
      toast({
        title: "Success",
        description: "Files uploaded successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to upload files",
        variant: "destructive",
      });
    },
  });

  const handleCreateFile = () => {
    setCreateType('file');
    setShowCreateDialog(true);
  };

  const handleCreateFolder = () => {
    setCreateType('folder');
    setShowCreateDialog(true);
  };

  const handleCreate = () => {
    if (!createName.trim()) return;

    const name = createType === 'file' && !createName.endsWith('.py') 
      ? `${createName}.py` 
      : createName;

    createFileMutation.mutate({
      name,
      type: createType === 'file' ? 'file' : 'folder',
      parentId: selectedParentId,
    });
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      uploadFilesMutation.mutate(files);
    }
  };

  const searchInTree = (nodes: FileTreeNode[], query: string): FileTreeNode[] => {
    const result: FileTreeNode[] = [];
    
    for (const node of nodes) {
      const nameMatch = node.name.toLowerCase().includes(query.toLowerCase());
      const childMatches = node.children ? searchInTree(node.children, query) : [];
      
      if (nameMatch || childMatches.length > 0) {
        result.push({
          ...node,
          children: childMatches.length > 0 ? childMatches : node.children
        });
      }
    }
    
    return result;
  };

  const filteredTree = searchQuery 
    ? searchInTree(fileTree, searchQuery)
    : fileTree;

  return (
    <>
      {/* Directory Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-lg" data-testid="text-project-explorer">Project Explorer</h2>
          <div className="flex space-x-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCreateFile}
              title="New File"
              data-testid="button-create-file"
            >
              <FilePlus className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCreateFolder}
              title="New Folder"
              data-testid="button-create-folder"
            >
              <FolderPlus className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowUploadDialog(true)}
              title="Upload File"
              data-testid="button-upload-file"
            >
              <Upload className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="relative">
          <Input
            type="text"
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8"
            data-testid="input-search-files"
          />
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        </div>
      </div>

      {/* File Tree */}
      <div className="flex-1 overflow-y-auto p-2">
        <FileTree 
          nodes={filteredTree} 
          onSelectParent={setSelectedParentId}
        />
      </div>

      {/* Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Files</DialogTitle>
          </DialogHeader>
          <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
            <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground mb-2">
              Drag and drop files here or click to browse
            </p>
            <input
              type="file"
              multiple
              onChange={handleFileUpload}
              className="hidden"
              id="fileInput"
              data-testid="input-file-upload"
            />
            <Button 
              onClick={() => document.getElementById('fileInput')?.click()}
              data-testid="button-choose-files"
            >
              Choose Files
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Create New {createType === 'file' ? 'File' : 'Folder'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder={`Enter ${createType} name...`}
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleCreate()}
              data-testid="input-create-name"
            />
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => setShowCreateDialog(false)}
                data-testid="button-cancel-create"
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreate}
                disabled={!createName.trim() || createFileMutation.isPending}
                data-testid="button-confirm-create"
              >
                Create
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
