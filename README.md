# Gestor de actividad para TikTok

Gestiona **Me gusta, Compartidos y Favoritos** en la web de TikTok. Elige una categoría, comprueba tu cuenta y confirma la retirada automática o revisa los vídeos a mano. Los cambios se aplican a tu cuenta y pueden ser irreversibles.

<p align="center">
  <img src="docs/ventana.png" alt="Ventana de la extensión con el modo automático seleccionado" width="390">
</p>

## Versión 3.2.0

1. Inicia sesión en `www.tiktok.com`. Elige **Me gusta**, **Compartidos** (republicaciones propias) o **Favoritos** (vídeos guardados).
2. Selecciona **Automático** para recorrer la sección tras una confirmación o **Manual** para elegir uno, varios o todos los vídeos detectados. Comprueba el usuario antes de confirmar. Cada categoría requiere una confirmación independiente.
3. Mantén el panel y el perfil abiertos. Puedes pausar o detener el proceso. Si detienes la lectura, podrás confirmar solo lo seleccionado. Activa **Guardar progreso e historial** al confirmar si quieres poder revisar los pendientes más tarde.
4. Recarga el perfil y verifica el resultado. Una cuadrícula que deja de cargar puede contener solo parte de la actividad. El éxito del proceso se refiere a los vídeos detectados.

**Compartidos y Favoritos** se leen desplazando la cuadrícula del perfil propio. Tras varias lecturas estables al final de la cuadrícula, se procesa cada vídeo en pestañas temporales. Antes de quitarlo se exige una acción explícita compatible y la misma cuenta. Una segunda apertura verifica el estado inverso. La extensión se detiene si no puede verificarlo. Los controles que TikTok solo muestra en la aplicación, las fotos, los mensajes privados y los enlaces enviados a terceros quedan fuera.

**Me gusta** mantiene la paginación y los filtros de palabras, creadores y fechas. Si TikTok omite la confirmación del cambio, el gestor comprueba el identificador y el estado del vídeo mediante una nueva lectura. Los filtros y excepciones se aplican exclusivamente a Me gusta.

## Más acciones para vídeos ya abiertos y colecciones

1. Abre tu perfil en la **web de TikTok**. Entra en Compartidos (dos flechas), Favoritos o una colección. Desplázate para cargar los vídeos que quieres revisar y deja la pestaña abierta.
2. En la misma ventana, abre **Más acciones**, elige la sección correspondiente y pulsa **Revisar pestañas**. Los vídeos que TikTok todavía no ha cargado o que solo aparecen en la aplicación móvil pueden faltar.
3. En **Vídeos para revisar**, abre el enlace de cada vídeo que te interese. «Sin verificar» indica que no se pudo identificar la sección o la acción. Comprueba el vídeo, abre su menú si hace falta y vuelve a pulsar **Revisar pestañas**. Cada revisión borra la selección anterior.
4. Solo aparecen casillas para vídeos individuales con un control de retirada explícito, visible y sin ambigüedad. En **Compartidos**, la operación es **Deshacer republicación**. Nunca se pulsa el botón genérico de compartir. Comprueba la cuenta y los identificadores antes de confirmar.
5. La revisión caduca a los cinco minutos. Tras cada acción, el gestor comprueba que el control inverso permanezca visible seis segundos. Si no puede comprobarlo, detiene la cola. Recarga el perfil para verificar el resultado antes de repetir. La compatibilidad con el sitio real depende de la interfaz de TikTok.

| Acción          | Alcance                                                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Me gusta        | Lista completa disponible, filtros o selección manual. Puede guardar el progreso.                                           |
| Favoritos       | Retirar vídeos guardados cuando se identifique el botón explícito. No abarca sonidos ni efectos.                            |
| Republicaciones | Deshacer una republicación propia. No se retiran mensajes, enlaces compartidos fuera de TikTok ni publicaciones originales. |
| Colecciones     | Quitar vídeos de una colección si aparece esa acción concreta. No se borran colecciones completas.                          |

Los filtros y el historial de Me gusta no se aplican a **Más acciones**. El gestor lee enlaces de la cuadrícula cargada y controles en vídeos abiertos. No consulta conversaciones.

## Instalación por navegador

Descarga el ZIP de tu navegador desde la [última versión oficial](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/releases/latest). Compara el SHA-256 del ZIP con `SHA256SUMS.txt`. Los archivos «Source code» son copias del repositorio.

