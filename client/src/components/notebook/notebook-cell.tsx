import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { 
  Play, 
  Square, 
  Plus, 
  ArrowUp, 
  ArrowDown, 
  Trash2, 
  Edit,
  Check,
  X 
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type NotebookCell as CellType } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface NotebookCellProps {
  cell: CellType;
  index: number;
  notebookId?: string;
}

export default function NotebookCell({ cell, index, notebookId }: NotebookCellProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [content, setContent] = useState(cell.content);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const updateCellMutation = useMutation({
    mutationFn: async (data: { content: string }) => {
      return apiRequest('PUT', `/api/cells/${cell.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notebooks', notebookId] });
      setIsEditing(false);
      toast({
        title: "Success",
        description: "Cell updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update cell",
        variant: "destructive",
      });
    },
  });

  const executeCellMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('POST', `/api/cells/${cell.id}/execute`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notebooks', notebookId] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Cell execution failed",
        variant: "destructive",
      });
    },
  });

  const deleteCellMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('DELETE', `/api/cells/${cell.id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notebooks', notebookId] });
      toast({
        title: "Success",
        description: "Cell deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete cell",
        variant: "destructive",
      });
    },
  });

  const moveCellMutation = useMutation({
    mutationFn: async (direction: 'up' | 'down') => {
      return apiRequest('POST', `/api/cells/${cell.id}/move-${direction}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notebooks', notebookId] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to move cell",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateCellMutation.mutate({ content });
  };

  const handleCancel = () => {
    setContent(cell.content);
    setIsEditing(false);
  };

  const getStatusBadge = () => {
    if (cell.isExecuting) {
      return <Badge variant="secondary" className="text-yellow-600 bg-yellow-100">Running</Badge>;
    }
    if (cell.error) {
      return <Badge variant="destructive">Error</Badge>;
    }
    if (cell.output) {
      return <Badge variant="default" className="text-green-600 bg-green-100">Success</Badge>;
    }
    return null;
  };

  return (
    <div className="notebook-cell bg-card border border-border rounded-lg shadow-sm">
      {/* Cell Header */}
      <div className="flex items-center justify-between p-3 border-b border-border bg-muted/30">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-mono text-muted-foreground" data-testid={`text-cell-number-${cell.id}`}>
            Cell {index}
          </span>
          <Badge variant="outline" data-testid={`badge-cell-type-${cell.id}`}>
            {cell.type}
          </Badge>
          {getStatusBadge()}
        </div>
        <div className="flex items-center space-x-1">
          {cell.type === 'code' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => executeCellMutation.mutate()}
              disabled={cell.isExecuting || executeCellMutation.isPending}
              title="Run Cell"
              data-testid={`button-run-cell-${cell.id}`}
            >
              {cell.isExecuting ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsEditing(!isEditing)}
            title="Edit Cell"
            data-testid={`button-edit-cell-${cell.id}`}
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            title="Add Cell Below"
            data-testid={`button-add-cell-below-${cell.id}`}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => moveCellMutation.mutate('up')}
            title="Move Up"
            data-testid={`button-move-cell-up-${cell.id}`}
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => moveCellMutation.mutate('down')}
            title="Move Down"
            data-testid={`button-move-cell-down-${cell.id}`}
          >
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => deleteCellMutation.mutate()}
            className="text-destructive hover:bg-destructive/20"
            title="Delete Cell"
            data-testid={`button-delete-cell-${cell.id}`}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Cell Content */}
      <div className="p-4">
        {isEditing ? (
          <div className="space-y-3">
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="font-mono text-sm min-h-[100px]"
              placeholder="Enter your code or markdown..."
              data-testid={`textarea-cell-content-${cell.id}`}
            />
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCancel}
                data-testid={`button-cancel-edit-${cell.id}`}
              >
                <X className="h-4 w-4 mr-1" />
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={updateCellMutation.isPending}
                data-testid={`button-save-cell-${cell.id}`}
              >
                <Check className="h-4 w-4 mr-1" />
                Save
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Code Display */}
            <div className="bg-muted rounded-md p-3 font-mono text-sm border mb-3">
              <pre className="whitespace-pre-wrap" data-testid={`text-cell-content-${cell.id}`}>
                {cell.content || '# Empty cell'}
              </pre>
            </div>

            {/* Output Display */}
            {(cell.output || cell.error) && (
              <div className="p-3 bg-secondary/50 rounded-md border">
                <div className="flex items-center space-x-2 mb-2">
                  <span className="text-xs font-medium">
                    {cell.error ? 'Error' : 'Output'}
                  </span>
                  {cell.executionCount && (
                    <span className="text-xs text-muted-foreground">
                      [{cell.executionCount}]
                    </span>
                  )}
                </div>
                <pre 
                  className={`text-sm font-mono whitespace-pre-wrap ${
                    cell.error ? 'text-destructive' : ''
                  }`}
                  data-testid={`text-cell-output-${cell.id}`}
                >
                  {cell.error || cell.output}
                </pre>
              </div>
            )}

            {/* Loading State */}
            {cell.isExecuting && (
              <div className="p-3 bg-secondary/50 rounded-md border">
                <div className="flex items-center space-x-2">
                  <div className="loading-dots text-primary">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                  <span className="text-xs">Executing...</span>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
