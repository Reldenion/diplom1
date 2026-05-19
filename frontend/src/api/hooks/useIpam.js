/**
 * React Query hooks for IPAM API endpoints.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '../client';

// ─── Keys ────────────────────────────────────────────────────────────────────
export const KEYS = {
  vrfs: ['vrfs'],
  vlans: ['vlans'],
  subnets: (params) => ['subnets', params],
  subnetDetail: (id) => ['subnets', id],
  subnetTree: (vrf) => ['subnets', 'tree', vrf],
  subnetStats: ['subnets', 'stats'],
  availableIps: (id) => ['subnets', id, 'available-ips'],
  ipAddresses: (params) => ['ip-addresses', params],
  auditLogs: (params) => ['audit-logs', params],
};

// ─── VRF ─────────────────────────────────────────────────────────────────────
export const useVRFs = () =>
  useQuery({
    queryKey: KEYS.vrfs,
    queryFn: async () => {
      const { data } = await apiClient.get('/ipam/vrfs/');
      return data.results ?? data;
    },
  });

// ─── VLAN ────────────────────────────────────────────────────────────────────
export const useVLANs = () =>
  useQuery({
    queryKey: KEYS.vlans,
    queryFn: async () => {
      const { data } = await apiClient.get('/ipam/vlans/');
      return data.results ?? data;
    },
  });

// ─── Subnets ─────────────────────────────────────────────────────────────────
export const useSubnets = (params = {}) =>
  useQuery({
    queryKey: KEYS.subnets(params),
    queryFn: async () => {
      const { data } = await apiClient.get('/ipam/subnets/', { params });
      return data;
    },
  });

export const useSubnetDetail = (id) =>
  useQuery({
    queryKey: KEYS.subnetDetail(id),
    queryFn: async () => {
      const { data } = await apiClient.get(`/ipam/subnets/${id}/`);
      return data;
    },
    enabled: !!id,
  });

export const useSubnetTree = (vrfId = null) =>
  useQuery({
    queryKey: KEYS.subnetTree(vrfId),
    queryFn: async () => {
      const params = vrfId ? { vrf: vrfId } : {};
      const { data } = await apiClient.get('/ipam/subnets/tree/', { params });
      return data;
    },
  });

export const useSubnetStats = () =>
  useQuery({
    queryKey: KEYS.subnetStats,
    queryFn: async () => {
      const { data } = await apiClient.get('/ipam/subnets/stats/');
      return data;
    },
  });

export const useAvailableIPs = (subnetId) =>
  useQuery({
    queryKey: KEYS.availableIps(subnetId),
    queryFn: async () => {
      const { data } = await apiClient.get(`/ipam/subnets/${subnetId}/available-ips/`);
      return data;
    },
    enabled: !!subnetId,
  });

export const useCreateSubnet = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => apiClient.post('/ipam/subnets/', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subnets'] });
    },
  });
};

export const useUpdateSubnet = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }) => apiClient.patch(`/ipam/subnets/${id}/`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subnets'] }),
  });
};

export const useDeleteSubnet = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => apiClient.delete(`/ipam/subnets/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subnets'] }),
  });
};

// ─── IP Addresses ────────────────────────────────────────────────────────────
export const useIPAddresses = (params = {}) =>
  useQuery({
    queryKey: KEYS.ipAddresses(params),
    queryFn: async () => {
      const { data } = await apiClient.get('/ipam/ip-addresses/', { params });
      return data;
    },
  });

export const useCreateIP = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => apiClient.post('/ipam/ip-addresses/', payload),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['ip-addresses'] });
      qc.invalidateQueries({ queryKey: KEYS.subnetDetail(variables.subnet) });
    },
  });
};

export const useUpdateIP = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }) => apiClient.patch(`/ipam/ip-addresses/${id}/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ip-addresses'] });
      qc.invalidateQueries({ queryKey: ['subnets'] });
    },
  });
};

export const useDeleteIP = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => apiClient.delete(`/ipam/ip-addresses/${id}/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ip-addresses'] });
      qc.invalidateQueries({ queryKey: ['subnets'] });
    },
  });
};

// ─── Audit Log ───────────────────────────────────────────────────────────────
export const useAuditLogs = (params = {}) =>
  useQuery({
    queryKey: KEYS.auditLogs(params),
    queryFn: async () => {
      const { data } = await apiClient.get('/audit/logs/', { params });
      return data;
    },
  });
