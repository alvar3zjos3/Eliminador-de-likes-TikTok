# Gestor de actividad para TikTok

Extensión para navegadores de escritorio que permite **quitar automáticamente todos tus Me gusta**. Confirma la cuenta una vez y deja que la extensión recorra las páginas y procese cada vídeo. También puedes filtrar por palabras o elegir los vídeos a mano.

<p align="center">
  <img src="docs/ventana.png" alt="Ventana de la extensión con el modo automático seleccionado" width="390">
</p>

## Guardados, republicaciones y colecciones

En **Más acciones** puedes revisar varios vídeos abiertos en la misma ventana. Es una función experimental que depende de los controles visibles en la web de TikTok. La validación en una cuenta real está pendiente.

1. Abre en pestañas independientes los vídeos que quieres revisar. Deben tener una dirección de vídeo individual. Si la acción está en un menú, ábrelo.
2. En la extensión elige **Más acciones** y, después, **Quitar de Favoritos**, **Deshacer republicación** o **Quitar de la colección**.
3. Pulsa **Revisar pestañas**. Marca solo los vídeos deseados. Comprueba los identificadores y la cuenta antes de confirmar. La extensión procesa la selección en orden y se detiene si no puede comprobar el cambio de control. Una revisión caduca a los cinco minutos. El gestor exige que el control inverso permanezca visible al menos seis segundos. «Cambio visible» describe lo observado en pantalla. Comprueba en el perfil que TikTok haya conservado la acción.
4. Si TikTok pide otra confirmación, comprueba el estado en la pestaña correspondiente. Recarga el vídeo para comprobar que se guardó el cambio. Si la opción no aparece en la web, gestiona esa acción en la aplicación de TikTok.

| Acción          | Alcance                                                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Me gusta        | Lista completa disponible, filtros o selección manual. Puede guardar el progreso.                                           |
| Favoritos       | Retirar vídeos guardados cuando se identifique el botón explícito. No abarca sonidos ni efectos.                            |
| Republicaciones | Deshacer una republicación propia. No se retiran mensajes, enlaces compartidos fuera de TikTok ni publicaciones originales. |
| Colecciones     | Quitar vídeos de una colección si aparece esa acción concreta. No se borran colecciones completas.                          |

Los filtros y el historial de Me gusta no se aplican a **Más acciones**. Este panel solo revisa los vídeos abiertos, sin importar listas privadas completas.

## Instalación por navegador

Descarga el ZIP de tu navegador desde la [última versión oficial](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/releases/latest). Compara su SHA-256 con `SHA256SUMS.txt`. Los archivos «Source code» son copias del repositorio.

| Navegador                                                                 | Paquete y compatibilidad                                                                                                      |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Chrome, Edge, Brave, Opera y Vivaldi de escritorio                        | `chromium.zip`. Requiere Chromium 106 o posterior y compatibilidad con Manifest V3. Pruebas automatizadas en Chromium.        |
| Firefox de escritorio                                                     | `firefox.zip`. Firefox 140 o posterior. Instalación temporal para pruebas.                                                    |
| Firefox para Android                                                      | Manifiesto preparado desde Firefox 142. La distribución normal requiere un complemento firmado y compatible con Android.      |
| Safari en Mac, iPhone y iPad                                              | `Safari-Xcode`. Proyecto para compilar y firmar en un Mac con Xcode. Se recomienda Safari 18.4 o posterior.                   |
| Chrome para Android y navegadores móviles sin extensiones web compatibles | No se puede cargar el ZIP en estas aplicaciones. La extensión actúa sobre la web de TikTok y no controla su aplicación móvil. |

### Navegadores basados en Chromium

1. Descomprime el ZIP en una carpeta que puedas conservar.
2. Abre el gestor de extensiones de tu navegador. En Chrome usa `chrome://extensions`, en Edge `edge://extensions`, en Brave `brave://extensions`, en Opera `opera://extensions` y en Vivaldi `vivaldi://extensions`.
3. Activa **Modo de desarrollador**, pulsa **Cargar descomprimida** y elige la carpeta con `manifest.json`. Fija el corazón a la barra del navegador.

