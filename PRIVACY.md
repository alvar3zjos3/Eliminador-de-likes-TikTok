# Política de privacidad

Esta extensión está diseñada para navegadores con extensiones web. Al iniciar un proceso usa una pestaña de TikTok abierta en la ventana actual y abre el panel de la propia extensión. No incluye publicidad, analítica, telemetría ni un servidor del desarrollador.

## Datos que utiliza

- **Cuenta y sesión.** Para mostrar la cuenta, la extensión lee su nombre de usuario y su identificador desde la página de TikTok. La extensión no lee cookies ni solicita tu contraseña. El navegador gestiona la sesión. En modo rápido, el código que se ejecuta en TikTok utiliza la protección CSRF que la página proporciona para una solicitud al mismo sitio. El valor permanece en la página y se envía únicamente a TikTok. La extensión no lo guarda, no lo devuelve al panel y no lo incluye en los informes.
- **Actividad.** TikTok recibe las consultas de la lista y las solicitudes para retirar los Me gusta. La extensión procesa en memoria el identificador de cada vídeo, su descripción, el nombre público del autor y un enlace al vídeo cuando se puede construir de forma segura.
- **Filtro.** Los criterios se comparan localmente con la fecha de publicación, el creador, el ID y la descripción. Los criterios y el identificador de la pestaña elegida se transfieren a la pestaña de control mediante el almacenamiento temporal de la extensión y se borran de él al recoger la solicitud. Si la pestaña no llega a abrirse, el encargo caduca en un minuto y los datos temporales pendientes desaparecen como máximo al finalizar la sesión del navegador.

## Procesamiento por categoría

La extensión localiza la pestaña activa de TikTok o la única de TikTok abierta en la ventana. En Compartidos y Favoritos consulta directamente la lista elegida. Si hace falta, visita el perfil propio en esa pestaña y desplaza la sección elegida para leer enlaces. Al revisar colecciones, muestra en memoria sus nombres y enlaces visibles sin modificar tu cuenta. En Me gusta, consulta la lista paginada. La prueba opcional del corazón abre el primer vídeo con enlace en esa misma pestaña para comprobar el estado del botón sin pulsarlo. Tras tu confirmación, el modo rápido de Me gusta envía la retirada desde la pestaña de TikTok y vuelve a consultar la lista para verificar el resultado. En modo de reproductor abre los vídeos en esa misma pestaña, usa el control correspondiente de TikTok y recarga para comprobar cada cambio. Estas visitas pueden quedar en el historial del navegador o de TikTok y afectar a las recomendaciones. No se leen conversaciones.

## Conservación y control

Mientras el panel está abierto, la sesión de esa pestaña recuerda la categoría, el modo y el identificador de la pestaña de TikTok para volver al menú. Al cerrar el panel se descarta esa información.

La configuración local conserva los intervalos, la pausa entre páginas, el formato de descarga y si el filtro está activo. Al abrir la nueva versión se descartan las palabras que pudieran quedar guardadas por la anterior. Al desinstalar la extensión, el navegador elimina sus preferencias.

Si activas el guardado al confirmar, la extensión guarda en este perfil del navegador hasta 30 resúmenes (categoría, fecha, cantidades y operaciones inciertas). Hasta completar o descartar cada lista también conserva los identificadores de los vídeos seleccionados, la posición y una huella SHA-256 del identificador de cuenta. Estos datos pueden revelar tu actividad a otras personas que usen el perfil. No se sincronizan. Puedes eliminarlos desde **Historial → Borrar datos locales** cuando no haya una tarea activa.

El panel mantiene la lista y los resultados en memoria. Al cerrarlo o recargarlo se pierde la información de ese proceso. Al detener la lectura, puedes confirmar la selección parcial o descartarla. Detener la retirada impide nuevas operaciones. Una solicitud en curso puede llegar a completarse.

Los informes se guardan bajo petición. El CSV o JSON de Historial contiene solo categorías, fechas y cantidades. **Descargar informe** en el panel exporta el detalle de los vídeos. Puede revelar tus intereses, nombres de usuario y enlaces. El archivo queda en tu dispositivo hasta que lo elimines. Los datos no incluyen cookies ni tokens de sesión. El CSV protege las celdas que podrían interpretarse como fórmulas. El JSON conserva el texto original.

## Permisos

| Permiso                    | Finalidad                                                                                                        |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `storage`                  | Guardar las preferencias en este navegador y transferir el encargo temporal a la pestaña de control.             |
| `scripting`                | Leer el contexto del perfil abierto al iniciar el proceso y ejecutar las solicitudes desde el documento elegido. |
| `https://www.tiktok.com/*` | Limitar el acceso de la extensión a la web de TikTok.                                                            |

En Firefox, el manifiesto declara el uso de datos de autenticación, identificación y actividad web para comunicarse con TikTok. Estos datos se utilizan exclusivamente para atender la operación solicitada.

La extensión no instala un script permanente en todas las pestañas de TikTok. Desde la versión 3.2.0, Firefox puede consultar automáticamente el catálogo de actualizaciones y descargar versiones firmadas desde GitHub. Estas consultas no incluyen la actividad ni la sesión de TikTok. También puedes abrir enlaces de vídeo desde el panel. El navegador y los sitios que visites pueden conservar su propio historial de navegación y descargas.

[Repositorio del proyecto](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok)
