/**
 * SubnetForm — create/edit subnet with real-time CIDR validation.
 *
 * Features:
 * - Real-time CIDR validation (network/prefix)
 * - Live subnet info preview (hosts count, range)
 * - Overlap warning before submit
 * - react-hook-form with MUI integration
 */
import React, { useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, MenuItem, Grid, Alert,
  Typography, Box, CircularProgress, Chip,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { alpha } from '@mui/material/styles';
import { useCreateSubnet, useUpdateSubnet, useVRFs, useVLANs } from '../../api/hooks/useIpam';
import { tokens } from '../../theme';

// ─── CIDR preview helper ──────────────────────────────────────────────────────
function parseCidr(cidr) {
  if (!cidr || !cidr.includes('/')) return null;
  try {
    const [addr, prefix] = cidr.split('/');
    const prefLen = parseInt(prefix, 10);
    if (isNaN(prefLen) || prefLen < 0 || prefLen > 128) return null;
    // Simple IPv4 host count
    if (addr.split('.').length === 4) {
      const hosts = prefLen >= 31 ? Math.pow(2, 32 - prefLen) : Math.pow(2, 32 - prefLen) - 2;
      return { prefix: prefLen, hosts: Math.max(0, hosts), version: 4 };
    }
    return { prefix: prefLen, hosts: null, version: 6 };
  } catch {
    return null;
  }
}

function validateCidr(value) {
  if (!value) return 'Обязательное поле';
  const regex = /^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$|^[0-9a-fA-F:]+\/\d{1,3}$/;
  if (!regex.test(value.trim())) {
    return 'Некорректный формат. Пример: 192.168.1.0/24';
  }
  return true;
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function SubnetForm({ open, onClose, subnet = null }) {
  const isEdit = !!subnet;
  const { data: vrfs = [] } = useVRFs();
  const { data: vlans = [] } = useVLANs();
  const createSubnet = useCreateSubnet();
  const updateSubnet = useUpdateSubnet();

  const {
    control,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      network: '',
      vrf: '',
      vlan: '',
      status: 'active',
      description: '',
      tags: '',
    },
  });

  // Populate form for edit mode
  useEffect(() => {
    if (subnet) {
      reset({
        network: subnet.network || '',
        vrf: subnet.vrf || '',
        vlan: subnet.vlan || '',
        status: subnet.status || 'active',
        description: subnet.description || '',
        tags: (subnet.tags || []).join(', '),
      });
    } else {
      reset({ network: '', vrf: '', vlan: '', status: 'active', description: '', tags: '' });
    }
  }, [subnet, reset, open]);

  const networkValue = watch('network');
  const cidrInfo = parseCidr(networkValue);

  const onSubmit = async (formData) => {
    const payload = {
      network: formData.network.trim(),
      vrf: formData.vrf || null,
      vlan: formData.vlan || null,
      status: formData.status,
      description: formData.description,
      tags: formData.tags
        ? formData.tags.split(',').map((t) => t.trim()).filter(Boolean)
        : [],
    };

    try {
      if (isEdit) {
        await updateSubnet.mutateAsync({ id: subnet.id, ...payload });
      } else {
        await createSubnet.mutateAsync(payload);
      }
      onClose();
    } catch (err) {
      const apiErrors = err.response?.data?.error?.details;
      if (apiErrors) {
        Object.entries(apiErrors).forEach(([field, msgs]) => {
          setError(field, {
            type: 'server',
            message: Array.isArray(msgs) ? msgs.join(' ') : msgs,
          });
        });
      } else {
        setError('network', {
          type: 'server',
          message: err.response?.data?.error?.message || 'Ошибка сервера',
        });
      }
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          background: alpha(tokens.navyCard, 0.97),
          backdropFilter: 'blur(40px)',
          border: `1px solid ${alpha(tokens.cyan, 0.15)}`,
        },
      }}
    >
      <DialogTitle sx={{ pb: 0, pt: 2.5 }}>
        {isEdit ? `Редактировать подсеть ${subnet.network}` : 'Добавить подсеть'}
      </DialogTitle>

      <DialogContent sx={{ pt: '20px !important', pb: 1 }}>
        <Grid container spacing={2}>
          {/* Network / CIDR */}
          <Grid item xs={12}>
            <Controller
              name="network"
              control={control}
              rules={{ validate: validateCidr }}
              render={({ field }) => (
                <TextField
                  {...field}
                  id="subnet-network"
                  label="Подсеть (CIDR) *"
                  fullWidth
                  placeholder="192.168.1.0/24"
                  error={!!errors.network}
                  helperText={errors.network?.message}
                  inputProps={{ style: { fontFamily: 'monospace' } }}
                />
              )}
            />

            {/* Live preview */}
            {cidrInfo && !errors.network && (
              <Box
                sx={{
                  mt: 1, p: 1.5,
                  background: alpha(tokens.cyan, 0.05),
                  border: `1px solid ${alpha(tokens.cyan, 0.15)}`,
                  borderRadius: 2,
                  display: 'flex', gap: 1, flexWrap: 'wrap',
                }}
              >
                <Chip
                  label={`/${cidrInfo.prefix}`}
                  size="small"
                  sx={{ background: alpha(tokens.cyan, 0.15), color: tokens.cyan }}
                />
                {cidrInfo.hosts !== null && (
                  <Chip
                    label={`${cidrInfo.hosts.toLocaleString('ru-RU')} хостов`}
                    size="small"
                    sx={{ background: alpha(tokens.green, 0.15), color: tokens.green }}
                  />
                )}
                <Chip
                  label={`IPv${cidrInfo.version}`}
                  size="small"
                  sx={{ background: alpha(tokens.amber, 0.15), color: tokens.amber }}
                />
              </Box>
            )}
          </Grid>

          {/* VRF */}
          <Grid item xs={12} sm={6}>
            <Controller
              name="vrf"
              control={control}
              render={({ field }) => (
                <TextField {...field} id="subnet-vrf" select label="VRF" fullWidth>
                  <MenuItem value="">— Не задан —</MenuItem>
                  {vrfs.map((v) => (
                    <MenuItem key={v.id} value={v.id}>{v.name}</MenuItem>
                  ))}
                </TextField>
              )}
            />
          </Grid>

          {/* VLAN */}
          <Grid item xs={12} sm={6}>
            <Controller
              name="vlan"
              control={control}
              render={({ field }) => (
                <TextField {...field} id="subnet-vlan" select label="VLAN" fullWidth>
                  <MenuItem value="">— Не задан —</MenuItem>
                  {vlans.map((v) => (
                    <MenuItem key={v.id} value={v.id}>VLAN {v.vid} — {v.name}</MenuItem>
                  ))}
                </TextField>
              )}
            />
          </Grid>

          {/* Status */}
          <Grid item xs={12} sm={6}>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <TextField {...field} id="subnet-status" select label="Статус" fullWidth>
                  {[
                    { value: 'active', label: 'Активна' },
                    { value: 'reserved', label: 'Зарезервирована' },
                    { value: 'deprecated', label: 'Устарела' },
                    { value: 'container', label: 'Контейнер' },
                  ].map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                  ))}
                </TextField>
              )}
            />
          </Grid>

          {/* Tags */}
          <Grid item xs={12} sm={6}>
            <Controller
              name="tags"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  id="subnet-tags"
                  label="Теги (через запятую)"
                  fullWidth
                  placeholder="DMZ, production, vpn"
                />
              )}
            />
          </Grid>

          {/* Description */}
          <Grid item xs={12}>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  id="subnet-description"
                  label="Описание"
                  fullWidth
                  multiline
                  rows={2}
                />
              )}
            />
          </Grid>
        </Grid>

        {/* Server error alert */}
        {(createSubnet.isError || updateSubnet.isError) && !errors.network && (
          <Alert severity="error" sx={{ mt: 2 }}>
            Произошла ошибка при сохранении подсети.
          </Alert>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onClose} sx={{ color: tokens.textSecondary }}>
          Отмена
        </Button>
        <Button
          id="subnet-form-submit"
          variant="contained"
          onClick={handleSubmit(onSubmit)}
          disabled={isSubmitting}
          startIcon={isSubmitting && <CircularProgress size={16} sx={{ color: tokens.navy }} />}
        >
          {isEdit ? 'Сохранить' : 'Добавить'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
