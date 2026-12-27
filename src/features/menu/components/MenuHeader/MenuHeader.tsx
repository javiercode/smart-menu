import React from 'react';
import { Avatar, Box, Container, Typography } from '@mui/material';
import { RestaurantMenu } from '@mui/icons-material';

export interface MenuHeaderProps {
  name: string;
  logoUrl?: string;
}

export const MenuHeader: React.FC<MenuHeaderProps> = ({ name, logoUrl }) => (
  <Box
    className="menu-header"
    sx={{
      background: ({ palette }) => `linear-gradient(135deg, ${palette.primary.main} 0%, ${palette.primary.dark} 100%)`,
      color: 'white',
      py: 6,
      textAlign: 'center',
      borderBottomLeftRadius: { xs: 24, md: 40 },
      borderBottomRightRadius: { xs: 24, md: 40 },
      boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
      mb: 6
    }}
  >
    <Container maxWidth="md" className="menu-header-content">
      {logoUrl ? (
        <Box component="img" src={logoUrl} alt="" className="menu-header-logo" sx={{ height: 80, mb: 2, borderRadius: '50%', border: '4px solid white', boxShadow: '0 4px 10px rgba(0,0,0,0.1)' }} />
      ) : (
        <Avatar className="menu-header-logo" sx={{ width: 80, height: 80, mx: 'auto', mb: 2, bgcolor: 'white', color: 'primary.main', border: '4px solid white' }}>
          <RestaurantMenu sx={{ fontSize: 40 }} />
        </Avatar>
      )}
      <Typography variant="h3" component="h1" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.5px' }}>
        {name}
      </Typography>
      <Typography variant="subtitle1" sx={{ opacity: 0.9, fontWeight: 300 }}>
        Menú Digital Interactivo en Tiempo Real
      </Typography>
    </Container>
  </Box>
);
