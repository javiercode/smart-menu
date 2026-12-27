import { Link } from 'react-router-dom';
import { Box, Button, Container, Grid, Paper, Stack, Typography } from '@mui/material';
import { Bolt, PhoneIphone, PublishedWithChanges, QrCodeScanner, RestaurantMenu } from '@mui/icons-material';
import { ThemeProvider } from '@mui/material/styles';
import { Footer } from '../components/Footer';
import { MenuPreview } from '../components/BrandManager/MenuPreview';
import { DEMO_RESTAURANT_SLUG, ROUTES, getMenuPath } from '../core/routing/routes';
import { BENEFITS, STEPS, type BenefitId } from '../features/landing/landingContent';
import { createMenuTheme } from '../features/menu/templates/menuTemplates';

const COLORS = { primaryColor: '#9e0a0a', secondaryColor: '#b8860b' };
const theme = createMenuTheme(COLORS);
const demoPath = getMenuPath(DEMO_RESTAURANT_SLUG);

const BENEFIT_ICONS: Record<BenefitId, React.ReactNode> = {
  realtime: <PublishedWithChanges />,
  'no-app': <QrCodeScanner />,
  mobile: <PhoneIphone />,
  fast: <Bolt />,
};

export const LandingPage: React.FC = () => (
  <ThemeProvider theme={theme}>
    <Box sx={{ bgcolor: 'background.paper', color: 'text.primary', minHeight: '100vh' }}>
      <Container component="header" maxWidth="lg" sx={{ py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <RestaurantMenu color="primary" />
          <Typography sx={{ fontWeight: 700 }}>SmartMenu Pro</Typography>
        </Stack>
        <Button component={Link} to={ROUTES.admin} sx={{ textTransform: 'none', fontWeight: 600 }}>
          Iniciar sesión
        </Button>
      </Container>

      <main>
        <Box component="section" sx={{ bgcolor: '#fdf6e0', py: { xs: 6, md: 10 } }}>
          <Container maxWidth="lg">
            <Grid container spacing={6} sx={{ alignItems: 'center' }}>
              <Grid size={{ xs: 12, md: 7 }}>
                <Typography component="h1" sx={{ fontWeight: 800, fontSize: { xs: '2.25rem', md: '3.5rem' }, lineHeight: 1.1, letterSpacing: '-0.02em', textWrap: 'balance', mb: 2 }}>
                  El menú digital con QR para tu restaurante
                </Typography>
                <Typography sx={{ color: 'text.secondary', fontSize: '1.125rem', maxWidth: '34rem', mb: 4 }}>
                  Tus clientes escanean y ven los platos de hoy, con fotos y precios. Tú lo actualizas cuando quieras, desde cualquier dispositivo.
                </Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <Button component={Link} to={demoPath} variant="contained" size="large" sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}>
                    Ver menú demo
                  </Button>
                  <Button component={Link} to={ROUTES.admin} variant="outlined" size="large" sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}>
                    Acceder al panel
                  </Button>
                </Stack>
              </Grid>
              <Grid size={{ xs: 12, md: 5 }}>
                {/* Decorative: the real menu components inside a phone frame */}
                <Box aria-hidden inert sx={{ width: '100%', maxWidth: 300, height: 540, mx: 'auto', overflow: 'hidden', border: '10px solid #1e1e24', borderRadius: 6, bgcolor: '#1e1e24' }}>
                  <MenuPreview name="Tu Restaurante" logoUrl="" template="trattoria" {...COLORS} />
                </Box>
              </Grid>
            </Grid>
          </Container>
        </Box>

        <Container component="section" maxWidth="lg" sx={{ py: { xs: 6, md: 10 } }}>
          <Typography variant="h4" component="h2" sx={{ fontWeight: 700, mb: 4 }}>Cómo funciona</Typography>
          <Grid container spacing={4} component="ol" sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {STEPS.map(({ title, description }, index) => (
              <Grid key={title} component="li" size={{ xs: 12, md: 4 }}>
                <Typography color="primary" sx={{ fontWeight: 800, fontSize: '2.5rem', lineHeight: 1 }}>{index + 1}</Typography>
                <Typography variant="h6" component="h3" sx={{ fontWeight: 700, my: 1 }}>{title}</Typography>
                <Typography sx={{ color: 'text.secondary' }}>{description}</Typography>
              </Grid>
            ))}
          </Grid>
        </Container>

        <Box component="section" sx={{ bgcolor: 'background.default', py: { xs: 6, md: 10 } }}>
          <Container maxWidth="lg">
            <Typography variant="h4" component="h2" sx={{ fontWeight: 700, mb: 4 }}>Por qué usarlo</Typography>
            <Grid container spacing={3}>
              {BENEFITS.map(({ id, title, description }) => (
                <Grid key={id} size={{ xs: 12, sm: 6 }}>
                  <Paper variant="outlined" sx={{ p: 3, height: '100%', boxSizing: 'border-box', borderRadius: 3, display: 'flex', gap: 2 }}>
                    <Box sx={{ color: 'primary.main' }}>{BENEFIT_ICONS[id]}</Box>
                    <Box>
                      <Typography variant="h6" component="h3" sx={{ fontWeight: 700, lineHeight: 1.3, mb: 0.5 }}>{title}</Typography>
                      <Typography sx={{ color: 'text.secondary' }}>{description}</Typography>
                    </Box>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </Container>
        </Box>
      </main>

      <Footer demoPath={demoPath} />
    </Box>
  </ThemeProvider>
);
export default LandingPage;
