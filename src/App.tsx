import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';
import { MenuPage } from './pages/MenuPage';
import { AdminPage } from './pages/AdminPage';
import { ROUTES, getBasename, getMenuPath } from './core/routing/routes';

/** Links and QR codes already printed use /?r=slug: they must keep opening the menu. */
const HomeRoute: React.FC = () => {
  const [searchParams] = useSearchParams();
  const legacySlug = searchParams.get('r');
  return legacySlug ? <Navigate to={getMenuPath(legacySlug)} replace /> : <LandingPage />;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path={ROUTES.home} element={<HomeRoute />} />
    <Route path={ROUTES.menu} element={<MenuPage />} />
    <Route path={ROUTES.admin} element={<AdminPage />} />
    {/* Redirect any other path to landing page */}
    <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
  </Routes>
);

function App() {
  return (
    <BrowserRouter basename={getBasename()}>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
