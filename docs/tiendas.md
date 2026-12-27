# Preparación de las tiendas

Ejecuta `npm run build`, `npm run stores` y `npm run test:browser`. En `dist/stores/` se generan tres paquetes, una ficha JSON por tienda con siete traducciones y sumas SHA-256, y capturas de la ventana instalada en Chromium sin actividad de usuarios. La automatización de GitHub conserva el material de revisión durante 14 días. No contiene claves de publicación.

| Tienda                                                                                   | Archivo      | Revisión previa                                                                                 |
| ---------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------- |
| [Chrome Web Store](https://chrome.google.com/webstore/devconsole)                        | `chrome.zip` | Declarar el propósito único y justificar el acceso a TikTok y los datos de actividad.           |
| [Microsoft Edge Add-ons](https://partner.microsoft.com/dashboard/microsoftedge/overview) | `edge.zip`   | Revisar las fichas, los permisos y la política de privacidad en Partner Center.                 |
| [Firefox Add-ons](https://addons.mozilla.org/developers/)                                | `amo.zip`    | Mantener el ID estable, comprobar los tipos de datos declarados y enviar a revisión para firma. |

## Texto para la ficha

Gestiona los Me gusta de tu cuenta desde la web de TikTok. Puedes revisar una selección o procesar la lista con una sola confirmación. Filtra por fecha de publicación, creador, etiquetas o palabras y protege los vídeos que quieres conservar. Pausa la tarea y consulta sus resultados en tu navegador. En los vídeos abiertos puedes revisar los controles disponibles de Favoritos, republicaciones y colecciones.

Extensión independiente. Requiere una sesión activa en la web de TikTok. Las funciones disponibles dependen del sitio. La extensión no recupera cambios.

## Permisos y revisión

- `storage` conserva ajustes y, si el usuario lo elige, permite retomar la tarea y consultar los últimos 30 procesos. El almacenamiento de sesión comunica las ventanas de la extensión.
- `scripting` y `https://www.tiktok.com/*` permiten consultar el perfil y ejecutar las acciones solicitadas desde el documento elegido y revisar las pestañas de vídeo de la ventana actual bajo petición. No hay acceso global al navegador ni ejecución de código remoto.
- [Política pública de privacidad](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/blob/main/PRIVACY.md). Declarar la transmisión de las solicitudes a TikTok, los identificadores, la información de autenticación y la actividad del sitio. No se vende información ni se envía al desarrollador.
- Probar el ZIP con una cuenta propia mediante **Comprobar conexión**. Comprobar la cancelación en los dos modos. Cualquier retirada requiere un elemento de prueba autorizado. Nunca incluir credenciales o capturas de datos personales en el envío público.
- Antes de enviar, revisar las condiciones de la plataforma, los derechos de marca, las licencias y las políticas vigentes de cada tienda. La firma y el envío corresponden al titular. Los ZIP de revisión no acreditan aprobación.
