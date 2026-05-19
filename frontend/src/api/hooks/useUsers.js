/**
 * React Query hooks for Users API.
 * Base path: /api/v1/auth/users/ (registered under accounts app, prefixed as auth/)
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '../client';

const BASE = '/auth/users';

export const USERS_KEY = {
  list: (params) => ['users', params],
  me: ['users', 'me'],
};

export const useUsers = (params = {}) =>
  useQuery({
    queryKey: USERS_KEY.list(params),
    queryFn: async () => {
      const { data } = await apiClient.get(`${BASE}/`, { params });
      return data;
    },
  });

export const useMe = () =>
  useQuery({
    queryKey: USERS_KEY.me,
    queryFn: async () => {
      const { data } = await apiClient.get(`${BASE}/me/`);
      return data;
    },
  });

export const useCreateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => apiClient.post(`${BASE}/`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
};

export const useUpdateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }) => apiClient.patch(`${BASE}/${id}/`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
};

export const useDeleteUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => apiClient.delete(`${BASE}/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
};

export const useChangePassword = () =>
  useMutation({
    mutationFn: (payload) => apiClient.post(`${BASE}/change-password/`, payload),
  });
