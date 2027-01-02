# Gestor de actividad para TikTok

Gestiona **Me gusta, Compartidos y Favoritos** en la web de TikTok. Elige una categoría, comprueba tu cuenta y confirma la retirada automática o revisa los vídeos a mano. Los cambios se aplican a tu cuenta y pueden ser irreversibles.

<p align="center">
  <img src="docs/ventana.png" alt="Ventana de la extensión con el modo automático seleccionado" width="390">
</p>

## Versión 3.2.5

**Volver al menú** permite regresar desde el diagnóstico, la selección y los resultados en el mismo panel. **Comprobar conexión** usa la categoría elegida. En Compartidos y Favoritos muestra los primeros vídeos de la lista en modo de lectura. En Me gusta puedes comprobar el corazón del primer vídeo sin pulsarlo.

**Modo rápido para Me gusta** está marcado por defecto en Firefox y Chromium. Mantén la casilla marcada para trabajar sin abrir vídeos. Si hace falta, la extensión consulta tu perfil una vez para obtener el contexto de la sesión. Si el modo rápido no está disponible, se muestra el motivo. El reproductor solo se usa para los Me gusta si desmarcas la casilla antes de confirmar.

TikTok recibe una solicitud por Me gusta, con el intervalo que hayas elegido. La primera retirada se verifica por separado. Después se comprueban lotes de hasta 30 según los elementos disponibles en cada página. **Enviados** cuenta las solicitudes, **Por verificar** indica el tamaño del lote actual y **Retirados** solo aumenta al comprobar la lista. Una respuesta vacía por sí sola no acredita una retirada.

