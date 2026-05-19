/**
 * AuditLogPage — filterable audit trail with JSONB diff viewer.
 */
import React, { useState } from 'react';
import {
  Box, Typography, Chip, TextField, MenuItem, Button,
  Dialog, DialogTitle, DialogContent, DialogActions,
  Paper, Skeleton, Pagination,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { Visibility } from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { useAuditLogs } from '../../api/hooks/useIpam';
import { tokens } from '../../theme';

const ACTION_META = {
  CREATE: { color: tokens.green, label: 'Создание' },
  UPDATE: { color: tokens.amber, label: 'Изменение' },
  DELETE: { color: tokens.red, label: 'Удаление' },
};

const ENTITIES = ['Subnet', 'IPAddress', 'VRF', 'VLAN'];

// ─── Diff viewer ──────────────────────────────────────────────────────────────
function DiffViewer({ payload }) {
  const diff = payload?.diff || {};
  const hasDiff = Object.keys(diff).length > 0;

  if (!hasDiff) {
    return (
      <Box
        component="pre"
        sx={{
          m: 0, p: 2, fontSize: '0.75rem', fontFamily: 'monospace',
          background: alpha(tokens.navyLight, 0.5), borderRadius: 2,
          color: tokens.textPrimary, overflowX: 'auto', maxHeight: 400,
        }}
      >
        {JSON.stringify(payload, null, 2)}
      </Box>
    );
  }

  return (
    <Box>
      {Object.entries(diff).map(([field, { before, after }]) => (
        <Box key={field} sx={{ mb: 1 }}>
          <Typography variant="caption" sx={{ color: tokens.textSecondary, fontWeight: 700, mb: 0.5, display: 'block' }}>
            {field}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Box
              component="pre"
              sx={{
                flex: 1, m: 0, p: 1, fontSize: '0.7rem', fontFamily: 'monospace',
                background: alpha(tokens.red, 0.08), borderLeft: `3px solid ${tokens.red}`,
                borderRadius: 1, color: tokens.red, overflowX: 'auto',
              }}
            >
              {JSON.stringify(before, null, 2)}
            </Box>
            <Box
              component="pre"
              sx={{
                flex: 1, m: 0, p: 1, fontSize: '0.7rem', fontFamily: 'monospace',
                background: alpha(tokens.green, 0.08), borderLeft: `3px solid ${tokens.green}`,
                borderRadius: 1, color: tokens.green, overflowX: 'auto',
              }}
            >
              {JSON.stringify(after, null, 2)}
            </Box>
          </Box>
        </Box>
      ))}
    </Box>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ entity: '', action: '' });
  const [selectedLog, setSelectedLog] = useState(null);

  const { data, isLoading } = useAuditLogs({
    page,
    page_size: 25,
    entity: filters.entity || undefined,
    action: filters.action || undefined,
  });

  const logs = data?.results || [];
  const totalPages = Math.ceil((data?.count || 0) / 25);

  const columns = [
    {
      field: 'created_at',
      headerName: 'Время',
      width: 170,
      renderCell: ({ value }) => (
        <Typography variant="caption" sx={{ color: tokens.textSecondary }}>
          {value ? new Date(value).toLocaleString('ru-RU') : '—'}
        </Typography>
      ),
    },
    { field: 'actor_username', headerName: 'Пользователь', width: 130 },
    {
      field: 'action',
      headerName: 'Действие',
      width: 120,
      renderCell: ({ value }) => {
        const meta = ACTION_META[value] || { color: tokens.cyan, label: value };
        return (
          <Chip
            label={meta.label}
            size="small"
            sx={{
              height: 20, fontSize: '0.68rem', fontWeight: 700,
              background: alpha(meta.color, 0.15), color: meta.color,
              border: `1px solid ${alpha(meta.color, 0.3)}`,
            }}
          />
        );
      },
    },
    { field: 'entity', headerName: 'Объект', width: 120 },
    {
      field: 'entity_id',
      headerName: 'ID',
      width: 80,
      renderCell: ({ value }) => (
        <Typography variant="caption" sx={{ color: tokens.textSecondary, fontFamily: 'monospace' }}>
          #{value}
        </Typography>
      ),
    },
    { field: 'ip_address', headerName: 'IP клиента', width: 130 },
    {
      field: 'details',
      headerName: 'Детали',
      width: 80,
      sortable: false,
      renderCell: ({ row }) => (
        <Button
          size="small"
          startIcon={<Visibility sx={{ fontSize: 14 }} />}
          onClick={() => setSelectedLog(row)}
          sx={{ color: tokens.cyan, fontSize: '0.7rem', minWidth: 0, px: 1 }}
        >
          Diff
        </Button>
      ),
    },
  ];

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} sx={{ mb: 0.5 }}>
        Журнал аудита
      </Typography>
      <Typography variant="body2" sx={{ color: tokens.textSecondary, mb: 3 }}>
        Полная история всех изменений в системе
      </Typography>

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
        <TextField
          id="audit-entity-filter"
          select label="Объект" size="small" value={filters.entity}
          onChange={(e) => { setFilters((f) => ({ ...f, entity: e.target.value })); setPage(1); }}
          sx={{ minWidth: 140 }}
        >
          <MenuItem value="">Все объекты</MenuItem>
          {ENTITIES.map((e) => <MenuItem key={e} value={e}>{e}</MenuItem>)}
        </TextField>
        <TextField
          id="audit-action-filter"
          select label="Действие" size="small" value={filters.action}
          onChange={(e) => { setFilters((f) => ({ ...f, action: e.target.value })); setPage(1); }}
          sx={{ minWidth: 140 }}
        >
          <MenuItem value="">Все действия</MenuItem>
          {Object.entries(ACTION_META).map(([val, meta]) => (
            <MenuItem key={val} value={val}>{meta.label}</MenuItem>
          ))}
        </TextField>
      </Box>

      {/* Grid */}
      <Box sx={{ height: 560 }}>
        <DataGrid
          rows={logs}
          columns={columns}
          loading={isLoading}
          paginationModel={{ page: page - 1, pageSize: 25 }}
          onPaginationModelChange={({ page: p }) => setPage(p + 1)}
          rowCount={data?.count || 0}
          paginationMode="server"
          pageSizeOptions={[25]}
          disableRowSelectionOnClick
          sx={{
            border: `1px solid ${alpha(tokens.cyan, 0.1)}`,
            borderRadius: 2,
            '& .MuiDataGrid-row:hover': { background: alpha(tokens.cyan, 0.04) },
          }}
        />
      </Box>

      {/* Diff detail modal */}
      <Dialog
        open={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            background: alpha(tokens.navyCard, 0.97),
            border: `1px solid ${alpha(tokens.cyan, 0.15)}`,
          },
        }}
      >
        {selectedLog && (
          <>
            <DialogTitle>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Typography variant="h6" fontWeight={700}>
                  {ACTION_META[selectedLog.action]?.label} {selectedLog.entity}#{selectedLog.entity_id}
                </Typography>
                <Chip
                  label={selectedLog.action}
                  size="small"
                  sx={{
                    background: alpha(ACTION_META[selectedLog.action]?.color || tokens.cyan, 0.15),
                    color: ACTION_META[selectedLog.action]?.color || tokens.cyan,
                    fontWeight: 700,
                  }}
                />
              </Box>
              <Typography variant="caption" sx={{ color: tokens.textSecondary }}>
                {selectedLog.actor_username} • {new Date(selectedLog.created_at).toLocaleString('ru-RU')}
                {selectedLog.ip_address && ` • ${selectedLog.ip_address}`}
              </Typography>
            </DialogTitle>
            <DialogContent>
              <DiffViewer payload={selectedLog.payload} />
            </DialogContent>
            <DialogActions sx={{ pb: 2 }}>
              <Button onClick={() => setSelectedLog(null)}>Закрыть</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
}
