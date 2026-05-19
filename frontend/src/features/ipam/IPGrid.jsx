/**
 * IPGrid — paginated data grid of IP addresses with color-coded status cells.
 *
 * Features:
 * - Filter by status and search
 * - Color-coded status chips
 * - Add IP modal
 * - Edit IP modal (status, dns_name, assigned_to, description)
 * - Delete with confirmation
 */
import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Chip, Button, TextField, MenuItem,
  IconButton, Tooltip, Dialog, DialogTitle, DialogContent,
  DialogActions, Grid, CircularProgress,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { Add, Delete, Edit, Search } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { useForm, Controller } from 'react-hook-form';
import {
  useIPAddresses, useSubnets, useVRFs,
  useCreateIP, useUpdateIP, useDeleteIP,
} from '../../api/hooks/useIpam';
import { tokens } from '../../theme';

const STATUS_META = {
  active:     { label: 'Активен',        color: tokens.green },
  reserved:   { label: 'Зарезервирован', color: tokens.amber },
  deprecated: { label: 'Устарел',        color: tokens.red },
  dhcp:       { label: 'DHCP',           color: tokens.cyan },
  slaac:      { label: 'SLAAC',          color: tokens.cyanDim },
};

function StatusChip({ status }) {
  const meta = STATUS_META[status] || { label: status, color: tokens.textSecondary };
  return (
    <Chip
      label={meta.label}
      size="small"
      sx={{
        height: 20, fontSize: '0.7rem', fontWeight: 700,
        background: alpha(meta.color, 0.15),
        color: meta.color,
        border: `1px solid ${alpha(meta.color, 0.3)}`,
      }}
    />
  );
}

// ─── Shared form fields ────────────────────────────────────────────────────────
function IPFormFields({ control, errors, subnets, vrfs, editMode = false }) {
  return (
    <Grid container spacing={2}>
      {!editMode && (
        <Grid item xs={12}>
          <Controller name="address" control={control}
            rules={{ required: 'Обязательное поле' }}
            render={({ field }) => (
              <TextField {...field} id="ip-address" label="IP-адрес *" fullWidth
                placeholder="10.0.0.1"
                inputProps={{ style: { fontFamily: 'monospace' } }}
                error={!!errors.address} helperText={errors.address?.message} />
            )} />
        </Grid>
      )}
      {!editMode && (
        <Grid item xs={12} sm={6}>
          <Controller name="subnet" control={control}
            rules={{ required: 'Выберите подсеть' }}
            render={({ field }) => (
              <TextField {...field} id="ip-subnet" select label="Подсеть *" fullWidth
                error={!!errors.subnet} helperText={errors.subnet?.message}>
                {subnets.map((s) => (
                  <MenuItem key={s.id} value={s.id} sx={{ fontFamily: 'monospace' }}>{s.network}</MenuItem>
                ))}
              </TextField>
            )} />
        </Grid>
      )}
      {!editMode && (
        <Grid item xs={12} sm={6}>
          <Controller name="vrf" control={control}
            render={({ field }) => (
              <TextField {...field} id="ip-vrf" select label="VRF" fullWidth>
                <MenuItem value="">— Не задан —</MenuItem>
                {vrfs.map((v) => <MenuItem key={v.id} value={v.id}>{v.name}</MenuItem>)}
              </TextField>
            )} />
        </Grid>
      )}
      <Grid item xs={12} sm={editMode ? 12 : 6}>
        <Controller name="status" control={control}
          render={({ field }) => (
            <TextField {...field} id="ip-status" select label="Статус" fullWidth>
              {Object.entries(STATUS_META).map(([val, meta]) => (
                <MenuItem key={val} value={val}>{meta.label}</MenuItem>
              ))}
            </TextField>
          )} />
      </Grid>
      <Grid item xs={12} sm={6}>
        <Controller name="dns_name" control={control}
          render={({ field }) => (
            <TextField {...field} id="ip-dns" label="DNS-имя" fullWidth placeholder="host.example.com" />
          )} />
      </Grid>
      <Grid item xs={12}>
        <Controller name="assigned_to" control={control}
          render={({ field }) => (
            <TextField {...field} id="ip-assigned-to" label="Назначен устройству" fullWidth />
          )} />
      </Grid>
      <Grid item xs={12}>
        <Controller name="description" control={control}
          render={({ field }) => (
            <TextField {...field} id="ip-description" label="Описание" fullWidth multiline rows={2} />
          )} />
      </Grid>
    </Grid>
  );
}

