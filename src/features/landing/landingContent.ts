export interface LandingEntry {
  title: string;
  description: string;
}

export const STEPS: LandingEntry[] = [
  { title: 'Crea tu menú', description: 'Agrega tus platos con foto, precio y categoría, y elige los colores y la plantilla de tu marca.' },
  { title: 'Comparte tu QR o enlace', description: 'Coloca el código QR en las mesas o envía el enlace por WhatsApp y redes sociales.' },
  { title: 'Recibe pedidos o consultas al instante', description: 'Tus clientes llegan con el plato elegido: ven los precios y lo disponible hoy antes de hablar contigo.' },
];

export type BenefitId = 'realtime' | 'no-app' | 'mobile' | 'fast';

export const BENEFITS: (LandingEntry & { id: BenefitId })[] = [
  { id: 'realtime', title: 'Actualización en tiempo real', description: 'Cambia un precio o marca un plato agotado sin reimprimir la carta ni el QR.' },
  { id: 'no-app', title: 'Sin descargar apps', description: 'El menú se abre en el navegador al escanear el código.' },
  { id: 'mobile', title: 'Diseñado para móviles', description: 'Se lee cómodo en cualquier teléfono, con filtros por categoría.' },
  { id: 'fast', title: 'Carga rápida', description: 'Las fotos se comprimen al subirlas para que el menú abra sin esperas.' },
];
