import { createTheme, type Theme } from '@mui/material/styles';
import type { MenuTemplateId, Restaurant } from '../../../core/types';
import './menuTemplates.css';

export interface MenuTemplate {
  id: MenuTemplateId;
  name: string;
  description: string;
  mode: 'light' | 'dark';
  background: string;
  headingFont?: string;
  /** Shows the dishes in one section per category instead of a single grid */
  grouped: boolean;
}

const BASE_FONT = '"Poppins", "Roboto", "Helvetica", "Arial", sans-serif';

export const MENU_TEMPLATES: MenuTemplate[] = [
  {
    id: 'clasica',
    name: 'Clásica',
    description: 'Cabecera curva y tarjetas en cuadrícula',
    mode: 'light',
    background: '#f4f6f8',
    grouped: false,
  },
  {
    id: 'nocturna',
    name: 'Nocturna',
    description: 'Fondo oscuro y carruseles por categoría',
    mode: 'dark',
    background: '#262626',
    grouped: true,
  },
  {
    id: 'cafe',
    name: 'Café',
    description: 'Portada con tarjeta y lista de platos',
    mode: 'light',
    background: '#ffffff',
    grouped: true,
  },
  {
    id: 'trattoria',
    name: 'Trattoria',
    description: 'Fondo crema, títulos serif y fotos grandes',
    mode: 'light',
    background: '#fdf6e0',
    headingFont: '"Playfair Display", Georgia, "Times New Roman", serif',
    grouped: true,
  },
];

/** Restaurants saved before templates existed, or with an unknown value, use the first one. */
export const getMenuTemplate = (id?: string): MenuTemplate =>
  MENU_TEMPLATES.find((template) => template.id === id) ?? MENU_TEMPLATES[0];

export const createMenuTheme = (
  brand?: Pick<Restaurant, 'primaryColor' | 'secondaryColor' | 'template'> | null
): Theme => {
  const template = getMenuTemplate(brand?.template);
  const heading = template.headingFont ? { fontFamily: template.headingFont } : {};
  return createTheme({
    palette: {
      mode: template.mode,
      primary: { main: brand?.primaryColor || '#1976d2' },
      secondary: { main: brand?.secondaryColor || '#dc004e' },
      background: { default: template.background },
    },
    typography: { fontFamily: BASE_FONT, h3: heading, h5: heading },
  });
};