// ─── Add modal ────────────────────────────────────────────────────────────────
function AddIPModal({ open, onClose, vrfs = [], subnets = [] }) {
  const createIP = useCreateIP();
  const { control, handleSubmit, setError, formState: { errors, isSubmitting }, reset } = useForm({
    defaultValues: { address: '', subnet: '', vrf: '', status: 'active', dns_name: '', assigned_to: '', description: '' },
  });

  const onSubmit = async (data) => {
    try {
      await createIP.mutateAsync({
        address: data.address.trim(),
        subnet: data.subnet,
        vrf: data.vrf || null,
        status: data.status,
        dns_name: data.dns_name,
        assigned_to: data.assigned_to,
        description: data.description,
      });
      reset();
      onClose();
    } catch (err) {
      const details = err.response?.data?.error?.details;
      if (details) {
        Object.entries(details).forEach(([field, msgs]) => {
          setError(field, { type: 'server', message: Array.isArray(msgs) ? msgs.join(' ') : msgs });
        });
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth
      PaperProps={{ sx: { background: alpha(tokens.navyCard, 0.97), border: `1px solid ${alpha(tokens.cyan, 0.15)}` } }}>
      <DialogTitle>Добавить IP-адрес</DialogTitle>
      <DialogContent sx={{ pt: "20px !important", pb: 1 }}>
        <IPFormFields control={control} errors={errors} subnets={subnets} vrfs={vrfs} editMode={false} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onClose} sx={{ color: tokens.textSecondary }}>Отмена</Button>
        <Button id="add-ip-submit" variant="contained" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}
          startIcon={isSubmitting && <CircularProgress size={14} sx={{ color: tokens.navy }} />}>
          Добавить
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Edit modal ───────────────────────────────────────────────────────────────
function EditIPModal({ open, onClose, ipRecord }) {
  const updateIP = useUpdateIP();
  const { control, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { status: 'active', dns_name: '', assigned_to: '', description: '' },
  });

  // Pre-populate form when a record is selected
  useEffect(() => {
    if (ipRecord) {
      reset({
        status:      ipRecord.status      ?? 'active',
        dns_name:    ipRecord.dns_name    ?? '',
        assigned_to: ipRecord.assigned_to ?? '',
        description: ipRecord.description ?? '',
      });
    }
  }, [ipRecord, reset]);

  const onSubmit = async (data) => {
    try {
      await updateIP.mutateAsync({ id: ipRecord.id, ...data });
      onClose();
    } catch (err) {
      const details = err.response?.data?.error?.details;
      if (details) {
        Object.entries(details).forEach(([field, msgs]) => {
          setError(field, { type: 'server', message: Array.isArray(msgs) ? msgs.join(' ') : msgs });
        });
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth
      PaperProps={{ sx: { background: alpha(tokens.navyCard, 0.97), border: `1px solid ${alpha(tokens.cyan, 0.15)}` } }}>
      <DialogTitle>
        Редактировать IP-адрес
        <Typography variant="body2" sx={{ color: tokens.cyan, fontFamily: 'monospace', mt: 0.5 }}>
          {ipRecord?.address}
        </Typography>
      </DialogTitle>
      <DialogContent sx={{ pt: "20px !important", pb: 1 }}>
        <IPFormFields control={control} errors={errors} subnets={[]} vrfs={[]} editMode={true} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onClose} sx={{ color: tokens.textSecondary }}>Отмена</Button>
        <Button id="edit-ip-submit" variant="contained" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}
          startIcon={isSubmitting && <CircularProgress size={14} sx={{ color: tokens.navy }} />}>
          Сохранить
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function IPGrid() {
  const [page, setPage]         = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [filters, setFilters]   = useState({ status: '', search: '' });
  const [addOpen, setAddOpen]   = useState(false);
  const [editRecord, setEditRecord] = useState(null); // null = closed

  const deleteIP = useDeleteIP();
  const { data: vrfs = [] } = useVRFs();
  const { data: subnetsData } = useSubnets({ page_size: 500 });
  const subnets = subnetsData?.results || [];

  const { data, isLoading } = useIPAddresses({
    page: page + 1,
    page_size: pageSize,
    status: filters.status || undefined,
    search: filters.search || undefined,
  });

  const rows     = data?.results || [];
  const rowCount = data?.count   || 0;

  const columns = [
    {
      field: 'address', headerName: 'IP-адрес', flex: 1, minWidth: 140,
      renderCell: ({ value }) => (
        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: tokens.cyan }}>
          {value}
        </Typography>
      ),
    },
    { field: 'dns_name',    headerName: 'DNS',        flex: 1, minWidth: 160 },
    { field: 'status',      headerName: 'Статус',     width: 145,
      renderCell: ({ value }) => <StatusChip status={value} /> },
    { field: 'vrf_name',    headerName: 'VRF',        width: 120 },
    { field: 'assigned_to', headerName: 'Устройство', flex: 1 },
    {
      field: 'created_at', headerName: 'Создан', width: 155,
      renderCell: ({ value }) => (
        <Typography variant="caption" sx={{ color: tokens.textSecondary }}>
          {value ? new Date(value).toLocaleString('ru-RU') : '—'}
        </Typography>
      ),
    },
    {
      field: 'actions', headerName: '', width: 90, sortable: false,
      renderCell: ({ row }) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title="Редактировать">
            <IconButton
              size="small"
              id={`edit-ip-${row.id}`}
              sx={{ color: tokens.cyan }}
              onClick={() => setEditRecord(row)}
            >
              <Edit fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Удалить">
            <IconButton
              size="small"
              id={`delete-ip-${row.id}`}
              sx={{ color: tokens.red }}
              onClick={() => {
                if (window.confirm(`Удалить IP ${row.address}?`)) {
                  deleteIP.mutate(row.id);
                }
              }}
            >
              <Delete fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>IP-адреса</Typography>
          <Typography variant="body2" sx={{ color: tokens.textSecondary, mt: 0.5 }}>
            Реестр всех IP-адресов системы
          </Typography>
        </Box>
        <Button id="add-ip-btn" variant="contained" startIcon={<Add />} onClick={() => setAddOpen(true)}>
          Добавить IP
        </Button>
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField
          id="ip-search" label="Поиск" size="small"
          value={filters.search}
          onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
          InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1, color: tokens.textSecondary }} /> }}
          sx={{ minWidth: 220 }}
        />
        <TextField
          id="ip-status-filter" select label="Статус" size="small"
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="">Все статусы</MenuItem>
          {Object.entries(STATUS_META).map(([val, meta]) => (
            <MenuItem key={val} value={val}>{meta.label}</MenuItem>
          ))}
        </TextField>
      </Box>

      {/* Grid */}
      <Box sx={{ height: 600 }}>
        <DataGrid
          rows={rows}
          columns={columns}
          rowCount={rowCount}
          loading={isLoading}
          paginationMode="server"
          paginationModel={{ page, pageSize }}
          onPaginationModelChange={({ page: p, pageSize: ps }) => { setPage(p); setPageSize(ps); }}
          pageSizeOptions={[25, 50, 100]}
          disableRowSelectionOnClick
          sx={{
            border: `1px solid ${alpha(tokens.cyan, 0.1)}`,
            borderRadius: 2,
            '& .MuiDataGrid-row:hover': { background: alpha(tokens.cyan, 0.04) },
            '& .MuiDataGrid-cell': { borderColor: alpha(tokens.cyan, 0.06) },
          }}
        />
      </Box>

      <AddIPModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        vrfs={vrfs}
        subnets={subnets}
      />

      <EditIPModal
        open={!!editRecord}
        onClose={() => setEditRecord(null)}
        ipRecord={editRecord}
      />
    </Box>
  );
}