### Firefox

1. Abre `about:debugging#/runtime/this-firefox` y pulsa **Cargar complemento temporal**.
2. Elige el ZIP de Firefox o su `manifest.json` descomprimido. Comprueba los permisos del sitio en `about:addons`.
3. El complemento temporal se retira al reiniciar Firefox. La instalación permanente en Firefox estándar requiere la firma de Mozilla.

### Safari

Descomprime el proyecto de Xcode en el Mac, abre el archivo `.xcodeproj` y selecciona tu equipo de firma para la aplicación y su extensión. Elige el destino macOS o iOS y ejecuta la aplicación. Activa la extensión en los ajustes de Safari y permite el acceso a `www.tiktok.com`. Un ZIP de Chromium o Firefox no se instala directamente en Safari.

En cualquier navegador, cierra las pestañas de TikTok abiertas con versiones anteriores antes de empezar. En móviles, el sistema puede suspender pestañas en segundo plano y TikTok puede mostrar una versión distinta de la web. Las pruebas en ordenador no garantizan la ejecución en un teléfono.

## Eliminar todos automáticamente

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

**Pausar** espera antes de la siguiente operación. **Detener** cancela las siguientes y conserva el informe parcial. Una solicitud que TikTok ya haya recibido puede completarse. Si cierras o recargas el panel se pierde el informe y la extensión no reanuda el trabajo por sí sola.

**Descargar informe** aparece al procesar el primer vídeo. El JSON contiene `removed` y `failed`. El CSV incluye `id`, `authorName`, `desc`, `url` y `status`. El estado `failed` indica que la operación quedó sin confirmar. Comprueba ese vídeo en TikTok antes de repetir. Para conservar los identificadores largos en una hoja de cálculo importa la columna `id` como texto.

| Si ocurre esto                                                    | Qué hacer                                                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| No aparece la cuenta correcta                                     | Cancela, verifica tu sesión en TikTok y vuelve a abrir la extensión.                             |
| La sesión cambia o se cierra la pestaña                           | Revisa la cuenta antes de iniciar otro proceso.                                                  |
| TikTok limita las solicitudes o devuelve una respuesta inesperada | Espera y revisa el resultado en TikTok. La extensión se detiene sin repetir escrituras.          |
| La lista queda incompleta                                         | No se empieza a retirar ningún Me gusta de esa lista. Comprueba que TikTok muestra tu historial. |

### Reanudar una lista

Activa **Guardar progreso e historial en este dispositivo** en la confirmación. Si cierras el panel durante la retirada, abre **Historial → Revisar pendientes** con la misma cuenta. La extensión vuelve a leer los Me gusta y ofrece solo los pendientes que todavía existen. Revisa la selección antes de confirmar. Al continuar se sustituye la cola anterior por la nueva selección. Una operación interrumpida en pleno envío nunca se reintenta automáticamente. Si no queda nada pendiente, usa **Borrar datos locales** antes de guardar otra lista.

El tiempo estimado refleja las pausas configuradas. La velocidad de TikTok y el tiempo que dejes la tarea en pausa pueden alargarlo.

### Actividad e informes

**Historial** resume los últimos 30 procesos guardados en este navegador. Filtra por las últimas 168 o 720 horas o consulta todo el historial local. Las barras agrupan las retiradas confirmadas por día de inicio en UTC. Una reanudación abre otro proceso y puede incluir vídeos pendientes del anterior.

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

## Tiendas de extensiones

[Paquetes y fichas de revisión para Chrome, Firefox y Edge](docs/tiendas.md). La distribución disponible se encuentra en GitHub Releases. Las tiendas requieren revisión independiente.

## Licencia

[Licencia de uso](LICENSE) de Jose Alvarez para las aportaciones nuevas desde la v2.1.1. Puedes instalar y usar los ZIP oficiales. El código publicado previamente bajo [MIT](LICENSE-MIT) mantiene sus permisos.
