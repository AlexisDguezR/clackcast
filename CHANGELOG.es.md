# Historial de cambios

## v0.1.0 · 2026-12-17

Primera versión pública de **Clackcast** — un overlay ligero de teclado, mouse, controles y ritmo para streamers con enlaces en vivo para OBS.

- **App de escritorio y bandeja del sistema**: App Tauri de instancia única para macOS y Windows con instaladores DMG / NSIS personalizados (incluyendo verificación automática de Visual C++ Redistributable en Windows) y botón para añadir la fuente directamente a OBS por WebSocket.
- **Entradas y dispositivos**: Teclado global, mouse, controles de Xbox/PlayStation/Switch/genéricos, guitarras tipo Clone Hero / Rock Band (con modo zurdo, barra de rasgueo, whammy y asistente guiado de botones) y baterías.
- **Editor de overlay en vivo**:
  - Selector de diseños con vistas previas en vivo, modo **Record 30s** (crea tu diseño automáticamente manteniendo la alineación del teclado y agregando una silueta de mouse), e importar/exportar/eliminar diseños `.json`.
  - Guías magnéticas, barra de alineación y distribución, deshacer/rehacer (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`), selección por arrastre, caja de redimensionado múltiple y menú contextual con submenús.
  - Personalización global y por tecla de colores, opacidad, tamaño/forma, skins PNG/WebP personalizadas y estelas de teclas (dirección, velocidad, longitud, color y forma).
- **Probador de entradas (Input Tester)**: Probador integrado de teclado y controles con soporte para Mac/Windows, distribución latinoamericana y resaltado persistente hasta reiniciar.
