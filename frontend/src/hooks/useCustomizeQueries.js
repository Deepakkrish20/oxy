import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CHAT_QUERY_KEYS } from '@/hooks/useChatQueries';
import { customizeService } from '@/services/customizeService';

export const CUSTOMIZE_QUERY_KEYS = {
  skills: (includeBuiltin = true) => ['customize', 'skills', includeBuiltin],
  integrations: ['customize', 'integrations'],
};

export function useSkillsQuery({ includeBuiltin = true, enabledOnly = false } = {}, options = {}) {
  return useQuery({
    queryKey: CUSTOMIZE_QUERY_KEYS.skills(includeBuiltin),
    queryFn: () => customizeService.listSkills({ includeBuiltin, enabledOnly }),
    ...options,
  });
}

export function useCreateSkillMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => customizeService.createSkill(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customize', 'skills'] });
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.skills });
    },
  });
}

export function useImportSkillMarkdownMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => customizeService.importSkillMarkdown(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customize', 'skills'] });
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.skills });
    },
  });
}

export function useUpdateSkillMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }) => customizeService.updateSkill(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customize', 'skills'] });
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.skills });
    },
  });
}

export function useDeleteSkillMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => customizeService.deleteSkill(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customize', 'skills'] });
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.skills });
    },
  });
}

export function useIntegrationsQuery(options = {}) {
  return useQuery({
    queryKey: CUSTOMIZE_QUERY_KEYS.integrations,
    queryFn: () => customizeService.listIntegrations(),
    ...options,
  });
}

export function useCreateIntegrationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => customizeService.createIntegration(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CUSTOMIZE_QUERY_KEYS.integrations });
    },
  });
}

export function useUpdateIntegrationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }) => customizeService.updateIntegration(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CUSTOMIZE_QUERY_KEYS.integrations });
    },
  });
}

export function useProbeIntegrationPreviewMutation() {
  return useMutation({
    mutationFn: (payload) => customizeService.probeIntegrationPreview(payload),
  });
}

export function useProbeSavedIntegrationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (integrationId) => customizeService.probeSavedIntegration(integrationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CUSTOMIZE_QUERY_KEYS.integrations });
    },
  });
}

export function useDeleteIntegrationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => customizeService.deleteIntegration(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CUSTOMIZE_QUERY_KEYS.integrations });
    },
  });
}
