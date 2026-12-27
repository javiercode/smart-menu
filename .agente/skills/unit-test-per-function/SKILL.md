---
name: unit-test-per-function
description: Cobertura de pruebas unitarias. Usar al crear o modificar funciones, métodos o componentes.
---

# Una prueba unitaria por función

1. Cada función o método creado o modificado tiene al menos una prueba en Vitest (Happy-DOM), en `src/__tests__/`.
2. Cubre el caso correcto, los errores y los casos borde: archivos corruptos, fallo de red, permisos (RLS), Base64 heredado y valores ausentes.
3. Simula solo los límites externos: Firebase, Supabase, Canvas y red.
4. Happy-DOM no procesa imágenes ni calcula estilos: comprueba la compresión y el diseño en un navegador real.
5. Al finalizar, `npm run test` y `npm run build` deben pasar al 100%.
