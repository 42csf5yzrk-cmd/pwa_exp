# Mis gastos

PWA sencilla para apuntar gastos personales. Los datos se guardan solo en el dispositivo (localStorage).

- Inicio con el mes en curso, previsión de cierre comparada con un mes normal y gráfico de los últimos meses
- Movimientos con búsqueda en todos los meses, filtros y cambios en varios a la vez
- Análisis por mes y por año: categorías, comercios, ahorro y pagos que se repiten
- Gastos e ingresos, también fijos cada mes
- Presupuesto mensual, general y por categoría, con avisos al 80 % y al pasarse
- Copia de seguridad en archivo, restaurar, exportar a CSV y deshacer
- Importar uno o varios extractos bancarios (PDF del extracto integrado de ING, CSV o Excel) con vista previa agrupada, categorías automáticas y detección de duplicados
- Tema oscuro o claro, y botón para ocultar los importes
- Funciona sin conexión y se puede instalar en el móvil

## Pruebas

`node tests/app.test.js` abre la app en Chromium con datos inventados (necesita [Playwright](https://playwright.dev)).

## Créditos

Tipografía [Space Grotesk](https://github.com/floriankarsten/space-grotesk) (OFL) en `fonts/`.

Los lectores de Excel ([SheetJS](https://sheetjs.com)) y de PDF ([PDF.js](https://mozilla.github.io/pdf.js/)) están en `vendor/` (Apache-2.0) y solo se cargan al importar ese tipo de archivo.
