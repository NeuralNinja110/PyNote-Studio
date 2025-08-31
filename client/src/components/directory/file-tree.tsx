import { useState } from "react";
import { Button } from "@/components/ui/button";
import { 
  ChevronDown, 
  ChevronRight, 
  Folder, 
  FolderOpen, 
  FileText, 
  Edit,
  Trash2 
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { type FileTreeNode } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface FileTreeProps {
  nodes: FileTreeNode[];
  onSelectParent: (id: string | null) => void;
  level?: number;
}

export default function FileTree({ nodes, onSelectParent, level = 0 }: FileTreeProps) {
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['root']));
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const deleteFileMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest('DELETE', `/api/files/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/files/tree'] });
      toast({
        title: "Success",
        description: "File deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete file",
        variant: "destructive",
      });
    },
  });

  const toggleFolder = (folderId: string) => {
    const newExpanded = new Set(expandedFolders);
    if (newExpanded.has(folderId)) {
      newExpanded.delete(folderId);
    } else {
      newExpanded.add(folderId);
    }
    setExpandedFolders(newExpanded);
  };

  const handleFileClick = (node: FileTreeNode) => {
    if (node.type === 'folder') {
      toggleFolder(node.id);
      onSelectParent(node.id);
    } else {
      // Open any file type in the notebook editor
      setLocation(`/notebook/${node.id}`);
    }
  };

  const handleDelete = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this item?')) {
      deleteFileMutation.mutate(nodeId);
    }
  };

  return (
    <div className="space-y-1">
      {nodes.map((node) => (
        <div key={node.id}>
          <div
            className="flex items-center p-2 hover:bg-secondary rounded-md cursor-pointer group"
            style={{ paddingLeft: `${level * 16 + 8}px` }}
            onClick={() => handleFileClick(node)}
            data-testid={`file-tree-item-${node.id}`}
          >
            {node.type === 'folder' && (
              <>
                {expandedFolders.has(node.id) ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground mr-1" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground mr-1" />
                )}
                {expandedFolders.has(node.id) ? (
                  <FolderOpen className="h-4 w-4 text-primary mr-2" />
                ) : (
                  <Folder className="h-4 w-4 text-accent mr-2" />
                )}
              </>
            )}
            
            {node.type === 'notebook' && (
              <FileText className="h-4 w-4 text-primary mr-2 ml-5" />
            )}
            
            {node.type === 'file' && (
              <FileText className="h-4 w-4 text-muted-foreground mr-2 ml-5" />
            )}
            
            <span className="text-sm flex-1" data-testid={`text-filename-${node.id}`}>
              {node.name}
            </span>
            
            <div className="ml-auto opacity-0 group-hover:opacity-100 flex space-x-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={(e) => e.stopPropagation()}
                data-testid={`button-edit-${node.id}`}
              >
                <Edit className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 text-destructive hover:bg-destructive/20"
                onClick={(e) => handleDelete(e, node.id)}
                data-testid={`button-delete-${node.id}`}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>
          
          {node.type === 'folder' && 
           expandedFolders.has(node.id) && 
           node.children && 
           node.children.length > 0 && (
            <FileTree 
              nodes={node.children} 
              onSelectParent={onSelectParent}
              level={level + 1}
            />
          )}
        </div>
      ))}
    </div>
  );
}
