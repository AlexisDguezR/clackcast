# Historial de cambios

## v0.1.9 · 2026-12-20

- **Verificación de la hoja de skin**: cada hoja trae un pequeño código blanco y negro junto al cuadro verde de abajo a la izquierda. Si subes una hoja hecha para otro acomodo (piezas de otro tamaño, ocultas o movidas por una actualización), Clackcast te pide descargar una nueva en lugar de poner las imágenes en las piezas equivocadas.

## v0.1.8 · 2026-12-20

- **Hoja de skin**: Look → **Hoja de skin** descarga un PNG con el cuerpo del control y cada pieza en su casilla (botones, sticks, gatillos, bumpers, cruceta). Píntala, súbela y cada pieza recibe su parte; las casillas vacías se quedan como estaban. Funciona con todos los controles con dibujo.
- **Lista para IAs de imágenes**: la hoja es 3:2, trae instrucciones escritas, marca dónde van las piezas sobre el cuerpo y tiene cuadros verdes en las esquinas para que una hoja que regresa con otro tamaño o movida se acomode sola. **Copiar prompt para IA** te da un prompt listo para Gemini, ChatGPT y otras.
- **Cruceta del Xbox en una sola pieza**: como la real, se inclina sobre su centro: el lado presionado se hunde y el contrario se levanta. Sube una sola **Imagen de la cruceta** redonda para toda la cruceta (clic en cualquier flecha).
- **Bumpers del Xbox**: LB y RB ahora son piezas curvas aparte sobre el borde del cuerpo, con la forma del control real.
- **Botón Compartir del Xbox**, gatillos y bumpers de PlayStation más grandes y touchpad del PS5 rediseñado.
- **Dibujo de mouse** en los layouts osu! y WASD: clic izquierdo, derecho, rueda y botones laterales.
- **Recorte de skins**: gira la imagen (deslizador, 0° y +90°). Las plantillas se guardan en tu carpeta de Descargas con un botón **Mostrar en Finder / Explorador**.

## Unreleased

- **Recorte con silueta para skins y PNGs en botones del control**: Se añadió un modal interactivo con el cutout del control o botón (mover, hacer zoom y recortar a la silueta) al subir skins personalizadas, y soporte de PNGs personalizados en botones, sticks y gatillos de los controles.
- **Overlay transparente en escritorio**: Se añadió una ventana flotante transparente y siempre visible (**Overlay en pantalla**) con arrastre libre, redimensionado y modo **Bloquear / Desbloquear** (click-through) desde el overlay, Ajustes o la bandeja del sistema.
- **Whammy y gatillos remapeables**: Los controles tipo barra/whammy ahora incluyen botón **Cambiar…** para asignarlos a un eje analógico o a cualquier tecla, botón del mouse o botón del control.

- **Mejoras del editor e interfaz**: Se corrigió el arrastre y la caja de selección en vista isométrica, se añadieron controles grupales de tamaño/color/forma/estelas con auto-espaciado sin traslapes, se organizaron los ajustes en secciones colapsables de una fila y se agregó un selector de Google Fonts con búsqueda más campo independiente de fuente personalizada.
- **Corrección de permisos en Linux**: Se corrigió el indicador de estado del teclado en Linux (`ok`) y el banner de permisos ahora muestra las instrucciones de `sudo usermod -aG input $USER` en Linux.

- **Actualizaciones automáticas**: Verificación automática al iniciar, botón **Buscar actualizaciones** en Ajustes y en la bandeja del sistema, e instalación y reinicio con un clic mediante lanzamientos firmados en GitHub (`latest.json`), además de licencia MIT.
- **Idioma Español / Inglés**: Traducción completa al español e inglés para Ajustes, Probador de entradas, menús contextuales de edición, descripciones de diseños integrados y menú de bandeja del sistema, con selector instantáneo `EN / ES` en el encabezado.
- **Windows Portable (`-portable.exe`)**: Se renombró el ejecutable independiente de Windows a `Clackcast_<versión>_x64-portable.exe` y se diferenciaron el instalador y la versión portable en las notas de lanzamiento.
- **Soporte para Linux (`.AppImage` y `.deb`)**: Captura global de teclado, mouse y rueda mediante `evdev` (compatible con X11 y Wayland) y compilación automática para Linux.
- **Corrección en macOS**: Se corrigió el enlazado de `libclang_rt.osx.a` al compilar el `.dmg` en modo release.

## v0.1.0 · 2026-12-17

Primera versión pública de **Clackcast** — un overlay ligero de teclado, mouse, controles y ritmo para streamers con enlaces en vivo para OBS.

- **App de escritorio y bandeja del sistema**: App Tauri de instancia única para macOS y Windows con instaladores DMG / NSIS personalizados (incluyendo verificación automática de Visual C++ Redistributable en Windows) y botón para añadir la fuente directamente a OBS por WebSocket.
- **Entradas y dispositivos**: Teclado global, mouse, controles de Xbox/PlayStation/Switch/genéricos, guitarras tipo Clone Hero / Rock Band (con modo zurdo, barra de rasgueo, whammy y asistente guiado de botones) y baterías.
- **Editor de overlay en vivo**:
  - Selector de diseños con vistas previas en vivo, modo **Record 30s** (crea tu diseño automáticamente manteniendo la alineación del teclado y agregando una silueta de mouse), e importar/exportar/eliminar diseños `.json`.
  - Guías magnéticas, barra de alineación y distribución, deshacer/rehacer (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`), selección por arrastre, caja de redimensionado múltiple y menú contextual con submenús.
  - Personalización global y por tecla de colores, opacidad, tamaño/forma, skins PNG/WebP personalizadas y estelas de teclas (dirección, velocidad, longitud, color y forma).
- **Probador de entradas (Input Tester)**: Probador integrado de teclado y controles con soporte para Mac/Windows, distribución latinoamericana y resaltado persistente hasta reiniciar.
