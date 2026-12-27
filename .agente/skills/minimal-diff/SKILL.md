---
name: minimal-diff
description: Intervención mínima de código. Usar en cualquier corrección o funcionalidad para limitar el cambio a lo indispensable.
---

# Intervención mínima de código

1. Identifica la causa raíz antes de editar.
2. Modifica solo los archivos indispensables para el objetivo.
3. Conserva las firmas públicas de ViewModels y Views. Si hace falta un dato nuevo, añádelo como parámetro opcional al final.
4. Encapsula el cambio en la capa que le corresponde (servicios o repositorios para persistencia).
5. No refactorices, renombres ni formatees código ajeno al objetivo.
6. Revisa `git diff` al terminar: cada línea debe responder al objetivo.
