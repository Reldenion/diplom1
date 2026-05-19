/**
 * AppLayout — responsive sidebar + top bar for all authenticated pages.
 */
import React, { useState } from 'react';
import {
  Box, Drawer, AppBar, Toolbar, Typography, IconButton,
  List, ListItemButton, ListItemIcon, ListItemText,
  Avatar, Tooltip, Divider, Chip, Badge,
} from '@mui/material';
import {
  Dashboard, AccountTree, Router, Wifi, Receipt,
  People, Menu, MenuOpen, Logout, NetworkCheck,
  NotificationsNone,
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';
import { alpha } from '@mui/material/styles';
import { useAuthStore } from '../store/authStore';
import { tokens } from '../theme';

const DRAWER_WIDTH = 240;
const COLLAPSED_WIDTH = 72;

const NAV_ITEMS = [
  { label: 'Дашборд', icon: <Dashboard />, path: '/dashboard' },
  { label: 'Дерево подсетей', icon: <AccountTree />, path: '/subnets' },
  { label: 'IP-адреса', icon: <Router />, path: '/ip-addresses' },
  { label: 'VRF', icon: <Wifi />, path: '/vrfs' },
  { label: 'VLAN', icon: <NetworkCheck />, path: '/vlans' },
  { label: 'Журнал аудита', icon: <Receipt />, path: '/audit' },
  { label: 'Пользователи', icon: <People />, path: '/users', adminOnly: true },
];

export default function AppLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();

  const drawerWidth = collapsed ? COLLAPSED_WIDTH : DRAWER_WIDTH;

  const handleLogout = async () => {
    logout();
    navigate('/login');
  };

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user?.role === 'admin'
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {/* ── Sidebar ── */}
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          transition: 'width 0.25s ease',
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            transition: 'width 0.25s ease',
            overflowX: 'hidden',
            background: `linear-gradient(180deg, ${alpha(tokens.navyLight, 0.97)} 0%, ${alpha(tokens.navyCard, 0.98)} 100%)`,
            borderRight: `1px solid ${alpha(tokens.cyan, 0.1)}`,
            boxSizing: 'border-box',
          },
        }}
      >
        {/* Logo */}
        <Toolbar
          sx={{
            px: 2,
            minHeight: '64px !important',
            borderBottom: `1px solid ${alpha(tokens.cyan, 0.1)}`,
            justifyContent: collapsed ? 'center' : 'space-between',
          }}
        >
          {!collapsed && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <NetworkCheck sx={{ color: tokens.cyan, fontSize: 28 }} />
              <Box>
                <Typography variant="h6" fontWeight={700} sx={{ color: tokens.textPrimary, lineHeight: 1.2 }}>
                  IPAM
                </Typography>
                <Typography variant="caption" sx={{ color: tokens.textSecondary, lineHeight: 1 }}>
                  v1.0.0
                </Typography>
              </Box>
            </Box>
          )}
          <IconButton
            size="small"
            onClick={() => setCollapsed((c) => !c)}
            sx={{ color: tokens.textSecondary }}
          >
            {collapsed ? <Menu /> : <MenuOpen />}
          </IconButton>
        </Toolbar>

        {/* Navigation */}
        <List sx={{ flex: 1, pt: 1, px: 0 }}>
          {visibleItems.map((item) => {
            const selected = location.pathname.startsWith(item.path);
            return (
              <Tooltip
                key={item.path}
                title={collapsed ? item.label : ''}
                placement="right"
              >
                <ListItemButton
                  selected={selected}
                  onClick={() => navigate(item.path)}
                  sx={{
                    mx: 1,
                    py: 1.2,
                    justifyContent: collapsed ? 'center' : 'flex-start',
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: collapsed ? 0 : 36,
                      color: selected ? tokens.cyan : tokens.textSecondary,
                      transition: 'color 0.15s',
                    }}
                  >
                    {item.icon}
                  </ListItemIcon>
                  {!collapsed && (
                    <ListItemText
                      primary={item.label}
                      primaryTypographyProps={{ fontSize: '0.875rem' }}
                    />
                  )}
                </ListItemButton>
              </Tooltip>
            );
          })}
        </List>

        <Divider sx={{ borderColor: alpha(tokens.cyan, 0.08) }} />

        {/* User avatar + logout */}
        <Box sx={{ p: collapsed ? 1 : 2 }}>
          {!collapsed ? (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                p: 1.5,
                borderRadius: 2,
                background: alpha(tokens.cyan, 0.05),
                border: `1px solid ${alpha(tokens.cyan, 0.1)}`,
              }}
            >
              <Avatar
                sx={{
                  width: 36, height: 36, fontSize: '0.875rem',
                  background: `linear-gradient(135deg, ${tokens.cyan}, ${tokens.cyanDim})`,
                  color: tokens.navy,
                  fontWeight: 700,
                }}
              >
                {user?.username?.[0]?.toUpperCase() || 'U'}
              </Avatar>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" fontWeight={600} noWrap>
                  {user?.username || 'Пользователь'}
                </Typography>
                <Chip
                  label={user?.role_display || user?.role || 'Роль'}
                  size="small"
                  sx={{
                    height: 18,
                    fontSize: '0.65rem',
                    background: alpha(tokens.cyan, 0.15),
                    color: tokens.cyan,
                    border: `1px solid ${alpha(tokens.cyan, 0.25)}`,
                  }}
                />
              </Box>
              <Tooltip title="Выйти">
                <IconButton size="small" onClick={handleLogout} sx={{ color: tokens.textSecondary }}>
                  <Logout fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          ) : (
            <Tooltip title="Выйти" placement="right">
              <IconButton onClick={handleLogout} sx={{ color: tokens.textSecondary, width: '100%' }}>
                <Logout />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Drawer>

      {/* ── Main content ── */}
      <Box component="main" sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Top bar */}
        <AppBar
          position="static"
          elevation={0}
          sx={{
            background: alpha(tokens.navyCard, 0.9),
            backdropFilter: 'blur(20px)',
            borderBottom: `1px solid ${alpha(tokens.cyan, 0.08)}`,
          }}
        >
          <Toolbar sx={{ minHeight: '64px !important' }}>
            <Typography variant="h6" sx={{ flex: 1, color: tokens.textSecondary, fontWeight: 400, fontSize: '0.875rem' }}>
              {visibleItems.find((i) => location.pathname.startsWith(i.path))?.label || 'IPAM'}
            </Typography>
            <Tooltip title="Уведомления">
              <IconButton sx={{ color: tokens.textSecondary }}>
                <Badge badgeContent={0} color="error">
                  <NotificationsNone />
                </Badge>
              </IconButton>
            </Tooltip>
          </Toolbar>
        </AppBar>

        {/* Page content */}
        <Box sx={{ flex: 1, overflow: 'auto', p: 3 }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}
