---
name: clean-code-solid
description: Buenas prácticas, SOLID, tipado estricto y manejo de secretos. Usar al escribir o revisar código.
---

# Código limpio y SOLID

1. **SRP:** una responsabilidad por módulo. Views presentan, ViewModels coordinan y los servicios acceden a datos.
2. **DIP:** Views y ViewModels dependen de interfaces, nunca del SDK de Supabase o Firebase.
3. **Tipado estricto:** sin `any`; interfaces explícitas para datos, errores y configuración.
4. **Errores visibles:** ningún fallback silencioso; informa la causa al usuario o en la consola.
5. **Secretos:** las variables `VITE_*` son públicas. Solo admiten claves `sb_publishable_...` o `anon`, nunca `sb_secret_...` ni `service_role`.
6. Las variables nuevas se declaran en `.env.example` y en `.github/workflows/deploy.yml`.
