# Mis gastos

PWA sencilla para apuntar gastos personales. Los datos se guardan solo en el dispositivo (localStorage).

- Total del mes, desglose por categoría y evolución de los últimos seis meses
- Presupuesto mensual, general y por categoría, con avisos al 80 % y al pasarse
- Gastos fijos que se añaden solos cada mes
- Copia de seguridad en archivo, restaurar, exportar a CSV y deshacer al borrar
- Importar extractos bancarios (PDF del extracto integrado de ING, CSV o Excel) con vista previa, categorías automáticas y detección de duplicados
- Funciona sin conexión y se puede instalar en el móvil

## Créditos

Los lectores de Excel ([SheetJS](https://sheetjs.com)) y de PDF ([PDF.js](https://mozilla.github.io/pdf.js/)) están en `vendor/` (Apache-2.0) y solo se cargan al importar ese tipo de archivo.
