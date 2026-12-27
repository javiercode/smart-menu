import React, { useMemo } from 'react';
import { Box } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { MenuHeader } from '../../features/menu/components/MenuHeader';
import { MenuList } from '../../features/menu/components/MenuList';
import { createMenuTheme, getMenuTemplate } from '../../features/menu/templates/menuTemplates';
import type { MenuItem, MenuTemplateId } from '../../core/types';

export interface MenuPreviewProps {
  name: string;
  logoUrl: string;
  primaryColor: string;
  secondaryColor: string;
  template: MenuTemplateId;
}

const samplePhoto = (from: string, to: string): string =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="400" height="260" fill="url(#g)"/><circle cx="200" cy="130" r="85" fill="#fff" fill-opacity=".85"/><circle cx="200" cy="130" r="58" fill="${to}" fill-opacity=".6"/></svg>`
  )}`;

const SAMPLE_ITEMS: MenuItem[] = [
  { id: 's1', name: 'Ceviche Mixto', description: 'Pescado fresco, limón y ají.', price: 18, category: 'starter', available: true, imageUrl: samplePhoto('#ffd54f', '#7cb342') },
  { id: 's2', name: 'Causa Limeña', description: 'Papa amarilla y pollo.', price: 12, category: 'starter', available: true, imageUrl: samplePhoto('#ffe082', '#fb8c00') },
  { id: 's3', name: 'Lomo Saltado', description: 'Lomo, cebolla y tomate.', price: 25, category: 'main', available: true, imageUrl: samplePhoto('#bcaaa4', '#c62828') },
];
const SAMPLE_CATEGORIES: Record<string, string> = { starter: 'Entradas', main: 'Platos Fuertes' };

/** Renders the real menu components, so the preview always matches the public page. */
export const MenuPreview: React.FC<MenuPreviewProps> = ({ name, logoUrl, primaryColor, secondaryColor, template }) => {
  const theme = useMemo(
    () => createMenuTheme({ primaryColor, secondaryColor, template }),
    [primaryColor, secondaryColor, template]
  );

  return (
    <ThemeProvider theme={theme}>
      <Box
        className={`menu-template--${template}`}
        style={{ '--menu-primary': theme.palette.primary.main } as React.CSSProperties}
        sx={{ bgcolor: 'background.default', borderRadius: 4, overflow: 'hidden', textAlign: 'left' }}
      >
        <MenuHeader name={name || 'Tu Restaurante'} logoUrl={logoUrl || undefined} />
        <Box sx={{ px: 2, pb: 2 }}>
          <MenuList items={SAMPLE_ITEMS} categoryTranslations={SAMPLE_CATEGORIES} grouped={getMenuTemplate(template).grouped} />
        </Box>
      </Box>
    </ThemeProvider>
  );
};
