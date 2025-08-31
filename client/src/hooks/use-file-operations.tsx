import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export function useFileOperations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createFileMutation = useMutation({
    mutationFn: async (data: { name: string; type: string; parentId: string | null; content?: string }) => {
      return apiRequest('POST', '/api/files', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/files/tree'] });
      toast({
        title: "Success",
        description: "File created successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create file",
        variant: "destructive",
      });
    },
  });

  const updateFileMutation = useMutation({
    mutationFn: async ({ id, ...data }: { id: string; name?: string; content?: string }) => {
      return apiRequest('PUT', `/api/files/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/files/tree'] });
      toast({
        title: "Success",
        description: "File updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update file",
        variant: "destructive",
      });
    },
  });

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

  const uploadFilesMutation = useMutation({
    mutationFn: async ({ files, parentId }: { files: FileList; parentId?: string }) => {
      const formData = new FormData();
      Array.from(files).forEach(file => {
        formData.append('files', file);
      });
      if (parentId) {
        formData.append('parentId', parentId);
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

  return {
    createFile: createFileMutation.mutate,
    updateFile: updateFileMutation.mutate,
    deleteFile: deleteFileMutation.mutate,
    uploadFiles: uploadFilesMutation.mutate,
    isCreating: createFileMutation.isPending,
    isUpdating: updateFileMutation.isPending,
    isDeleting: deleteFileMutation.isPending,
    isUploading: uploadFilesMutation.isPending,
  };
}
