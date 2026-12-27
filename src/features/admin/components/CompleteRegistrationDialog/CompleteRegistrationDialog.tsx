import React, { useState } from 'react';
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';

export interface CompleteRegistrationDialogProps {
  email: string;
  loading: boolean;
  error: string | null;
  onSubmit: (restaurantName: string, inviteCode: string) => Promise<void>;
  onLogout: () => void;
}

/** Blocks the panel until the signed-in account has a restaurant. The only way out is logging out. */
export const CompleteRegistrationDialog: React.FC<CompleteRegistrationDialogProps> = ({ email, loading, error, onSubmit, onLogout }) => {
  const [restaurantName, setRestaurantName] = useState<string>('');
  const [inviteCode, setInviteCode] = useState<string>('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onSubmit(restaurantName.trim(), inviteCode.trim());
  };

  return (
    <Dialog open maxWidth="xs" fullWidth aria-labelledby="complete-registration-title">
      <form onSubmit={handleSubmit}>
        <DialogTitle id="complete-registration-title" sx={{ fontWeight: 'bold' }}>Completa tu registro</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2.5 }}>
            La cuenta {email} todavía no tiene un restaurante. Regístralo para entrar al panel.
          </Typography>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Nombre del Restaurante"
              name="restaurantName"
              required
              fullWidth
              autoFocus
              value={restaurantName}
              onChange={(e) => setRestaurantName(e.target.value)}
            />
            <TextField
              label="Código de Invitación B2B"
              name="inviteCode"
              required
              fullWidth
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              helperText="Si tu registro anterior no terminó, usa el mismo código."
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={onLogout} disabled={loading} color="inherit" sx={{ textTransform: 'none' }}>Cerrar sesión</Button>
          <Button type="submit" variant="contained" disabled={loading} sx={{ textTransform: 'none', fontWeight: 'bold' }}>
            {loading ? <CircularProgress size={24} /> : 'Registrar restaurante'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};
