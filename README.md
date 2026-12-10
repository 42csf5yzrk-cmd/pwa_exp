# Mis gastos

PWA sencilla para apuntar gastos personales. Los datos se guardan solo en el dispositivo (localStorage).

- Total del mes, desglose por categoría y evolución de los últimos seis meses
- Presupuesto mensual, general y por categoría, con avisos al 80 % y al pasarse
- Gastos fijos que se añaden solos cada mes
- Copia de seguridad en archivo, restaurar, exportar a CSV y deshacer al borrar
- Importar extractos bancarios (CSV o Excel, p. ej. ING) con vista previa, categorías automáticas y detección de duplicados
- Funciona sin conexión y se puede instalar en el móvil

## Créditos

El lector de Excel usa [SheetJS](https://sheetjs.com) (Apache-2.0), en `vendor/`; solo se carga al importar un archivo Excel.