| Navegador                                                                 | Paquete y compatibilidad                                                                                                      |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Chrome, Edge, Brave, Opera y Vivaldi de escritorio                        | `chromium.zip`. Requiere Chromium 106 o posterior y compatibilidad con Manifest V3. Pruebas automatizadas en Chromium.        |
| Firefox de escritorio                                                     | `firefox.zip`. Firefox 140 o posterior. ZIP temporal o XPI firmado para instalación permanente.                               |
| Firefox para Android                                                      | Manifiesto preparado desde Firefox 142. La distribución normal requiere un complemento firmado y compatible con Android.      |
| Safari en Mac, iPhone y iPad                                              | `Safari-Xcode`. Proyecto para compilar y firmar en un Mac con Xcode. Se recomienda Safari 18.4 o posterior.                   |
| Chrome para Android y navegadores móviles sin extensiones web compatibles | No se puede cargar el ZIP en estas aplicaciones. La extensión actúa sobre la web de TikTok y no controla su aplicación móvil. |

### Navegadores basados en Chromium

1. Descomprime el ZIP en una carpeta que puedas conservar.
2. Abre el gestor de extensiones de tu navegador. En Chrome usa `chrome://extensions`, en Edge `edge://extensions`, en Brave `brave://extensions`, en Opera `opera://extensions` y en Vivaldi `vivaldi://extensions`.
3. Activa **Modo de desarrollador**, pulsa **Cargar descomprimida** y elige la carpeta con `manifest.json`. Fija el corazón a la barra del navegador.

### Firefox

**Instalación permanente** · Descarga el XPI indicado en la primera entrada del [catálogo firmado](firefox/updates.json) desde la [carpeta de Firefox](firefox/). Comprueba su [SHA-256](firefox/SHA256SUMS.txt). La versión del código puede ser posterior a la última firma disponible.

- **Escritorio**. Guarda el XPI sin descomprimirlo. En `about:addons`, abre el engranaje, elige **Instalar complemento desde archivo**, selecciona el XPI y comprueba el acceso a TikTok.
- **Android**. En Firefox 142 o posterior, guarda el XPI. En **Ajustes → Acerca de Firefox** toca el logotipo cinco veces. Vuelve a Ajustes y elige **Instalar extensión desde archivo** si está disponible. Comprueba el resultado en el navegador.
- **Prueba temporal de la 3.2.0 en escritorio**. En un perfil de prueba abre `about:debugging#/runtime/this-firefox`, pulsa **Cargar complemento temporal** y selecciona `tiktok-3.2.0-firefox.zip`. La carga temporal se pierde al reiniciar.
- **Actualizaciones**. La 3.0.0 necesita una primera actualización manual al nuevo XPI firmado. Desde la 3.2.0, Firefox podrá consultar [el catálogo de GitHub](firefox/updates.json) para las versiones firmadas posteriores. El ZIP de pruebas no sirve para una instalación permanente.

### Safari

Descomprime el proyecto de Xcode en el Mac, abre el archivo `.xcodeproj` y selecciona tu equipo de firma para la aplicación y su extensión. Elige el destino macOS o iOS y ejecuta la aplicación. Activa la extensión en los ajustes de Safari y permite el acceso a `www.tiktok.com`. Un ZIP de Chromium o Firefox no se instala directamente en Safari.

En cualquier navegador, cierra las pestañas de TikTok abiertas con versiones anteriores antes de empezar. En móviles, el sistema puede suspender pestañas en segundo plano y TikTok puede mostrar una versión distinta de la web. Las pruebas en ordenador no garantizan la ejecución en un teléfono.

## Eliminar Me gusta automáticamente

