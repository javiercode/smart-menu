import React from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { MENU_TEMPLATES } from '../../features/menu/templates/menuTemplates';
import type { MenuTemplateId } from '../../core/types';

export interface TemplateSelectorProps {
  value: MenuTemplateId;
  onChange: (template: MenuTemplateId) => void;
}

export const TemplateSelector: React.FC<TemplateSelectorProps> = ({ value, onChange }) => (
  <Box>
    <Typography variant="subtitle2" id="template-selector-label" sx={{ fontWeight: 'bold', mb: 0.5 }}>
      Plantilla del Menú
    </Typography>
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
      Elige el diseño que verán tus clientes. Se combina con tu paleta de colores.
    </Typography>
    <Box
      role="radiogroup"
      aria-labelledby="template-selector-label"
      sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}
    >
      {MENU_TEMPLATES.map((template) => {
        const selected = template.id === value;
        return (
          <ButtonBase
            key={template.id}
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(template.id)}
            sx={{
              p: 1.5,
              display: 'block',
              textAlign: 'left',
              borderRadius: 3,
              border: '2px solid',
              borderColor: selected ? 'primary.main' : 'divider',
              bgcolor: template.background,
              color: template.mode === 'dark' ? '#fff' : '#2b2b2b',
            }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 'bold', fontFamily: template.headingFont }}>
              {template.name}
            </Typography>
            <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.3, opacity: 0.8 }}>
              {template.description}
            </Typography>
          </ButtonBase>
        );
      })}
    </Box>
  </Box>
);
