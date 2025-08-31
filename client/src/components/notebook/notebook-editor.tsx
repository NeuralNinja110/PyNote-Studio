import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  Save, 
  Play, 
  Square, 
  FileCode, 
  Plus,
  Code,
  FileText
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type NotebookData } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import NotebookCell from "./notebook-cell";

interface NotebookEditorProps {
  notebook?: NotebookData;
  isLoading: boolean;
  notebookId?: string;
}

export default function NotebookEditor({ notebook, isLoading, notebookId }: NotebookEditorProps) {
  const [showAddCellDialog, setShowAddCellDialog] = useState(false);
  const [newCellType, setNewCellType] = useState<'code' | 'markdown'>('code');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createCellMutation = useMutation({
    mutationFn: async (data: { type: 'code' | 'markdown'; content?: string }) => {
      return apiRequest('POST', `/api/notebooks/${notebookId}/cells`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notebooks', notebookId] });
      toast({
        title: "Success",
        description: "Cell created successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create cell",
        variant: "destructive",
      });
    },
  });

  const runAllMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('POST', `/api/notebooks/${notebookId}/run-all`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notebooks', notebookId] });
      toast({
        title: "Success",
        description: "All cells executed successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to run all cells",
        variant: "destructive",
      });
    },
  });

  const handleAddCell = (type: 'code' | 'markdown' = 'code') => {
    createCellMutation.mutate({ 
      type, 
      content: type === 'code' ? '# Add your Python code here' : '# Markdown cell\nAdd your markdown content here'
    });
    setShowAddCellDialog(false);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <div className="p-4 border-b border-border bg-card">
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  if (!notebook && !notebookId) {
    return (
      <div className="flex flex-col h-full">
        <div className="p-4 border-b border-border bg-card">
          <div className="flex items-center justify-center h-16">
            <p className="text-muted-foreground" data-testid="text-no-notebook">
              Select a notebook from the file tree to start editing
            </p>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <FileCode className="h-16 w-16 text-muted-foreground mx-auto" />
            <div className="space-y-2">
              <h3 className="text-lg font-medium">No Notebook Selected</h3>
              <p className="text-sm text-muted-foreground max-w-md">
                Choose a Python notebook from the project explorer or create a new one to get started with your data analysis.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Notebook Header */}
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <FileCode className="h-5 w-5 text-primary" />
            <div>
              <h3 className="font-semibold" data-testid="text-notebook-name">
                {notebook?.name || 'Untitled Notebook'}
              </h3>
              <p className="text-sm text-muted-foreground">
                {notebook?.cells?.length || 0} cells
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button 
              variant="secondary" 
              size="sm"
              data-testid="button-save-notebook"
            >
              <Save className="h-4 w-4 mr-1.5" />
              Save
            </Button>
            <Button 
              size="sm"
              onClick={() => runAllMutation.mutate()}
              disabled={runAllMutation.isPending}
              data-testid="button-run-all"
            >
              <Play className="h-4 w-4 mr-1.5" />
              Run All
            </Button>
            <Button 
              variant="destructive" 
              size="sm"
              data-testid="button-stop-execution"
            >
              <Square className="h-4 w-4 mr-1.5" />
              Stop
            </Button>
          </div>
        </div>
      </div>

      {/* Notebook Content */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="space-y-4 max-w-none">
          {notebook?.cells?.map((cell, index) => (
            <NotebookCell 
              key={cell.id} 
              cell={cell} 
              index={index + 1}
              notebookId={notebookId}
            />
          ))}

          {/* Add Cell Button */}
          <div className="flex justify-center">
            <Button 
              onClick={() => setShowAddCellDialog(true)}
              disabled={createCellMutation.isPending}
              data-testid="button-add-cell"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Cell
            </Button>
          </div>
        </div>
      </div>

      {/* Add Cell Dialog */}
      <Dialog open={showAddCellDialog} onOpenChange={setShowAddCellDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Cell</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Button
                variant={newCellType === 'code' ? 'default' : 'outline'}
                className="h-16 flex-col space-y-2"
                onClick={() => setNewCellType('code')}
                data-testid="button-cell-type-code"
              >
                <Code className="h-6 w-6" />
                <span>Code Cell</span>
              </Button>
              <Button
                variant={newCellType === 'markdown' ? 'default' : 'outline'}
                className="h-16 flex-col space-y-2"
                onClick={() => setNewCellType('markdown')}
                data-testid="button-cell-type-markdown"
              >
                <FileText className="h-6 w-6" />
                <span>Markdown Cell</span>
              </Button>
            </div>
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => setShowAddCellDialog(false)}
                data-testid="button-cancel-add-cell"
              >
                Cancel
              </Button>
              <Button
                onClick={() => handleAddCell(newCellType)}
                disabled={createCellMutation.isPending}
                data-testid="button-confirm-add-cell"
              >
                Add {newCellType === 'code' ? 'Code' : 'Markdown'} Cell
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
