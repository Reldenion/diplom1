/**
 * VRFPage — manage Virtual Routing and Forwarding instances.
 */
import React, { useState } from 'react';
import {
  Box, Typography, Button, Card, CardContent, Grid,
  Chip, IconButton, Tooltip, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, CircularProgress,
  Alert, Skeleton,
} from '@mui/material';
import { Add, Delete, Edit, Wifi, CheckCircle } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { useForm, Controller } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useVRFs } from '../../api/hooks/useIpam';
import apiClient from '../../api/client';
import { tokens } from '../../theme';

// ── VRF Form modal ────────────────────────────────────────────────────────────
function VRFFormModal({ open, onClose, vrf = null }) {
  const isEdit = !!vrf;
  const qc = useQueryClient();

  const { control, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      name: vrf?.name || '',
      rd: vrf?.rd || '',
      description: vrf?.description || '',
      enforce_unique: vrf?.enforce_unique ?? true,
    },
  });

  React.useEffect(() => {
    reset({
      name: vrf?.name || '',
      rd: vrf?.rd || '',
      description: vrf?.description || '',
      enforce_unique: vrf?.enforce_unique ?? true,
    });
  }, [vrf, open, reset]);

  const onSubmit = async (data) => {
    try {
      if (isEdit) {
        await apiClient.patch(`/ipam/vrfs/${vrf.id}/`, data);
      } else {
        await apiClient.post('/ipam/vrfs/', data);
      }
      qc.invalidateQueries({ queryKey: ['vrfs'] });
      onClose();
    } catch (err) {
      const details = err.response?.data?.error?.details;
      if (details) {
        Object.entries(details).forEach(([field, msgs]) =>
          setError(field, { type: 'server', message: Array.isArray(msgs) ? msgs.join(' ') : msgs })
        );
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth
      PaperProps={{ sx: { background: alpha(tokens.navyCard, 0.97), border: `1px solid ${alpha(tokens.cyan, 0.15)}` } }}>
      <DialogTitle>{isEdit ? 'Редактировать VRF' : 'Добавить VRF'}</DialogTitle>
      <DialogContent sx={{ pt: "20px !important", pb: 1 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <Controller name="name" control={control} rules={{ required: 'Обязательное поле' }}
              render={({ field }) => (
                <TextField {...field} id="vrf-name" label="Имя VRF *" fullWidth
                  error={!!errors.name} helperText={errors.name?.message} />
              )} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="rd" control={control}
              render={({ field }) => (
                <TextField {...field} id="vrf-rd" label="Route Distinguisher" fullWidth
                  placeholder="65000:1" />
              )} />
          </Grid>
          <Grid item xs={12}>
            <Controller name="description" control={control}
              render={({ field }) => (
                <TextField {...field} id="vrf-description" label="Описание" fullWidth multiline rows={2} />
              )} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onClose} sx={{ color: tokens.textSecondary }}>Отмена</Button>
        <Button id="vrf-submit" variant="contained" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}
          startIcon={isSubmitting && <CircularProgress size={14} sx={{ color: tokens.navy }} />}>
          {isEdit ? 'Сохранить' : 'Добавить'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function VRFPage() {
  const [formOpen, setFormOpen] = useState(false);
  const [editVrf, setEditVrf] = useState(null);
  const { data: vrfs = [], isLoading } = useVRFs();
  const qc = useQueryClient();

  const deleteVrf = useMutation({
    mutationFn: (id) => apiClient.delete(`/ipam/vrfs/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vrfs'] }),
  });

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>VRF</Typography>
          <Typography variant="body2" sx={{ color: tokens.textSecondary, mt: 0.5 }}>
            Логические маршрутные домены
          </Typography>
        </Box>
        <Button id="add-vrf-btn" variant="contained" startIcon={<Add />}
          onClick={() => { setEditVrf(null); setFormOpen(true); }}>
          Добавить VRF
        </Button>
      </Box>

      <Grid container spacing={2}>
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Grid item xs={12} sm={6} md={4} key={i}>
                <Skeleton height={160} variant="rectangular" sx={{ borderRadius: 2 }} />
              </Grid>
            ))
          : vrfs.map((vrf) => (
              <Grid item xs={12} sm={6} md={4} key={vrf.id}>
                <Card sx={{ height: '100%', position: 'relative' }}>
                  <CardContent sx={{ p: 2.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                      <Box sx={{
                        width: 40, height: 40, borderRadius: '10px',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: alpha(tokens.cyan, 0.12), flexShrink: 0,
                      }}>
                        <Wifi sx={{ color: tokens.cyan, fontSize: 22 }} />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="h6" fontWeight={700} noWrap>{vrf.name}</Typography>
                        {vrf.rd && (
                          <Typography variant="caption" sx={{ color: tokens.textSecondary, fontFamily: 'monospace' }}>
                            RD: {vrf.rd}
                          </Typography>
                        )}
                      </Box>
                    </Box>

                    {vrf.description && (
                      <Typography variant="body2" sx={{ color: tokens.textSecondary, mb: 1.5 }} noWrap>
                        {vrf.description}
                      </Typography>
                    )}

                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Chip label={`${vrf.subnet_count} подсетей`} size="small"
                          sx={{ background: alpha(tokens.green, 0.12), color: tokens.green, fontWeight: 600 }} />
                        {vrf.enforce_unique && (
                          <Tooltip title="Уникальность IP включена">
                            <CheckCircle sx={{ fontSize: 18, color: tokens.green, alignSelf: 'center' }} />
                          </Tooltip>
                        )}
                      </Box>
                      <Box>
                        <Tooltip title="Редактировать">
                          <IconButton size="small" onClick={() => { setEditVrf(vrf); setFormOpen(true); }}
                            sx={{ color: tokens.textSecondary }}>
                            <Edit fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Удалить">
                          <IconButton size="small" id={`delete-vrf-${vrf.id}`}
                            sx={{ color: tokens.red }}
                            onClick={() => {
                              if (window.confirm(`Удалить VRF "${vrf.name}"?`))
                                deleteVrf.mutate(vrf.id);
                            }}>
                            <Delete fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))}
      </Grid>

      <VRFFormModal open={formOpen} onClose={() => setFormOpen(false)} vrf={editVrf} />
    </Box>
  );
}

