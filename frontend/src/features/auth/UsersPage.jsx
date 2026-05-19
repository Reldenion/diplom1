/**
 * UsersPage — управление пользователями (только для роли Admin).
 *
 * Features:
 * - Таблица всех пользователей с аватаром, ролью, отделом, статусом
 * - Создание нового пользователя (Admin only)
 * - Редактирование: роль, отдел, телефон, статус
 * - Смена пароля (для себя — любой; для других — только Admin)
 * - Блокировка/разблокировка аккаунта
 * - Удаление (Admin only, нельзя удалить себя)
 */
import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Avatar, Chip, Button, TextField, MenuItem,
  IconButton, Tooltip, Dialog, DialogTitle, DialogContent,
  DialogActions, Grid, CircularProgress, Alert, Switch,
  FormControlLabel, InputAdornment, Card, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';
import {
  Add, Edit, Delete, Lock, Search, PersonAdd,
  Visibility, VisibilityOff,
} from '@mui/icons-material';
import { alpha } from '@mui/material/styles';
import { useForm, Controller } from 'react-hook-form';
import {
  useUsers, useCreateUser, useUpdateUser, useDeleteUser, useChangePassword,
} from '../../api/hooks/useUsers';
import { useAuthStore } from '../../store/authStore';
import { tokens } from '../../theme';

// ─── Constants ────────────────────────────────────────────────────────────────
const ROLES = [
  { value: 'admin',       label: 'Администратор',    color: tokens.red },
  { value: 'network_eng', label: 'Сетевой инженер',  color: tokens.cyan },
  { value: 'read_only',   label: 'Только чтение',    color: tokens.textSecondary },
];

function RoleChip({ role }) {
  const meta = ROLES.find((r) => r.value === role) || { label: role, color: tokens.textSecondary };
  return (
    <Chip
      label={meta.label}
      size="small"
      sx={{
        height: 22, fontSize: '0.7rem', fontWeight: 700,
        background: alpha(meta.color, 0.12),
        color: meta.color,
        border: `1px solid ${alpha(meta.color, 0.25)}`,
      }}
    />
  );
}

function UserAvatar({ user, size = 36 }) {
  const initials = [user.first_name?.[0], user.last_name?.[0]].filter(Boolean).join('') || user.username?.[0]?.toUpperCase();
  return (
    <Avatar sx={{
      width: size, height: size, fontSize: size * 0.38,
      background: `linear-gradient(135deg, ${tokens.cyan}, ${tokens.cyanDim})`,
      color: tokens.navy, fontWeight: 700,
    }}>
      {initials}
    </Avatar>
  );
}

