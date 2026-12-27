import React from 'react';
import { Box, Grid, Typography } from '@mui/material';
import { MenuItem } from '../MenuItem';
import type { MenuItem as MenuItemType } from '../../../../core/types';

export interface MenuListProps {
  items: MenuItemType[];
  categoryTranslations: Record<string, string>;
  /** One section per category, for templates that need it */
  grouped?: boolean;
}

const CATEGORY_ORDER: MenuItemType['category'][] = ['starter', 'main', 'dessert', 'drink', 'other'];

export const MenuList: React.FC<MenuListProps> = ({ items, categoryTranslations, grouped = false }) => {
  if (grouped) {
    return (
      <>
        {CATEGORY_ORDER.map((category) => {
          const dishes = items.filter((item) => item.category === category);
          if (dishes.length === 0) return null;
          const label = categoryTranslations[category] || 'Otros';
          return (
            <Box component="section" className="menu-section" key={category}>
              <Typography variant="h5" component="h2" className="menu-section-title" sx={{ color: 'text.primary', fontWeight: 700, mb: 2 }}>
                {label}
              </Typography>
              <Box className="menu-section-items">
                {dishes.map((item) => (
                  <Box key={item.id}>
                    <MenuItem item={item} categoryLabel={label} />
                  </Box>
                ))}
              </Box>
            </Box>
          );
        })}
      </>
    );
  }

  return (
    <Grid container spacing={3}>
      {items.map((item) => (
        <Grid size={{ xs: 12, sm: 6 }} key={item.id}>
          <MenuItem item={item} categoryLabel={categoryTranslations[item.category] || 'Otros'} />
        </Grid>
      ))}
    </Grid>
  );
};
