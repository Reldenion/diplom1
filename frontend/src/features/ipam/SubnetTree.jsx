/**
 * SubnetTree — interactive hierarchical subnet browser.
 *
 * Features:
 * - Collapsible tree with VRF filter
 * - Color-coded status chips
 * - Utilization progress bars
 * - Click to expand / view details
 * - Add / delete subnet actions
 */
import React, { useState } from 'react';
import {
  Box, Typography, Chip, LinearProgress, IconButton,
  Tooltip, TextField, MenuItem, Collapse, Paper,
  Button, Skeleton, Alert,
} from '@mui/material';
import {
  ExpandMore, ChevronRight, Add, Delete, Edit,
  FolderOpen, Folder, Router,
} from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { useSubnetTree, useVRFs, useDeleteSubnet } from '../../api/hooks/useIpam';
import { tokens } from '../../theme';
import SubnetForm from './SubnetForm';

const STATUS_COLORS = {
  active: tokens.green,
  reserved: tokens.amber,
  deprecated: tokens.red,
  container: tokens.cyan,
};

const STATUS_LABELS = {
  active: 'Активна',
  reserved: 'Зарезервирована',
  deprecated: 'Устарела',
  container: 'Контейнер',
};

// ─── Single subnet node ───────────────────────────────────────────────────────
function SubnetNode({ subnet, depth = 0, onEdit, canWrite }) {
  const [expanded, setExpanded] = useState(false);
  const { mutate: deleteSubnet } = useDeleteSubnet();
  const color = STATUS_COLORS[subnet.status] || tokens.textSecondary;
  const hasChildren = (subnet.children_count || subnet.children?.length) > 0;
  const children = subnet.children || [];

  const utilization = subnet.utilization ?? 0;
  const barColor = utilization > 90 ? tokens.red : utilization > 70 ? tokens.amber : tokens.green;

  return (
    <Box>
      <Paper
        id={`subnet-node-${subnet.id}`}
        sx={{
          ml: depth * 3,
          mb: 0.5,
          display: 'flex',
          alignItems: 'center',
          p: 1.5,
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          background: alpha(tokens.navyLight, 0.5),
          border: `1px solid ${alpha(tokens.cyan, 0.07)}`,
          borderRadius: 2,
          '&:hover': {
            background: alpha(tokens.cyan, 0.05),
            borderColor: alpha(tokens.cyan, 0.2),
          },
        }}
        onClick={() => hasChildren && setExpanded((e) => !e)}
      >
        {/* Expand toggle */}
        <Box sx={{ width: 24, flexShrink: 0 }}>
          {hasChildren ? (
            <IconButton
              size="small"
              sx={{ color: tokens.textSecondary, p: 0 }}
              onClick={(e) => { e.stopPropagation(); setExpanded((x) => !x); }}
            >
              {expanded ? <ExpandMore fontSize="small" /> : <ChevronRight fontSize="small" />}
            </IconButton>
          ) : null}
        </Box>

        {/* Icon */}
        <Box sx={{ mr: 1.5, color: color }}>
          {hasChildren
            ? (expanded ? <FolderOpen fontSize="small" /> : <Folder fontSize="small" />)
            : <Router fontSize="small" />}
        </Box>

        {/* Network */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="body2" fontWeight={700} sx={{ fontFamily: 'monospace', color: tokens.textPrimary }}>
              {subnet.network}
            </Typography>
            <Chip
              label={STATUS_LABELS[subnet.status] || subnet.status}
              size="small"
              sx={{
                height: 18, fontSize: '0.65rem', fontWeight: 700,
                background: alpha(color, 0.15), color,
                border: `1px solid ${alpha(color, 0.3)}`,
              }}
            />
            {subnet.vrf_name && (
              <Chip label={`VRF: ${subnet.vrf_name}`} size="small"
                sx={{ height: 18, fontSize: '0.65rem', background: alpha(tokens.cyan, 0.1), color: tokens.cyan }} />
            )}
            {subnet.vlan_name && (
              <Chip label={subnet.vlan_name} size="small"
                sx={{ height: 18, fontSize: '0.65rem', background: alpha(tokens.cyanDim, 0.1), color: tokens.cyanDim }} />
            )}
          </Box>

          {/* Utilization bar */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
            <LinearProgress
              variant="determinate"
              value={utilization}
              sx={{
                flex: 1, maxWidth: 180, height: 4, borderRadius: 2,
                '& .MuiLinearProgress-bar': { background: barColor },
              }}
            />
            <Typography variant="caption" sx={{ color: tokens.textSecondary, minWidth: 80 }}>
              {subnet.ip_count ?? 0} / {subnet.total_hosts ?? '?'} IP ({utilization}%)
            </Typography>
          </Box>
        </Box>

        {/* Actions */}
        {canWrite && (
          <Box onClick={(e) => e.stopPropagation()} sx={{ display: 'flex', gap: 0.5 }}>
            <Tooltip title="Редактировать">
              <IconButton size="small" onClick={() => onEdit(subnet)} sx={{ color: tokens.textSecondary }}>
                <Edit fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Удалить">
              <IconButton
                size="small"
                id={`delete-subnet-${subnet.id}`}
                sx={{ color: tokens.red }}
                onClick={() => {
                  if (window.confirm(`Удалить подсеть ${subnet.network}?`)) {
                    deleteSubnet(subnet.id);
                  }
                }}
              >
                <Delete fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        )}
      </Paper>

      {/* Children */}
      <Collapse in={expanded}>
        {children.map((child) => (
          <SubnetNode
            key={child.id}
            subnet={child}
            depth={depth + 1}
            onEdit={onEdit}
            canWrite={canWrite}
          />
        ))}
      </Collapse>
    </Box>
  );
}

// ─── Main SubnetTree page ─────────────────────────────────────────────────────
export default function SubnetTree() {
  const [selectedVrf, setSelectedVrf] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editSubnet, setEditSubnet] = useState(null);

  const { data: vrfs = [] } = useVRFs();
  const { data: tree = [], isLoading, error } = useSubnetTree(selectedVrf || null);

  const canWrite = true; // TODO: derive from auth store user role

  const handleEdit = (subnet) => {
    setEditSubnet(subnet);
    setFormOpen(true);
  };

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Дерево подсетей</Typography>
          <Typography variant="body2" sx={{ color: tokens.textSecondary, mt: 0.5 }}>
            Иерархическая структура VRF → подсеть → IP
          </Typography>
        </Box>
        {canWrite && (
          <Button
            id="add-subnet-btn"
            variant="contained"
            startIcon={<Add />}
            onClick={() => { setEditSubnet(null); setFormOpen(true); }}
          >
            Добавить подсеть
          </Button>
        )}
      </Box>

      {/* VRF filter */}
      <TextField
        id="vrf-filter"
        select
        label="Фильтр по VRF"
        value={selectedVrf}
        onChange={(e) => setSelectedVrf(e.target.value)}
        sx={{ mb: 2, minWidth: 220 }}
      >
        <MenuItem value="">Все VRF</MenuItem>
        {vrfs.map((v) => (
          <MenuItem key={v.id} value={v.id}>{v.name}</MenuItem>
        ))}
      </TextField>

      {/* Tree */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Ошибка загрузки дерева подсетей: {error.message}
        </Alert>
      )}

      {isLoading
        ? Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} height={60} sx={{ mb: 0.5, borderRadius: 2 }} />
          ))
        : tree.length === 0
          ? (
            <Box sx={{ textAlign: 'center', py: 8, color: tokens.textSecondary }}>
              <AccountTreeEmpty sx={{ fontSize: 64, mb: 2 }} />
              <Typography>Подсетей не найдено. Добавьте первую подсеть.</Typography>
            </Box>
          )
          : tree.map((subnet) => (
              <SubnetNode
                key={subnet.id}
                subnet={subnet}
                onEdit={handleEdit}
                canWrite={canWrite}
              />
            ))}

      {/* Form modal */}
      <SubnetForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        subnet={editSubnet}
      />
    </Box>
  );
}

// Placeholder icon component
function AccountTreeEmpty({ sx }) {
  return <Box sx={{ fontSize: 64, ...sx }}>🌐</Box>;
}