// ─── Create User Modal ────────────────────────────────────────────────────────
function CreateUserModal({ open, onClose }) {
  const createUser = useCreateUser();
  const [showPwd, setShowPwd] = useState(false);
  const { control, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { username: '', email: '', first_name: '', last_name: '', role: 'read_only', department: '', phone: '', password: '', password_confirm: '' },
  });

  const onSubmit = async (data) => {
    try {
      await createUser.mutateAsync(data);
      reset();
      onClose();
    } catch (err) {
      const details = err.response?.data?.error?.details || err.response?.data;
      if (details && typeof details === 'object') {
        Object.entries(details).forEach(([field, msgs]) =>
          setError(field, { type: 'server', message: Array.isArray(msgs) ? msgs.join(' ') : msgs })
        );
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth
      PaperProps={{ sx: { background: alpha(tokens.navyCard, 0.97), border: `1px solid ${alpha(tokens.cyan, 0.15)}` } }}>
      <DialogTitle sx={{ pt: 2.5, pb: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PersonAdd sx={{ color: tokens.cyan }} />
          Создать пользователя
        </Box>
      </DialogTitle>
      <DialogContent sx={{ pt: '20px !important', pb: 1 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <Controller name="username" control={control} rules={{ required: 'Обязательное поле' }}
              render={({ field }) => (
                <TextField {...field} label="Логин *" fullWidth error={!!errors.username} helperText={errors.username?.message} />
              )} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="email" control={control} rules={{ required: 'Обязательное поле' }}
              render={({ field }) => (
                <TextField {...field} label="Email *" type="email" fullWidth error={!!errors.email} helperText={errors.email?.message} />
              )} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="first_name" control={control}
              render={({ field }) => <TextField {...field} label="Имя" fullWidth />} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="last_name" control={control}
              render={({ field }) => <TextField {...field} label="Фамилия" fullWidth />} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="role" control={control}
              render={({ field }) => (
                <TextField {...field} select label="Роль" fullWidth>
                  {ROLES.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
                </TextField>
              )} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="department" control={control}
              render={({ field }) => <TextField {...field} label="Отдел" fullWidth />} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="phone" control={control}
              render={({ field }) => <TextField {...field} label="Телефон" fullWidth placeholder="+7 900 000-00-00" />} />
          </Grid>
          <Grid item xs={12} sm={6} />
          <Grid item xs={12} sm={6}>
            <Controller name="password" control={control} rules={{ required: 'Обязательное поле', minLength: { value: 8, message: 'Минимум 8 символов' } }}
              render={({ field }) => (
                <TextField {...field} label="Пароль *" type={showPwd ? 'text' : 'password'} fullWidth
                  error={!!errors.password} helperText={errors.password?.message}
                  InputProps={{ endAdornment: (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setShowPwd((s) => !s)}>
                        {showPwd ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  )}} />
              )} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="password_confirm" control={control} rules={{ required: 'Обязательное поле' }}
              render={({ field }) => (
                <TextField {...field} label="Подтверждение пароля *" type={showPwd ? 'text' : 'password'} fullWidth
                  error={!!errors.password_confirm} helperText={errors.password_confirm?.message} />
              )} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onClose} sx={{ color: tokens.textSecondary }}>Отмена</Button>
        <Button variant="contained" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}
          startIcon={isSubmitting ? <CircularProgress size={14} sx={{ color: tokens.navy }} /> : <Add />}>
          Создать
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Edit User Modal ───────────────────────────────────────────────────────────
function EditUserModal({ open, onClose, user, currentUser }) {
  const updateUser = useUpdateUser();
  const isAdmin = currentUser?.role === 'admin';
  const { control, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { first_name: '', last_name: '', email: '', role: 'read_only', department: '', phone: '', is_active: true },
  });

  useEffect(() => {
    if (user) {
      reset({
        first_name:  user.first_name  ?? '',
        last_name:   user.last_name   ?? '',
        email:       user.email       ?? '',
        role:        user.role        ?? 'read_only',
        department:  user.department  ?? '',
        phone:       user.phone       ?? '',
        is_active:   user.is_active   ?? true,
      });
    }
  }, [user, reset]);

  const onSubmit = async (data) => {
    try {
      await updateUser.mutateAsync({ id: user.id, ...data });
      onClose();
    } catch (err) {
      const details = err.response?.data?.error?.details || err.response?.data;
      if (details && typeof details === 'object') {
        Object.entries(details).forEach(([field, msgs]) =>
          setError(field, { type: 'server', message: Array.isArray(msgs) ? msgs.join(' ') : msgs })
        );
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth
      PaperProps={{ sx: { background: alpha(tokens.navyCard, 0.97), border: `1px solid ${alpha(tokens.cyan, 0.15)}` } }}>
      <DialogTitle sx={{ pt: 2.5, pb: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          {user && <UserAvatar user={user} size={32} />}
          <Box>
            <Typography variant="subtitle1" fontWeight={700}>Редактировать пользователя</Typography>
            <Typography variant="caption" sx={{ color: tokens.textSecondary }}>{user?.username}</Typography>
          </Box>
        </Box>
      </DialogTitle>
      <DialogContent sx={{ pt: '20px !important', pb: 1 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <Controller name="first_name" control={control}
              render={({ field }) => <TextField {...field} label="Имя" fullWidth />} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="last_name" control={control}
              render={({ field }) => <TextField {...field} label="Фамилия" fullWidth />} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="email" control={control}
              render={({ field }) => <TextField {...field} label="Email" type="email" fullWidth error={!!errors.email} helperText={errors.email?.message} />} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Controller name="phone" control={control}
              render={({ field }) => <TextField {...field} label="Телефон" fullWidth />} />
          </Grid>
          {isAdmin && (
            <>
              <Grid item xs={12} sm={6}>
                <Controller name="role" control={control}
                  render={({ field }) => (
                    <TextField {...field} select label="Роль" fullWidth>
                      {ROLES.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
                    </TextField>
                  )} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Controller name="department" control={control}
                  render={({ field }) => <TextField {...field} label="Отдел" fullWidth />} />
              </Grid>
              <Grid item xs={12}>
                <Controller name="is_active" control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={<Switch checked={field.value} onChange={(e) => field.onChange(e.target.checked)}
                        sx={{ '& .MuiSwitch-thumb': { background: field.value ? tokens.green : tokens.red } }} />}
                      label={field.value ? 'Аккаунт активен' : 'Аккаунт заблокирован'}
                    />
                  )} />
              </Grid>
            </>
          )}
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onClose} sx={{ color: tokens.textSecondary }}>Отмена</Button>
        <Button variant="contained" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}
          startIcon={isSubmitting && <CircularProgress size={14} sx={{ color: tokens.navy }} />}>
          Сохранить
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Change Password Modal ─────────────────────────────────────────────────────
function ChangePasswordModal({ open, onClose, user }) {
  const changePassword = useChangePassword();
  const [showPwd, setShowPwd] = useState(false);
  const [success, setSuccess] = useState(false);
  const { control, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { old_password: '', new_password: '', new_password_confirm: '' },
  });

  useEffect(() => { if (!open) { reset(); setSuccess(false); } }, [open, reset]);

  const onSubmit = async (data) => {
    try {
      await changePassword.mutateAsync(data);
      setSuccess(true);
      setTimeout(() => { reset(); onClose(); setSuccess(false); }, 1500);
    } catch (err) {
      const details = err.response?.data;
      if (typeof details === 'object') {
        Object.entries(details).forEach(([field, msgs]) =>
          setError(field, { type: 'server', message: Array.isArray(msgs) ? msgs.join(' ') : msgs })
        );
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth
      PaperProps={{ sx: { background: alpha(tokens.navyCard, 0.97), border: `1px solid ${alpha(tokens.cyan, 0.15)}` } }}>
      <DialogTitle sx={{ pt: 2.5, pb: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Lock sx={{ color: tokens.amber }} />
          Сменить пароль
        </Box>
        <Typography variant="caption" sx={{ color: tokens.textSecondary }}>{user?.username}</Typography>
      </DialogTitle>
      <DialogContent sx={{ pt: '20px !important', pb: 1 }}>
        {success ? (
          <Alert severity="success" sx={{ borderRadius: 2 }}>Пароль успешно изменён!</Alert>
        ) : (
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <Controller name="old_password" control={control} rules={{ required: 'Обязательное поле' }}
                render={({ field }) => (
                  <TextField {...field} label="Текущий пароль *" type={showPwd ? 'text' : 'password'} fullWidth
                    error={!!errors.old_password} helperText={errors.old_password?.message}
                    InputProps={{ endAdornment: (
                      <InputAdornment position="end">
                        <IconButton size="small" onClick={() => setShowPwd((s) => !s)}>
                          {showPwd ? <VisibilityOff /> : <Visibility />}
                        </IconButton>
                      </InputAdornment>
                    )}} />
                )} />
            </Grid>
            <Grid item xs={12}>
              <Controller name="new_password" control={control} rules={{ required: 'Обязательное поле', minLength: { value: 8, message: 'Минимум 8 символов' } }}
                render={({ field }) => (
                  <TextField {...field} label="Новый пароль *" type={showPwd ? 'text' : 'password'} fullWidth
                    error={!!errors.new_password} helperText={errors.new_password?.message} />
                )} />
            </Grid>
            <Grid item xs={12}>
              <Controller name="new_password_confirm" control={control} rules={{ required: 'Обязательное поле' }}
                render={({ field }) => (
                  <TextField {...field} label="Подтверждение нового пароля *" type={showPwd ? 'text' : 'password'} fullWidth
                    error={!!errors.new_password_confirm} helperText={errors.new_password_confirm?.message} />
                )} />
            </Grid>
          </Grid>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onClose} sx={{ color: tokens.textSecondary }}>Отмена</Button>
        {!success && (
          <Button variant="contained" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}
            sx={{ background: tokens.amber, '&:hover': { background: alpha(tokens.amber, 0.8) } }}
            startIcon={isSubmitting && <CircularProgress size={14} />}>
            Сменить пароль
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function UsersPage() {
  const currentUser = useAuthStore((s) => s.user);
  const isAdmin = currentUser?.role === 'admin';

  const [search, setSearch]         = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser]     = useState(null);
  const [pwdUser, setPwdUser]       = useState(null);

  const deleteUser = useDeleteUser();
  const { data, isLoading } = useUsers({
    search: search || undefined,
    role: roleFilter || undefined,
    page_size: 100,
  });

  const users = (data?.results ?? data ?? []).filter(
    (u) => u.username !== 'AnonymousUser'
  );

  const handleDelete = (user) => {
    if (user.id === currentUser?.id) {
      alert('Нельзя удалить собственный аккаунт.');
      return;
    }
    if (window.confirm(`Удалить пользователя ${user.username}?`)) {
      deleteUser.mutate(user.id);
    }
  };

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Пользователи</Typography>
          <Typography variant="body2" sx={{ color: tokens.textSecondary, mt: 0.5 }}>
            Управление учётными записями и ролями
          </Typography>
        </Box>
        {isAdmin && (
          <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
            Добавить пользователя
          </Button>
        )}
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <TextField
          label="Поиск" size="small" value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1, color: tokens.textSecondary }} /> }}
          sx={{ minWidth: 220 }}
        />
        <TextField select label="Роль" size="small" value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)} sx={{ minWidth: 180 }}>
          <MenuItem value="">Все роли</MenuItem>
          {ROLES.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
        </TextField>
      </Box>

      {/* Table */}
      <Card>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Пользователь</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Роль</TableCell>
                <TableCell>Отдел</TableCell>
                <TableCell>Статус</TableCell>
                <TableCell>Дата регистрации</TableCell>
                <TableCell align="right">Действия</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 7 }).map((_, j) => (
                        <TableCell key={j}><Box sx={{ height: 20, background: alpha(tokens.cyan, 0.06), borderRadius: 1 }} /></TableCell>
                      ))}
                    </TableRow>
                  ))
                : users.map((user) => (
                    <TableRow key={user.id} hover sx={{ '&:hover': { background: alpha(tokens.cyan, 0.03) } }}>
                      {/* Avatar + name */}
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <UserAvatar user={user} />
                          <Box>
                            <Typography variant="body2" fontWeight={600}>
                              {[user.first_name, user.last_name].filter(Boolean).join(' ') || user.username}
                            </Typography>
                            <Typography variant="caption" sx={{ color: tokens.textSecondary }}>
                              @{user.username}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ color: tokens.textSecondary, fontSize: '0.8rem' }}>{user.email || '—'}</TableCell>
                      <TableCell><RoleChip role={user.role} /></TableCell>
                      <TableCell sx={{ color: tokens.textSecondary, fontSize: '0.8rem' }}>{user.department || '—'}</TableCell>
                      <TableCell>
                        <Chip
                          label={user.is_active ? 'Активен' : 'Заблокирован'}
                          size="small"
                          sx={{
                            height: 20, fontSize: '0.68rem', fontWeight: 700,
                            background: alpha(user.is_active ? tokens.green : tokens.red, 0.12),
                            color: user.is_active ? tokens.green : tokens.red,
                            border: `1px solid ${alpha(user.is_active ? tokens.green : tokens.red, 0.25)}`,
                          }}
                        />
                      </TableCell>
                      <TableCell sx={{ color: tokens.textSecondary, fontSize: '0.75rem' }}>
                        {user.date_joined ? new Date(user.date_joined).toLocaleDateString('ru-RU') : '—'}
                      </TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                          {/* Edit — admin can edit anyone, others only themselves */}
                          {(isAdmin || user.id === currentUser?.id) && (
                            <Tooltip title="Редактировать">
                              <IconButton size="small" sx={{ color: tokens.cyan }}
                                onClick={() => setEditUser(user)}>
                                <Edit fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                          {/* Change password — only own account */}
                          {user.id === currentUser?.id && (
                            <Tooltip title="Сменить пароль">
                              <IconButton size="small" sx={{ color: tokens.amber }}
                                onClick={() => setPwdUser(user)}>
                                <Lock fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                          {/* Delete — admin only, not self */}
                          {isAdmin && user.id !== currentUser?.id && (
                            <Tooltip title="Удалить пользователя">
                              <IconButton size="small" sx={{ color: tokens.red }}
                                onClick={() => handleDelete(user)}>
                                <Delete fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Modals */}
      <CreateUserModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <EditUserModal
        open={!!editUser}
        onClose={() => setEditUser(null)}
        user={editUser}
        currentUser={currentUser}
      />
      <ChangePasswordModal
        open={!!pwdUser}
        onClose={() => setPwdUser(null)}
        user={pwdUser}
      />
    </Box>
  );
}
