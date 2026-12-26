# Embudo de Proyectos

Página web que muestra el estatus de los proyectos de la compañía en forma de embudo.

- `proyectos.xlsx`: **los proyectos** (pestaña Proyectos: id, Folio, Nombre de Proyecto, Ciudad, Cliente, Etapa, Responsable, Notas/Comentarios, Fecha de Inicio, Fecha de Fin, Semaforo, Propia). "Etapa" es el anillo del embudo (si un Excel viejo trae "Estatus", también se acepta) y "Responsable" es el coordinador. "Propia" = SI (cuadrilla propia) o NO (partner); en la página se ve como casilla en la columna Cuadrilla. Las columnas Etapa y Responsable tienen listas desplegables (pestaña "Listas").
- Etapas válidas: No Iniciado, Iniciado, Por Confirmar, Concluido, Cerrado. Responsables: Angeles Sanchez, Fernanda Hernandez, Gabriela Cabezas, Joseph Huesca, POR ASIGNAR (un proyecto sin responsable cuenta como POR ASIGNAR). No importan mayúsculas ni acentos.
- `parametros.json`: etapas (en orden) y coordinadores. Se edita desde la página con el botón ⚙ Parámetros.
- `log/AAAA-MM.json`: log de cambios de cada mes (quién, equipo, sección, qué cambió y cuándo). La página lo escribe sola en cada guardado y se consulta en **Parámetros › Log de cambios**; el código está en `log-cambios.js`.
- `index.html`, `styles.css`: la página y su diseño.
- `biometricos/`: proyecto de instalaciones biométricas EUM (mapa de plantas, rutas de instalación, modelo y Excel). Se abre desde la opción **Biométricos** del menú lateral; sus pantallas salen del arreglo `BIOMETRICOS` de `index.html`. Las simulaciones de Rutas se comparten entre equipos en `biometricos/rutas/simulaciones.json`, que escribe la página sola (sin fichas de personal). El calendario de días de descanso se comparte igual, en `biometricos/rutas/descansos.json` (se crea con el primer cambio).
- `lib/xlsx.full.min.js`: librería (SheetJS) para leer archivos de Excel.

## Actualizar proyectos (desde la página)
1. Abre la página y haz clic en **⚙ Parámetros**.
2. **⬇ Exportar Excel** descarga los proyectos actuales. Ábrelo en Excel, haz tus cambios y guarda.
3. **⬆ Importar Excel**, elige tu archivo: el embudo se actualiza solo en tu pantalla.
4. Presiona **Guardar para todos** (pide la clave de GitHub). En 1 o 2 minutos todos ven los datos nuevos.

También se puede subir `proyectos.xlsx` a mano en GitHub (**Add file → Upload files**, con el mismo nombre).

## Pendiente
Conectar el Excel con Google Sheets o SharePoint para que se actualice solo (por decidir).
La versión con SharePoint + Power Automate quedó en el historial (commit be6ad74).
