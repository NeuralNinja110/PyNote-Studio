import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import ThreePanelLayout from "@/components/layout/three-panel-layout";
import DirectoryPanel from "@/components/directory/directory-panel";
import NotebookEditor from "@/components/notebook/notebook-editor";
import AiCopilot from "@/components/ai/ai-copilot";
import { Skeleton } from "@/components/ui/skeleton";
import { type FileTreeNode, type NotebookData } from "@shared/schema";

export default function NotebookPage() {
  const { id } = useParams();

  const { data: fileTree, isLoading: isLoadingTree } = useQuery({
    queryKey: ['/api/files/tree'],
  });

  const { data: notebook, isLoading: isLoadingNotebook } = useQuery({
    queryKey: ['/api/notebooks', id],
    enabled: !!id,
  });

  if (isLoadingTree) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
    );
  }

  return (
    <ThreePanelLayout
      leftPanel={<DirectoryPanel fileTree={(fileTree as FileTreeNode[]) || []} />}
      centerPanel={
        <NotebookEditor 
          notebook={notebook as NotebookData | undefined} 
          isLoading={isLoadingNotebook}
          notebookId={id}
        />
      }
      rightPanel={<AiCopilot notebookId={id} />}
    />
  );
}
