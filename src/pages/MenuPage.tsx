import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { useMenuViewModel } from '../features/menu/hooks/useMenuViewModel';
import { MenuContainer } from '../features/menu/components/MenuContainer';
import { MenuHeader } from '../features/menu/components/MenuHeader';
import { createMenuTheme, getMenuTemplate } from '../features/menu/templates/menuTemplates';
import { Footer } from '../components/Footer';

export const MenuPage: React.FC = () => {
  const { slug: restaurantId = '' } = useParams();

  const {
    restaurant,
  } = useMenuViewModel(restaurantId);

  // Dynamic Theme based on the white-label custom colors of the restaurant
  const dynamicTheme = useMemo(() => createMenuTheme(restaurant), [restaurant]);

  return (
    <ThemeProvider theme={dynamicTheme}>
      <Box
        className={`menu-template--${getMenuTemplate(restaurant?.template).id}`}
        style={{ '--menu-primary': dynamicTheme.palette.primary.main } as React.CSSProperties}
        sx={{ bgcolor: 'background.default', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}
      >
        {/* Main Content wrapper */}
        <Box sx={{ flexGrow: 1, pb: 8 }}>
          {/* Restaurant Brand Header */}
          <MenuHeader name={restaurant?.name || 'SmartMenu Pro'} logoUrl={restaurant?.logoUrl} />

          {/* Orchestrated Menu Container (Atomic subcomponents for dates, categories & cards) */}
          <MenuContainer restaurantSlug={restaurantId} />
        </Box>

        {/* Modular Corporate Footer */}
        <Footer restaurantName={restaurant?.name} />
      </Box>
    </ThemeProvider>
  );
};
export default MenuPage;