1. Inicia sesión en [TikTok](https://www.tiktok.com/login) y abre la extensión.
2. Deja **Automático** seleccionado y **Filtrar por palabras** desactivado. Pulsa **Eliminar todos los Me gusta**.
3. Comprueba el nombre de la cuenta en el panel y confirma la eliminación. Puedes cancelar antes de que se consulte la lista.
4. Mantén abiertas tanto la pestaña del panel como la del perfil. Primero se leen todas las páginas y se descartan los vídeos repetidos. Después se retiran los Me gusta uno a uno, sin volver a pedir confirmación.

> [!IMPORTANT]
> Se retiran los Me gusta de los vídeos que TikTok devuelve en esa lectura. Los vídeos siguen publicados. La extensión no puede deshacer la operación. Evita cambiar de cuenta hasta terminar y actualiza tu perfil para comprobar el resultado.

### Filtrar o seleccionar a mano

- **Filtrar por palabras** funciona en ambos modos. Se procesa un vídeo si su descripción incluye cualquiera de las palabras o frases separadas por comas. Se ignoran las mayúsculas. Se admiten tildes y emojis. Un filtro vacío bloquea el inicio.
- **Manual** muestra la lista antes de hacer cambios. Desmarca los vídeos que quieras conservar o desactiva **Seleccionar todo** y marca solo los que quieras quitar. La selección se mantiene al cambiar de página. Pulsa **Continuar**, revisa la cuenta y la cantidad y confirma.
- **Tiempos e informe** permite elegir un intervalo de 1 a 10 segundos o una lista de valores entre los que se elige al azar. Con un único valor, el intervalo es fijo. La pausa entre páginas admite de 0 a 120 segundos.

### Filtros avanzados

Filtra por fecha de **publicación del vídeo** (ambos días incluidos, UTC), creadores o hashtags completos. TikTok no facilita aquí la fecha en que pulsaste el corazón. Separa opciones con comas. Basta una coincidencia por campo y deben coincidir todos los campos activos. En **Proteger** admite nombres con `@`, etiquetas con `#` e identificadores numéricos de vídeo. Las excepciones prevalecen. Si faltan los datos necesarios para comprobar un filtro o una protección, ese vídeo queda fuera. Los criterios se descartan al cerrar la ventana.

### Pausa, detención y resultados

**Pausar** espera antes de la siguiente operación.

**Detener durante la lectura** congela las páginas ya recibidas. Se excluyen duplicados, vídeos protegidos, elementos que no pasan los filtros y respuestas tardías. En Manual puedes desmarcar vídeos mientras se cargan. Si desactivas Seleccionar todo, los siguientes también llegarán desmarcados. En Automático las coincidencias se marcan solas.

- Comprueba la cuenta y la cantidad en el diálogo. **Quitar Me gusta** procesa únicamente esa selección. **Volver a la lista** permite corregirla y **Cancelar** termina sin cambios. Si la selección está vacía, el proceso termina directamente.
- Si no detienes el modo Automático, sigue vigente la confirmación inicial y los Me gusta se quitan al terminar la lectura completa.
- **Detener durante la retirada** cancela las operaciones siguientes y conserva el informe parcial. Una solicitud que TikTok ya haya recibido puede completarse. Si cierras o recargas el panel se pierde el informe y la extensión no reanuda el trabajo por sí sola.

**Descargar informe** aparece al procesar el primer vídeo. El JSON contiene `removed` y `failed`. El CSV incluye `id`, `authorName`, `desc`, `url` y `status`. El estado `failed` indica que la operación quedó sin confirmar. Comprueba ese vídeo en TikTok antes de repetir. Para conservar los identificadores largos en una hoja de cálculo importa la columna `id` como texto.

| Si ocurre esto                                                    | Qué hacer                                                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| No aparece la cuenta correcta                                     | Cancela, verifica tu sesión en TikTok y vuelve a abrir la extensión.                             |
| La sesión cambia o se cierra la pestaña                           | Revisa la cuenta antes de iniciar otro proceso.                                                  |
| TikTok limita las solicitudes o devuelve una respuesta inesperada | Espera y revisa el resultado en TikTok. La extensión se detiene sin repetir escrituras.          |
| La lista queda incompleta                                         | No se empieza a retirar ningún Me gusta de esa lista. Comprueba que TikTok muestra tu historial. |

### Reanudar una lista

Activa **Guardar progreso e historial en este dispositivo** en la confirmación. Si cierras el panel durante la retirada, abre **Historial → Revisar pendientes** con la misma cuenta. La extensión vuelve a leer la categoría guardada y ofrece solo los pendientes que todavía existen. Revisa la selección antes de confirmar. Al continuar se sustituye la cola anterior por la nueva selección. Una operación interrumpida en pleno envío nunca se reintenta automáticamente. Si no queda nada pendiente, usa **Borrar datos locales** antes de guardar otra lista.

El tiempo estimado refleja las pausas configuradas. La velocidad de TikTok y el tiempo que dejes la tarea en pausa pueden alargarlo.

### Actividad e informes

**Historial** resume los últimos 30 procesos guardados en este navegador y muestra las retiradas por categoría. Filtra por las últimas 168 o 720 horas o consulta todo el historial local. Las barras agrupan las retiradas confirmadas por día de inicio en UTC. Una reanudación abre otro proceso y puede incluir vídeos pendientes del anterior.

Exporta un CSV con una fila por proceso o un JSON con el desglose diario y el resumen. Ambos omiten identidades, enlaces y descripciones. El informe individual del panel sí contiene datos de los vídeos.

## Privacidad y compatibilidad

Proyecto independiente para cuentas propias. Usa funciones internas de la web de TikTok, que pueden cambiar o limitar el uso automatizado. Consulta las condiciones de la plataforma. La comprobación de conexión lee la primera página sin retirar nada. Si falla, revisa tu sesión y el acceso al sitio antes de seguir.

La extensión solo solicita `storage`, `scripting` y acceso a `https://www.tiktok.com/*`. No requiere claves de desarrollador, servidores propios ni bibliotecas externas en ejecución. [Política de privacidad](PRIVACY.md).

Idiomas disponibles según la configuración del navegador — español, alemán, francés, portugués de Brasil, turco, indonesio y malayo.

## Desarrollo y pruebas

Se recomienda Node.js 26 con npm, `zip`, `unzip` y geckodriver 0.37.1 en Linux. Instala las dependencias únicamente para desarrollo.

```sh
npm ci --ignore-scripts
npx playwright install --with-deps chromium firefox webkit --no-shell
npm run format:check
npm audit --audit-level=low
npm test
npm run build
npm run test:browser
npm run test:firefox
npm run test:webkit
```

El empaquetado usa una lista explícita de archivos y genera una carpeta y un ZIP por familia en `dist/`. En un Mac con Xcode, ejecuta `bash tools/safari.sh` después de la compilación para generar el proyecto de Safari y compilar los destinos sin firma.

Chromium prueba los controles, el teclado y la accesibilidad de la extensión instalada. Firefox instala temporalmente el ZIP. WebKit comprueba el ajuste de las plantillas móviles y Xcode compila los destinos de Apple. Para actualizar la captura de la ventana usa `SCREENSHOTS=1 npm run test:browser`.

### Validación en TikTok

La integración continua no inicia sesión ni realiza retiradas. Antes de publicar, instala el paquete, inicia sesión en tu cuenta de prueba y pulsa **Comprobar conexión**. Verifica la cuenta y comprueba que la lista sigue intacta. En **Manual**, desmarca todo y elige exclusivamente el elemento autorizado. Confirma la operación y comprueba el resultado al volver a cargar el perfil. Si TikTok pide una verificación o limita las solicitudes, detén la prueba. Nunca adjuntes credenciales ni datos de la cuenta al informe.

## Firma y actualizaciones de Firefox sin publicación en la tienda

La firma usa el canal **unlisted** de Mozilla. GitHub aloja los paquetes. La firma de Mozilla y las aprobaciones de las tiendas son procesos independientes.

1. El titular crea [credenciales de API de Mozilla](https://addons.mozilla.org/developers/addon/api/key/) y guarda el emisor y el secreto en [GitHub Actions Secrets](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/settings/secrets/actions) como `AMO_JWT_ISSUER` y `AMO_JWT_SECRET`. Nunca se incluyen en el código ni en el ZIP.
2. En [Actions → Extensión para navegadores](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/actions/workflows/ci.yml), ejecuta **Run workflow** en `main` si has configurado las claves después de subir el código. Los siguientes cambios en `main` lanzan el flujo automáticamente. Incrementa la versión en los manifiestos y el archivo de bloqueo para cada nueva firma.
3. Tras las pruebas y la compilación de Apple, la tarea de firma envía la nueva versión a Mozilla sin listar. Si faltan claves, el resumen muestra una advertencia. Si Mozilla devuelve el XPI, el flujo compara los archivos, prueba su instalación permanente en Firefox y actualiza `firefox/` con el XPI, su SHA-256 y el catálogo. Una regla que impida escrituras en `main` puede impedir este último paso.
4. Si la revisión supera el tiempo de espera o el envío ya existe, recupera el XPI aprobado desde Mozilla. Para publicar una firma pendiente de la misma compilación, ejecuta `npm run build`, coloca únicamente ese XPI en `dist/signed/`, ejecuta `node tools/firefox-update.js`, `npx prettier --write firefox/updates.json`, `npm test` y `npm run test:firefox`. Sube juntos el XPI y los dos archivos de control de `firefox/` tras validar la instalación.

La versión 3.0.0 carece de `update_url`. Instala una vez el nuevo XPI firmado sobre la versión anterior. Firefox podrá comprobar las versiones posteriores en GitHub si están activadas las actualizaciones y el navegador las admite. Cada nueva versión necesita su propia firma, aunque el envío sea automático.

[Preparación de paquetes para revisión local](docs/tiendas.md). El flujo no publica en ninguna tienda.

## Licencia

[Licencia de uso](LICENSE) de Jose Alvarez para las aportaciones nuevas desde la v2.1.1. Consulta los permisos de uso de los paquetes oficiales en la licencia. El código publicado previamente bajo [MIT](LICENSE-MIT) mantiene sus permisos.
