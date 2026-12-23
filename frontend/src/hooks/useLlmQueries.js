import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { llmService } from '@/services/llmService';

export const LLM_QUERY_KEYS = {
  providers: ['llm', 'providers'],
  models: ['llm', 'models'],
  publicConfig: ['workspace-settings', 'public'],
  adminConfig: ['workspace-settings', 'admin'],
};

export function useLlmProvidersQuery(options = {}) {
  return useQuery({
    queryKey: LLM_QUERY_KEYS.providers,
    queryFn: () => llmService.listProviders(),
    ...options,
  });
}

export function useLlmModelsQuery(options = {}) {
  return useQuery({
    queryKey: LLM_QUERY_KEYS.models,
    queryFn: () => llmService.listModelCatalog(),
    ...options,
  });
}

export function useCreateLlmProviderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => llmService.createProvider(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.providers });
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.models });
    },
  });
}

export function useUpdateLlmProviderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ providerId, payload }) => llmService.updateProvider(providerId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.providers });
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.models });
    },
  });
}

export function useDeleteLlmProviderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (providerId) => llmService.deleteProvider(providerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.providers });
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.models });
    },
  });
}

export function useTestLlmProviderMutation() {
  return useMutation({
    mutationFn: (payload) => llmService.testProvider(payload),
  });
}

export function usePublicWorkspaceConfigQuery(options = {}) {
  return useQuery({
    queryKey: LLM_QUERY_KEYS.publicConfig,
    queryFn: () => llmService.getPublicWorkspaceConfig(),
    staleTime: 30000,
    ...options,
  });
}

export function useAdminWorkspaceSettingsQuery(options = {}) {
  return useQuery({
    queryKey: LLM_QUERY_KEYS.adminConfig,
    queryFn: () => llmService.getAdminWorkspaceSettings(),
    ...options,
  });
}

export function useUpdateAdminWorkspaceSettingsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => llmService.updateAdminWorkspaceSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.adminConfig });
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.publicConfig });
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.models });
    },
  });
}

export function useTestWebSearchMutation() {
  return useMutation({
    mutationFn: (payload) => llmService.testWebSearchProvider(payload),
  });
}

export function useAdminBrandingQuery(options = {}) {
  return useQuery({
    queryKey: ['admin', 'branding'],
    queryFn: () => llmService.getAdminBranding(),
    ...options,
  });
}

export function useUpdateAdminBrandingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => llmService.updateAdminBranding(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'branding'] });
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.publicConfig });
    },
  });
}

export function useImageGenConfigQuery(options = {}) {
  return useQuery({
    queryKey: ['admin', 'image-generation'],
    queryFn: () => llmService.getImageGenConfig(),
    ...options,
  });
}

export function useUpdateImageGenConfigMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => llmService.updateImageGenConfig(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'image-generation'] });
      queryClient.invalidateQueries({ queryKey: LLM_QUERY_KEYS.publicConfig });
    },
  });
}

export function useTestImageGenConfigMutation() {
  return useMutation({
    mutationFn: (payload) => llmService.testImageGenConfig(payload),
  });
}