1. Inicia sesión en [TikTok](https://www.tiktok.com/) y abre la extensión desde esa pestaña. Sirven el inicio, el perfil o un vídeo. Si hay varias pestañas de TikTok en la ventana, activa la que quieres usar. Guarda cualquier trabajo antes de empezar.
2. Elige **Me gusta**, **Compartidos** (republicaciones propias) o **Favoritos** (vídeos guardados). Usa **Automático** para procesar la categoría tras una confirmación o **Manual** para elegir vídeos. Comprueba el usuario antes de confirmar.
3. Mantén abiertos el panel de la extensión y la pestaña de TikTok. Puedes quedarte en el panel durante la lectura y la retirada. La extensión puede navegar por esa misma pestaña. Evita cambiar la página o la cuenta durante el proceso.
4. Mientras se lee la lista, **Retirados** permanece en cero. **Detener** permite revisar y confirmar una selección parcial. Solo se cuentan los cambios verificados. El modo rápido vuelve a consultar la lista y comprueba qué identificadores desaparecieron. El modo de reproductor recarga el vídeo y comprueba su estado.

Para **Compartidos y Favoritos**, la extensión consulta directamente las páginas de la lista elegida. Si la primera página no se puede leer o llega vacía, intenta localizar la sección en tu perfil. La retirada utiliza el reproductor de cada vídeo. TikTok puede ocultar vídeos o cargar solo una parte. El resultado se refiere a los vídeos detectados. Quedan fuera las fotos, los mensajes privados, los enlaces enviados a terceros y los controles exclusivos de la aplicación móvil.

**Me gusta** corresponde a los corazones que tú diste en la sección **Perfil → Me gusta**. El contador al lado de tus seguidores indica los Me gusta recibidos y no cambia con esta acción. La extensión consulta tu lista por páginas. Si la primera consulta falla por conexión o tarda demasiado y no hay filtros, intenta leer la sección Me gusta del perfil. Solo esta categoría admite los filtros y excepciones.

**Favoritos → Revisar colecciones** recorre la sección Colecciones en modo de solo lectura y muestra los nombres y enlaces que expone TikTok. Si hay un contador, puedes comparar el número detectado con el total anunciado. La acción **Quitar de Favoritos** recorre Publicaciones. Un vídeo que retires de Favoritos también puede desaparecer de las colecciones donde lo guardaste. La extensión no borra colecciones ni publicaciones originales.

En **Compartidos**, el reproductor puede precargar el vídeo siguiente. La extensión abre el menú desplegable del vídeo visible y busca la opción explícita para deshacer la republicación. No elige destinatarios. Si la sección no aparece o TikTok pide una verificación, vuelve a comprobar el perfil antes de iniciar otro proceso.

## Instalación por navegador

Descarga el paquete de tu navegador desde la [última versión oficial](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/releases/latest). Compara el SHA-256 del archivo con `SHA256SUMS.txt`. Los archivos «Source code» son copias del repositorio.

| Navegador                                                                 | Paquete y compatibilidad                                                                                                      |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Chrome, Edge, Brave, Opera y Vivaldi de escritorio                        | `chromium.zip`. Requiere Chromium 106 o posterior y compatibilidad con Manifest V3. Pruebas automatizadas en Chromium.        |
| Firefox de escritorio                                                     | `firefox.zip`. Firefox 140 o posterior. ZIP temporal o XPI firmado para instalación permanente.                               |
| Firefox para Android                                                      | Manifiesto preparado desde Firefox 142. La distribución normal requiere un complemento firmado y compatible con Android.      |
| Chrome para Android y navegadores móviles sin extensiones web compatibles | No se puede cargar el ZIP en estas aplicaciones. La extensión actúa sobre la web de TikTok y no controla su aplicación móvil. |

### Navegadores basados en Chromium

1. Descomprime el ZIP en una carpeta que puedas conservar.
2. Abre el gestor de extensiones de tu navegador. En Chrome usa `chrome://extensions`, en Edge `edge://extensions`, en Brave `brave://extensions`, en Opera `opera://extensions` y en Vivaldi `vivaldi://extensions`.
3. Activa **Modo de desarrollador**, pulsa **Cargar descomprimida** y elige la carpeta con `manifest.json`. Fija el corazón a la barra del navegador.

### Firefox

**Instalación permanente** · Descarga el XPI indicado en la primera entrada del [catálogo firmado](firefox/updates.json) desde la [carpeta de Firefox](firefox/). Comprueba su [SHA-256](firefox/SHA256SUMS.txt). La versión del código puede ser posterior a la última firma disponible.

- **Escritorio**. Guarda el XPI sin descomprimirlo. En `about:addons`, abre el engranaje, elige **Instalar complemento desde archivo**, selecciona el XPI y comprueba el acceso a TikTok.
- **Android**. En Firefox 142 o posterior, guarda el XPI. En **Ajustes → Acerca de Firefox** toca el logotipo cinco veces. Vuelve a Ajustes y elige **Instalar extensión desde archivo** si está disponible. Comprueba el resultado en el navegador.
- **Prueba temporal de la 3.2.5 en escritorio**. En un perfil de prueba abre `about:debugging#/runtime/this-firefox`, pulsa **Cargar complemento temporal** y selecciona `tiktok-3.2.5-firefox.zip`. La carga temporal se pierde al reiniciar.
- **Actualizaciones**. La 3.0.0 necesita una primera actualización manual al nuevo XPI firmado. Desde la 3.2.0, Firefox podrá consultar [el catálogo de GitHub](firefox/updates.json) para las versiones firmadas posteriores. El ZIP de pruebas no sirve para una instalación permanente.

Después de actualizar, recarga la pestaña de TikTok antes de empezar. En móviles, el sistema puede suspender pestañas en segundo plano y TikTok puede mostrar una versión distinta de la web. Las pruebas en ordenador no garantizan la ejecución en un teléfono.

## Eliminar Me gusta automáticamente

1. Inicia sesión en [TikTok](https://www.tiktok.com/login) y abre la extensión.
2. Deja **Automático** seleccionado y **Filtrar por palabras** desactivado. Pulsa **Eliminar todos los Me gusta**.
3. Comprueba el nombre de la cuenta en el panel y confirma la eliminación. Puedes cancelar antes de que se consulte la lista.
4. Mantén abiertas tanto la pestaña del panel como la de TikTok. Primero se leen todas las páginas y se descartan los vídeos repetidos. Después se retiran los Me gusta uno a uno, sin volver a pedir confirmación.

> [!IMPORTANT]
> Se retiran los Me gusta de los vídeos que TikTok devuelve en esa lectura. Los vídeos siguen publicados. La extensión no puede deshacer la operación. Evita cambiar de cuenta hasta terminar y actualiza tu perfil para comprobar el resultado.

### Filtrar o seleccionar a mano

- **Filtrar por palabras** funciona en ambos modos. Se procesa un vídeo si su descripción incluye cualquiera de las palabras o frases separadas por comas. Se ignoran las mayúsculas. Se admiten tildes y emojis. Un filtro vacío bloquea el inicio.
- **Manual** muestra la lista antes de hacer cambios. Desmarca los vídeos que quieras conservar o desactiva **Seleccionar todo** y marca solo los que quieras quitar. La selección se mantiene al cambiar de página. Pulsa **Continuar**, revisa la cuenta y la cantidad y confirma.
- **Tiempos e informe** permite elegir un intervalo de 1 a 10 segundos o una lista de valores entre los que se elige al azar. Con un único valor, el intervalo es fijo. La pausa entre páginas admite de 0 a 120 segundos. El valor inicial es de un segundo. Las preferencias existentes se conservan.

### Filtros avanzados

Filtra por fecha de **publicación del vídeo** (ambos días incluidos, UTC), creadores o hashtags completos. TikTok no facilita aquí la fecha en que pulsaste el corazón. Separa opciones con comas. Basta una coincidencia por campo y deben coincidir todos los campos activos. En **Proteger** admite nombres con `@`, etiquetas con `#` e identificadores numéricos de vídeo. Las excepciones prevalecen. Si faltan los datos necesarios para comprobar un filtro o una protección, ese vídeo queda fuera. Los criterios se descartan al cerrar la ventana.

### Pausa, detención y resultados

**Pausar** espera antes de la siguiente operación.

**Detener durante la lectura** congela las páginas ya recibidas. Se excluyen duplicados, vídeos protegidos, elementos que no pasan los filtros y respuestas tardías. En Manual puedes desmarcar vídeos mientras se cargan. Si desactivas Seleccionar todo, los siguientes también llegarán desmarcados. En Automático las coincidencias se marcan solas.

- Comprueba la cuenta y la cantidad en el diálogo. **Quitar Me gusta** procesa únicamente esa selección. **Volver a la lista** permite corregirla y **Cancelar** termina sin cambios. Si la selección está vacía, el proceso termina directamente.
- Si no detienes el modo Automático, sigue vigente la confirmación inicial y los Me gusta se quitan al terminar la lectura completa.
- **Detener durante la retirada** cancela las operaciones siguientes y conserva el informe parcial. Una solicitud que TikTok ya haya recibido puede completarse. Si cierras o recargas el panel se pierde el informe y la extensión no reanuda el trabajo por sí sola.

El modo rápido reintenta las lecturas si falla la red o la lista tarda en actualizarse. Si cambia el orden, puede volver a consultarla desde el principio. Cuando un Me gusta sigue apareciendo, se registra como **Sin confirmar**. Un fallo aislado permite seguir con el siguiente. Al terminar un lote con tres o más resultados consecutivos sin confirmar, el proceso se pausa.

**Continuar con pendientes** aparece si quedan elementos por procesar después de esa pausa, de ciertos fallos de lectura o de tres incidencias consecutivas del reproductor. Revisa el motivo y el informe antes de continuar. El botón procesa solo lo que falta en esa sesión, incluso si desactivaste el historial. No repite los intentos inciertos. Un cambio de cuenta, una verificación de TikTok o un límite de solicitudes detienen el proceso.

**Omitidos** incluye los vídeos que ya no aparecen en la lista al verificar la selección y aquellos sin un control de retirada inequívoco en el reproductor. Si guardas el progreso, los omitidos siguen pendientes de revisión manual.

**Descargar informe** aparece al procesar el primer vídeo. El JSON contiene `removed`, `failed` y `skipped`. El CSV incluye `id`, `authorName`, `desc`, `url`, `reason` y `status`. Importa `id` como texto para conservar todos los dígitos. El motivo distingue el control ausente (`missing`), tapado (`covered`), inactivo (`inactive`), ambiguo (`ambiguous`) o sin estado fiable (`unknownState`). En modo rápido, `notListed` indica que el vídeo ya no aparecía antes del envío y `stillListed` que seguía presente después. El estado `failed` indica una interrupción o una operación sin confirmar.

| Si ocurre esto                                                    | Qué hacer                                                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| No aparece la cuenta correcta                                     | Cancela, verifica tu sesión en TikTok y vuelve a abrir la extensión.                             |
| La sesión cambia o se cierra la pestaña                           | Revisa la cuenta antes de iniciar otro proceso.                                                  |
| TikTok limita las solicitudes o devuelve una respuesta inesperada | Espera y revisa el resultado en TikTok. La extensión se detiene sin repetir escrituras.          |
| La lectura inicial queda incompleta                               | No se empieza a retirar ningún Me gusta de esa lista. Comprueba que TikTok muestra tu historial. |

### Reanudar una lista

Activa **Guardar progreso e historial en este dispositivo** en la confirmación. Si cierras el panel durante la retirada, abre **Historial → Revisar pendientes** con la misma cuenta. La extensión vuelve a leer la categoría guardada y ofrece solo los pendientes que todavía existen. Revisa la selección antes de confirmar. Al continuar se sustituye la cola anterior por la nueva selección. Una operación interrumpida en pleno envío nunca se reintenta automáticamente. Puedes guardar otra selección aunque haya listas pendientes. Las anteriores se mantienen por separado en Historial.

El tiempo estimado parte de las pausas configuradas y se ajusta al tiempo observado. La velocidad de TikTok y el tiempo que dejes la tarea en pausa pueden alargarlo.

### Actividad e informes

**Historial** resume los últimos 30 procesos guardados en este navegador y muestra las retiradas por categoría. Filtra por las últimas 168 o 720 horas o consulta todo el historial local. Las barras agrupan las retiradas confirmadas por día de inicio en UTC. Una reanudación abre otro proceso y puede incluir vídeos pendientes del anterior.

Exporta un CSV con una fila por proceso o un JSON con el desglose diario y el resumen. Ambos omiten identidades, enlaces y descripciones. El informe individual del panel sí contiene datos de los vídeos.

## Privacidad y compatibilidad

Proyecto independiente para cuentas propias. Usa funciones internas de la web de TikTok, que pueden cambiar o limitar el uso automatizado. Consulta las condiciones de la plataforma. **Comprobar conexión** consulta la lista elegida sin retirar nada. Si la primera página de Me gusta incluye un vídeo con enlace, pulsa **Comprobar el corazón del primer vídeo sin quitarlo**. La extensión lo abre en la misma pestaña de TikTok y comprueba el estado del botón. Si ves **Corazón activo detectado**, puedes empezar con una selección pequeña en Manual. La prueba de lectura no garantiza que TikTok acepte la retirada.

La extensión solo solicita `storage`, `scripting` y acceso a `https://www.tiktok.com/*`. No requiere claves de desarrollador, servidores propios ni bibliotecas externas en ejecución. [Política de privacidad](PRIVACY.md).

Idiomas disponibles según la configuración del navegador — español, alemán, francés, portugués de Brasil, turco, indonesio y malayo.

## Desarrollo y pruebas

Se recomienda Node.js 26 con npm, `zip`, `unzip` y geckodriver 0.37.1 en Linux. Instala las dependencias únicamente para desarrollo.

```sh
npm ci --ignore-scripts
npx playwright install --with-deps chromium firefox --no-shell
npm run format:check
npm audit --audit-level=low
npm test
npm run build
npm run test:browser
npm run test:firefox
npm run test:mobile
```

El empaquetado usa una lista explícita de archivos y genera una carpeta y un ZIP por familia en `dist/`.

Chromium prueba los controles, el teclado y la accesibilidad de la extensión instalada. Los recorridos de las tres categorías se prueban con respuestas simuladas en Chromium. Firefox instala temporalmente el ZIP y prueba la instalación permanente del último XPI firmado. La prueba móvil comprueba el ajuste de la plantilla en Chromium a 320, 375 y 430 píxeles. Para actualizar la captura de la ventana usa `SCREENSHOTS=1 npm run test:browser`.

### Validación en TikTok

La integración continua no inicia sesión ni realiza retiradas. Antes de publicar, instala el paquete, inicia sesión en tu cuenta de prueba y pulsa **Comprobar conexión**. Verifica la cuenta y comprueba que la lista sigue intacta. En **Manual**, desmarca todo y elige exclusivamente el elemento autorizado. Confirma la operación y comprueba el resultado al volver a cargar el perfil. Si TikTok pide una verificación o limita las solicitudes, detén la prueba. Nunca adjuntes credenciales ni datos de la cuenta al informe.

## Firma y actualizaciones de Firefox sin publicación en la tienda

La firma usa el canal **unlisted** de Mozilla. GitHub aloja los paquetes. La firma de Mozilla y las aprobaciones de las tiendas son procesos independientes.

1. El titular crea [credenciales de API de Mozilla](https://addons.mozilla.org/developers/addon/api/key/) y guarda el emisor y el secreto en [GitHub Actions Secrets](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/settings/secrets/actions) como `AMO_JWT_ISSUER` y `AMO_JWT_SECRET`. Nunca se incluyen en el código ni en el ZIP.
2. En [Actions → Extensión para navegadores](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/actions/workflows/ci.yml), ejecuta **Run workflow** en `main` si has configurado las claves después de subir el código. Los siguientes cambios en `main` lanzan el flujo automáticamente. Incrementa la versión en los manifiestos y el archivo de bloqueo para cada nueva firma.
3. Tras las pruebas de Chromium y Firefox, la tarea de firma envía la nueva versión a Mozilla sin listar. Si faltan claves, el resumen muestra una advertencia. Si Mozilla devuelve el XPI, el flujo compara los archivos, prueba su instalación permanente en Firefox y actualiza `firefox/` con el XPI, su SHA-256 y el catálogo. Una regla que impida escrituras en `main` puede impedir este último paso.
4. Si la revisión supera el tiempo de espera, vuelve a ejecutar el flujo cuando Mozilla apruebe la versión. El flujo recupera el XPI existente y lo comprueba antes de actualizar el catálogo. También puedes recuperar el XPI aprobado desde Mozilla manualmente. Para publicar una firma pendiente de la misma compilación, ejecuta `npm run build`, coloca únicamente ese XPI en `dist/signed/`, ejecuta `node tools/firefox-update.js`, `npx prettier --write firefox/updates.json`, `npm test` y `npm run test:firefox`. Sube juntos el XPI y los dos archivos de control de `firefox/` tras validar la instalación.

La versión 3.0.0 carece de `update_url`. Instala una vez el nuevo XPI firmado sobre la versión anterior. Firefox podrá comprobar las versiones posteriores en GitHub si están activadas las actualizaciones y el navegador las admite. Cada nueva versión necesita su propia firma, aunque el envío sea automático.

[Preparación de paquetes para revisión local](docs/tiendas.md). El flujo no publica en ninguna tienda.

## Licencia

[Licencia de uso](LICENSE) de Jose Alvarez para las aportaciones nuevas desde la v2.1.1. Consulta los permisos de uso de los paquetes oficiales en la licencia. El código publicado previamente bajo [MIT](LICENSE) mantiene sus permisos.
