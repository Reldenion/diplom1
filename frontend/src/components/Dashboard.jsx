/**
 * Dashboard — main overview page with stats, charts, and recent activity.
 * All stat cards and section headers are clickable and navigate to relevant pages.
 */
import React from 'react';
import {
  Box, Grid, Card, CardContent, Typography, LinearProgress,
  Skeleton, Chip, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Button,
} from '@mui/material';
import {
  Router, AccountTree, CheckCircle, Block,
  ArrowForward, OpenInNew,
} from '@mui/icons-material';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Legend, Tooltip,
} from 'recharts';
import { alpha } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import { useSubnetStats, useAuditLogs } from '../api/hooks/useIpam';
import { tokens } from '../theme';

// ─── Clickable stat card ──────────────────────────────────────────────────────
function StatCard({ title, value, icon, color, subtitle, loading, to }) {
  const navigate = useNavigate();
  return (
    <Card
      onClick={() => to && navigate(to)}
      sx={{
        height: '100%',
        cursor: to ? 'pointer' : 'default',
        transition: 'transform 0.15s, box-shadow 0.15s, border-color 0.15s',
        border: `1px solid ${alpha(color, 0.08)}`,
        '&:hover': to ? {
          transform: 'translateY(-2px)',
          boxShadow: `0 8px 32px ${alpha(color, 0.18)}`,
          borderColor: alpha(color, 0.35),
        } : {},
      }}
    >
      <CardContent sx={{ p: 2.5 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" sx={{ color: tokens.textSecondary, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              {title}
            </Typography>
            {loading ? (
              <Skeleton width={80} height={40} />
            ) : (
              <Typography variant="h3" fontWeight={700} sx={{ color, lineHeight: 1.2, mt: 0.5 }}>
                {value?.toLocaleString('ru-RU') ?? '—'}
              </Typography>
            )}
            {subtitle && (
              <Typography variant="caption" sx={{ color: tokens.textSecondary }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
            <Box sx={{
              width: 48, height: 48, borderRadius: '12px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: alpha(color, 0.12),
              border: `1px solid ${alpha(color, 0.2)}`,
            }}>
              {React.cloneElement(icon, { sx: { color, fontSize: 24 } })}
            </Box>
            {to && (
              <ArrowForward sx={{ fontSize: 14, color: alpha(color, 0.5) }} />
            )}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

// ─── Utilization bar ─────────────────────────────────────────────────────────
function UtilizationBar({ value }) {
  const color = value > 90 ? tokens.red : value > 70 ? tokens.amber : tokens.green;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <LinearProgress
        variant="determinate"
        value={value}
        sx={{
          flex: 1, height: 6,
          '& .MuiLinearProgress-bar': { background: color },
        }}
      />
      <Typography variant="caption" sx={{ color, minWidth: 36, textAlign: 'right' }}>
        {value}%
      </Typography>
    </Box>
  );
}

// ─── Section header with "See all" link ───────────────────────────────────────
function SectionHeader({ title, to, label = 'Все записи' }) {
  const navigate = useNavigate();
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
      <Typography variant="h6" fontWeight={600}>{title}</Typography>
      {to && (
        <Button
          size="small"
          endIcon={<OpenInNew sx={{ fontSize: 14 }} />}
          onClick={() => navigate(to)}
          sx={{ color: tokens.cyan, fontSize: '0.75rem', textTransform: 'none' }}
        >
          {label}
        </Button>
      )}
    </Box>
  );
}

const PIE_COLORS = [tokens.green, tokens.amber, tokens.cyan];

export default function Dashboard() {
  const navigate = useNavigate();
  const { data: stats, isLoading: statsLoading } = useSubnetStats();
  const { data: auditData, isLoading: auditLoading } = useAuditLogs({ page_size: 8 });

  const pieData = stats
    ? [
        { name: 'Активные',         value: stats.active_ips },
        { name: 'Зарезервированные', value: stats.reserved_ips },
        { name: 'Свободные',        value: stats.free_ips },
      ]
    : [];

  const actionColor = {
    CREATE: tokens.green,
    UPDATE: tokens.amber,
    DELETE: tokens.red,
  };

  const statCards = [
    {
      title: 'Всего подсетей',
      value: stats?.total_subnets,
      icon: <AccountTree />,
      color: tokens.cyan,
      loading: statsLoading,
      to: '/subnets',
    },
    {
      title: 'Всего IP-адресов',
      value: stats?.total_ips,
      icon: <Router />,
      color: tokens.green,
      loading: statsLoading,
      to: '/ip-addresses',
    },
    {
      title: 'Активных IP',
      value: stats?.active_ips,
      icon: <CheckCircle />,
      color: tokens.green,
      loading: statsLoading,
      to: '/ip-addresses',
    },
    {
      title: 'Свободных IP',
      value: stats?.free_ips,
      icon: <Block />,
      color: tokens.amber,
      loading: statsLoading,
      to: '/ip-addresses',
    },
  ];

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} sx={{ mb: 0.5 }}>
        Обзор системы
      </Typography>
      <Typography variant="body2" sx={{ mb: 3, color: tokens.textSecondary }}>
        Состояние IP-адресного пространства в реальном времени
      </Typography>

      {/* ── Stat cards ── */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {statCards.map((card, i) => (
          <Grid item xs={12} sm={6} lg={3} key={i}>
            <StatCard {...card} />
          </Grid>
        ))}
      </Grid>

      {/* ── Charts row ── */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {/* Pie: IP distribution → ip-addresses */}
        <Grid item xs={12} md={4}>
          <Card
            onClick={() => navigate('/ip-addresses')}
            sx={{
              height: 300, cursor: 'pointer',
              transition: 'transform 0.15s, box-shadow 0.15s, border-color 0.15s',
              border: `1px solid ${alpha(tokens.green, 0.08)}`,
              '&:hover': {
                transform: 'translateY(-2px)',
                boxShadow: `0 8px 32px ${alpha(tokens.green, 0.15)}`,
                borderColor: alpha(tokens.green, 0.3),
              },
            }}
          >
            <CardContent>
              <SectionHeader title="Распределение IP" to="/ip-addresses" label="IP-адреса" />
              {statsLoading ? (
                <Skeleton variant="circular" width={200} height={200} sx={{ mx: 'auto', mt: 2 }} />
              ) : (
                <ResponsiveContainer width="100%" height={210}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%" cy="50%"
                      innerRadius={55} outerRadius={85}
                      paddingAngle={3} dataKey="value"
                    >
                      {pieData.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx]} strokeWidth={0} />
                      ))}
                    </Pie>
                    <Legend formatter={(value) => (
                      <span style={{ color: tokens.textSecondary, fontSize: '0.75rem' }}>{value}</span>
                    )} />
                    <Tooltip contentStyle={{
                      background: tokens.navyCard,
                      border: `1px solid ${alpha(tokens.cyan, 0.2)}`,
                      borderRadius: 8,
                    }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Top utilized subnets → /subnets */}
        <Grid item xs={12} md={8}>
          <Card sx={{ height: 300 }}>
            <CardContent>
              <SectionHeader title="Топ загруженных подсетей" to="/subnets" label="Все подсети" />
              {statsLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} height={32} sx={{ mb: 1 }} />
                ))
              ) : (
                <Box>
                  {(stats?.top_utilized || []).map((subnet) => (
                    <Box
                      key={subnet.id}
                      onClick={(e) => { e.stopPropagation(); navigate('/subnets'); }}
                      sx={{
                        mb: 1.5, cursor: 'pointer', borderRadius: 1, px: 1,
                        transition: 'background 0.15s',
                        '&:hover': { background: alpha(tokens.cyan, 0.05) },
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="body2" fontWeight={600} sx={{ fontFamily: 'monospace', color: tokens.cyan }}>
                          {subnet.network}
                        </Typography>
                        <Typography variant="caption" sx={{ color: tokens.textSecondary }}>
                          {subnet.ip_count} / {subnet.total_hosts} IP
                        </Typography>
                      </Box>
                      <UtilizationBar value={Math.round(subnet.utilization)} />
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ── Recent audit events → /audit ── */}
      <Card>
        <CardContent>
          <SectionHeader title="Последние события" to="/audit" label="Журнал аудита" />
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Время</TableCell>
                  <TableCell>Пользователь</TableCell>
                  <TableCell>Действие</TableCell>
                  <TableCell>Объект</TableCell>
                  <TableCell>ID</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {auditLoading
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        {Array.from({ length: 5 }).map((_, j) => (
                          <TableCell key={j}><Skeleton /></TableCell>
                        ))}
                      </TableRow>
                    ))
                  : (auditData?.results || []).map((log) => (
                      <TableRow
                        key={log.id}
                        hover
                        onClick={() => navigate('/audit')}
                        sx={{ cursor: 'pointer' }}
                      >
                        <TableCell sx={{ color: tokens.textSecondary, fontSize: '0.75rem' }}>
                          {new Date(log.created_at).toLocaleString('ru-RU')}
                        </TableCell>
                        <TableCell>{log.actor_username || 'система'}</TableCell>
                        <TableCell>
                          <Chip
                            label={log.action}
                            size="small"
                            sx={{
                              background: alpha(actionColor[log.action] || tokens.cyan, 0.15),
                              color: actionColor[log.action] || tokens.cyan,
                              fontWeight: 700, fontSize: '0.65rem', height: 20,
                            }}
                          />
                        </TableCell>
                        <TableCell>{log.entity}</TableCell>
                        <TableCell sx={{ color: tokens.textSecondary, fontSize: '0.75rem' }}>
                          #{log.entity_id}
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </Box>
  );
}
