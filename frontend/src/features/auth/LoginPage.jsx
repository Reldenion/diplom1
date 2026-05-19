/**
 * LoginPage — JWT authentication with animated enterprise UI.
 */
import React, { useState } from 'react';
import {
  Box, Card, CardContent, TextField, Button, Typography,
  Alert, InputAdornment, IconButton, CircularProgress,
} from '@mui/material';
import { Visibility, VisibilityOff, NetworkCheck } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { alpha } from '@mui/material/styles';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { tokens } from '../../theme';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await apiClient.post('/auth/token/', { username, password });
      login({ access: data.access, refresh: data.refresh, user: data.user });
      navigate('/dashboard');
    } catch (err) {
      setError(
        err.response?.data?.error?.message ||
        'Неверное имя пользователя или пароль.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Animated background blobs */}
      <Box sx={{
        position: 'absolute', inset: 0, overflow: 'hidden', zIndex: 0,
      }}>
        {[
          { size: 600, x: '-10%', y: '-20%', color: tokens.cyan, delay: '0s' },
          { size: 400, x: '70%', y: '60%', color: tokens.green, delay: '1.5s' },
          { size: 300, x: '80%', y: '-10%', color: tokens.cyanDim, delay: '3s' },
        ].map((blob, i) => (
          <Box
            key={i}
            sx={{
              position: 'absolute',
              width: blob.size,
              height: blob.size,
              left: blob.x,
              top: blob.y,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${alpha(blob.color, 0.12)} 0%, transparent 70%)`,
              animation: `pulse 6s ${blob.delay} ease-in-out infinite alternate`,
              '@keyframes pulse': {
                from: { transform: 'scale(1)', opacity: 0.6 },
                to: { transform: 'scale(1.15)', opacity: 1 },
              },
            }}
          />
        ))}
      </Box>

      <Card
        sx={{
          width: 420,
          position: 'relative',
          zIndex: 1,
          backdropFilter: 'blur(40px)',
          background: alpha(tokens.navyCard, 0.85),
          border: `1px solid ${alpha(tokens.cyan, 0.2)}`,
          boxShadow: `0 24px 80px ${alpha(tokens.navy, 0.8)}, inset 0 1px 0 ${alpha(tokens.cyan, 0.1)}`,
        }}
      >
        <CardContent sx={{ p: 4 }}>
          {/* Logo */}
          <Box sx={{ textAlign: 'center', mb: 4 }}>
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 64,
                height: 64,
                borderRadius: '16px',
                background: `linear-gradient(135deg, ${alpha(tokens.cyan, 0.2)}, ${alpha(tokens.green, 0.1)})`,
                border: `1px solid ${alpha(tokens.cyan, 0.3)}`,
                mb: 2,
              }}
            >
              <NetworkCheck sx={{ fontSize: 32, color: tokens.cyan }} />
            </Box>
            <Typography variant="h4" fontWeight={700} sx={{ color: tokens.textPrimary }}>
              IPAM
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Система управления IP-адресами
            </Typography>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <TextField
              id="login-username"
              label="Имя пользователя"
              fullWidth
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              sx={{ mb: 2 }}
            />
            <TextField
              id="login-password"
              label="Пароль"
              type={showPassword ? 'text' : 'password'}
              fullWidth
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              sx={{ mb: 3 }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword((p) => !p)}
                      edge="end"
                      size="small"
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <Button
              id="login-submit"
              type="submit"
              variant="contained"
              fullWidth
              size="large"
              disabled={loading}
              sx={{ height: 48 }}
            >
              {loading ? (
                <CircularProgress size={22} sx={{ color: tokens.navy }} />
              ) : (
                'Войти в систему'
              )}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
