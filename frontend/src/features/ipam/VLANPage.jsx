/**
 * VLANPage — manage VLANs with DataGrid and inline edit.
 */
import React, { useState } from 'react';
import {
  Box, Typography, Button, Chip, IconButton, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Grid, CircularProgress,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { Add, Delete, Edit } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { useForm, Controller } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useVLANs } from '../../api/hooks/useIpam';
import apiClient from '../../api/client';
import { tokens } from '../../theme';

const STATUS_META = {
  active:     { label: 'Активен',        color: tokens.green },
  reserved:   { label: 'Зарезервирован', color: tokens.amber },
  deprecated: { label: 'Устарел',        color: tokens.red },
};

// ── VLAN Form Modal ───────────────────────────────────────────────────────────
function VLANFormModal({ open, onClose, vlan = null }) {
  const isEdit = !!vlan;
  const qc = useQueryClient();

  const { control, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      vid: vlan?.vid || '',
      name: vlan?.name || '',
      status: vlan?.status || 'active',
      description: vlan?.description || '',
    },
  });

  React.useEffect(() => {
    reset({
      vid: vlan?.vid || '',
      name: vlan?.name || '',
      status: vlan?.status || 'active',
      description: vlan?.description || '',
    });
  }, [vlan, open, reset]);

  const onSubmit = async (data) => {
    const payload = { ...data, vid: Number(data.vid) };
    try {
      if (isEdit) {
        await apiClient.patch(`/ipam/vlans/${vlan.id}/`, payload);
      } else {
        await apiClient.post('/ipam/vlans/', payload);
      }
      qc.invalidateQueries({ queryKey: ['vlans'] });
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
      <DialogTitle>{isEdit ? `Редактировать VLAN ${vlan.vid}` : 'Добавить VLAN'}</DialogTitle>
      <DialogContent sx={{ pt: "20px !important", pb: 1 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}>
            <Controller name="vid" control={control}
              rules={{
                required: 'Обязательное поле',
                min: { value: 1, message: 'Минимум 1' },
                max: { value: 4094, message: 'Максимум 4094' },
              }}
              render={({ field }) => (
                <TextField {...field} id="vlan-vid" label="VLAN ID *" type="number" fullWidth
                  error={!!errors.vid} helperText={errors.vid?.message}
                  inputProps={{ min: 1, max: 4094 }} />
              )} />
          </Grid>
          <Grid item xs={12} sm={8}>
            <Controller name="name" control={control} rules={{ required: 'Обязательное поле' }}
              render={({ field }) => (
                <TextField {...field} id="vlan-name" label="Имя VLAN *" fullWidth
                  error={!!errors.name} helperText={errors.name?.message} />
              )} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="status" control={control}
              render={({ field }) => (
                <TextField {...field} id="vlan-status" select label="Статус" fullWidth>
                  {Object.entries(STATUS_META).map(([val, meta]) => (
                    <MenuItem key={val} value={val}>{meta.label}</MenuItem>
                  ))}
                </TextField>
              )} />
          </Grid>
          <Grid item xs={12}>
            <Controller name="description" control={control}
              render={({ field }) => (
                <TextField {...field} id="vlan-description" label="Описание" fullWidth multiline rows={2} />
              )} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onClose} sx={{ color: tokens.textSecondary }}>Отмена</Button>
        <Button id="vlan-submit" variant="contained" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}
          startIcon={isSubmitting && <CircularProgress size={14} sx={{ color: tokens.navy }} />}>
          {isEdit ? 'Сохранить' : 'Добавить'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function VLANPage() {
  const [formOpen, setFormOpen] = useState(false);
  const [editVlan, setEditVlan] = useState(null);
  const { data: vlans = [], isLoading } = useVLANs();
  const qc = useQueryClient();

  const deleteVlan = useMutation({
    mutationFn: (id) => apiClient.delete(`/ipam/vlans/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vlans'] }),
  });

  const columns = [
    {
      field: 'vid', headerName: 'VLAN ID', width: 100,
      renderCell: ({ value }) => (
        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: tokens.cyan }}>
          {value}
        </Typography>
      ),
    },
    { field: 'name', headerName: 'Имя', flex: 1 },
    {
      field: 'status', headerName: 'Статус', width: 160,
      renderCell: ({ value }) => {
        const meta = STATUS_META[value] || { label: value, color: tokens.textSecondary };
        return (
          <Chip label={meta.label} size="small" sx={{
            height: 20, fontSize: '0.7rem', fontWeight: 700,
            background: alpha(meta.color, 0.15), color: meta.color,
            border: `1px solid ${alpha(meta.color, 0.3)}`,
          }} />
        );
      },
    },
    { field: 'description', headerName: 'Описание', flex: 2 },
    {
      field: 'created_at', headerName: 'Создан', width: 160,
      renderCell: ({ value }) => (
        <Typography variant="caption" sx={{ color: tokens.textSecondary }}>
          {value ? new Date(value).toLocaleDateString('ru-RU') : '—'}
        </Typography>
      ),
    },
    {
      field: 'actions', headerName: '', width: 90, sortable: false,
      renderCell: ({ row }) => (
        <Box>
          <Tooltip title="Редактировать">
            <IconButton size="small" onClick={() => { setEditVlan(row); setFormOpen(true); }}
              sx={{ color: tokens.textSecondary }}>
              <Edit fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Удалить">
            <IconButton size="small" id={`delete-vlan-${row.id}`} sx={{ color: tokens.red }}
              onClick={() => {
                if (window.confirm(`Удалить VLAN ${row.vid} "${row.name}"?`))
                  deleteVlan.mutate(row.id);
              }}>
              <Delete fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>VLAN</Typography>
          <Typography variant="body2" sx={{ color: tokens.textSecondary, mt: 0.5 }}>
            Управление виртуальными сетями (IEEE 802.1Q)
          </Typography>
        </Box>
        <Button id="add-vlan-btn" variant="contained" startIcon={<Add />}
          onClick={() => { setEditVlan(null); setFormOpen(true); }}>
          Добавить VLAN
        </Button>
      </Box>

      <Box sx={{ height: 600 }}>
        <DataGrid
          rows={vlans}
          columns={columns}
          loading={isLoading}
          disableRowSelectionOnClick
          sx={{
            border: `1px solid ${alpha(tokens.cyan, 0.1)}`,
            borderRadius: 2,
            '& .MuiDataGrid-row:hover': { background: alpha(tokens.cyan, 0.04) },
            '& .MuiDataGrid-cell': { borderColor: alpha(tokens.cyan, 0.06) },
          }}
        />
      </Box>

      <VLANFormModal open={formOpen} onClose={() => setFormOpen(false)} vlan={editVlan} />
    </Box>
  );
}

