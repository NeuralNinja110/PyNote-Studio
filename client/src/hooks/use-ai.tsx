import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { type AiSession, type InsertAiSession } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export function useAi() {
  const [session, setSession] = useState<AiSession | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const { toast } = useToast();

  const initializeMutation = useMutation({
    mutationFn: async (sessionData: InsertAiSession) => {
      const response = await apiRequest('POST', '/api/ai/sessions', sessionData);
      return response.json();
    },
    onSuccess: (newSession: AiSession) => {
      setSession(newSession);
      setIsInitialized(true);
      toast({
        title: "Success",
        description: "AI session initialized successfully",
      });
    },
    onError: (error) => {
      console.error('Failed to initialize AI session:', error);
      toast({
        title: "Error",
        description: "Failed to initialize AI session. Please check your API key.",
        variant: "destructive",
      });
    },
  });

  const initializeSession = async (sessionData: InsertAiSession) => {
    return initializeMutation.mutateAsync(sessionData);
  };

  const resetSession = () => {
    setSession(null);
    setIsInitialized(false);
  };

  return {
    session,
    isInitialized,
    initializeSession,
    resetSession,
    isInitializing: initializeMutation.isPending,
    error: initializeMutation.error,
  };
}
