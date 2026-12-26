# Gestión de contratos individuales

## Tipos de contrato

- **Por lanzamiento** (`release_contract`, también el comportamiento de registros antiguos sin tipo): conserva formulario, anexo y validación de fecha de publicación a 14 días.
- **Acuerdo de banda / exclusividad** (`band_agreement`): requiere texto completo ES/EN; pide nombre legal del firmante, carácter de integrante o representante, correo y una lista variable de integrantes por nombre. No pide canción, productores, género ni fecha de lanzamiento. Los porcentajes y vigencia se definen en el texto, sin valores de Lack insertados automáticamente.
- Se admite autorización firmada en PDF de hasta 150 KiB, obligatoria cuando se representa a otras personas. Se conserva en el mismo documento privado del contrato, con los mismos permisos de acceso, sin crear URLs públicas. El aviso de email no envía el PDF ni la lista de integrantes.
- Los integrantes se guardan por nombre, uno por línea, en `releaseData.band_members`. El visor lee los nombres de anexos antiguos sin volver a pedir ni reenviar los números de documento. Rige un límite general de 40.000 caracteres. Los campos y el PDF también pueden guardarse como borrador; la declaración de autorización debe confirmarse personalmente al firmar.
- El PDF es evidencia aportada por el firmante. Su carga no comprueba por sí misma la autenticidad de las firmas ni las facultades del representante: el sello debe revisar la autorización antes de aceptar.
- Cambiar el tipo de un pendiente aumenta su revisión y limpia datos de borrador incompatibles. Un contrato firmado conserva su tipo, texto, integrantes, PDF y firmas; requiere nueva versión para cambios.

### Activación del nuevo tipo

Las reglas del repositorio son fragmentos para revisar y probar antes de integrar. GitHub Pages no publica permisos de Firebase. No habilitar nuevas firmas de banda hasta que Firestore admita el anexo sin DNI. Una denegación de permisos requiere revisar las reglas, nunca completar identificadores ficticios.

Implementación coordinada con `lowcutrecords/LOWCUT-Contratos-Template`.

- Cada contrato tiene ID, enlace, artista o email invitado, estado (`pending`/`signed`) y disponibilidad (`active`) propios. Los documentos anteriores sin `active` se consideran habilitados.
- El editor permite modificar los pendientes, su URL y el texto completo ES/EN. Si ambos textos están vacíos, la página usa el texto original del template. Si se personaliza, completar ambos idiomas; las tarjetas de porcentajes del template se ocultan para no contradecir el texto personalizado.
- Los cambios de título conservan el ID y el enlace. Se rechaza sobrescribir accidentalmente un ID existente. Las escrituras transaccionales evitan editar un contrato que fue firmado mientras el admin tenía abierto el formulario.
- Los estados se actualizan en vivo. El artista y el admin abren la misma página; los firmados muestran la copia aceptada. Los contratos de otros artistas no se listan para el usuario.
- El admin puede desactivar un firmado, pero conserva sus datos y firma. «Crear nueva versión» crea otro contrato pendiente sin alterar el anterior.
- Los campos `status`, `artistId`, `artistIds`, `authorizedUids` y los IDs existentes se mantienen para la compatibilidad con el portal y el bot.
- El PDF automático se deja para una etapa futura; esta versión no necesita desplegar Cloud Functions.

## Aplicar las reglas

Comparar las reglas publicadas con los dos fragmentos. Conservar `myProfile()` y los permisos de colecciones ajenas al cambio. Sustituir las funciones y los bloques de `users`, `artists` y `contracts` por `contract-profile.rules.fragment`. Integrar `archive-access.rules.fragment` en los bloques de `loginLogs` y `releases`, conservando permisos adicionales imprescindibles para integraciones autorizadas. Evitar permisos superpuestos. Verificar la combinación en emulador antes de publicarla en el proyecto correcto.

### Archivo de artistas

En el resumen de administración, abrir **Acceso de artistas · Solo lectura**, seleccionar la cuenta y revisar los totales antes de confirmar. El perfil debe quedar activo y conservar su rol. El sistema usa `archiveOnly` y congela los identificadores de contratos y lanzamientos anteriores en `archiveContractIds` y `archiveReleaseIds`. Siempre se exige la asignación actual al documento. Aplicar el modo al terminar la relación y revisar la selección. La misma sección permite restaurar el acceso. El cierre de cuenta se tramita aparte. Los PDF históricos alojados en sitios públicos conservan la visibilidad de su servidor de origen. No añadir documentación privada a repositorios públicos.

### Plazos de acceso

Cada nuevo registro de `loginLogs` lleva `createdAt` del servidor y `expiresAt` de tipo fecha a 90 días. Las reglas antiguas pueden rechazar este campo. La interfaz en ese caso conserva el formato anterior. Activar en Firestore la política TTL de la colección `loginLogs` sobre `expiresAt` para que la purga sea independiente de las sesiones, previa verificación de facturación. La purga de Firebase puede tener demora. El portal también excluye los vencidos de la consulta y ejecuta una limpieza de registros con fecha válida al entrar un administrador y cada hora de sesión. Se procesa un máximo de 1.000 por ciclo. Si aparece un error de limpieza, revisar permisos de borrado de registros vencidos. Ningún contrato entra en esta limpieza.

### Avisos

La aceptación inicial se recuerda en el navegador. Cambiar `legalRevision` y el resumen del aviso solo ante novedades importantes. La notificación se cierra sin bloquear la consulta. Los avisos de contratos se mantienen en el repositorio de firma.

El fragmento usa el esquema confirmado por el propietario: `users` con `active`, `artistId`, `email`, `name`, `role`; `artists` con `active`, `name`. Añade `registrationContractId` a nuevos usuarios para comprobar la invitación. Los registros se crean con rol de artista, con email verificado y con el perfil artístico en la misma operación atómica. No hay migraciones de datos de producción incluidas.

Publicar de forma coordinada el portal y el template. Un enlace antiguo a otro repositorio o PDF se conserva; para usar este flujo debe apuntar al template con `?contract=ID`. Para contratos nuevos, dejar vacía la URL y se generará automáticamente.

## Pruebas locales

Requiere Node 22 y Java para el emulador. Ejecutar `npm install`, luego `npm test`. Se utiliza el proyecto local ficticio `demo-lowcut-contracts`, puerto 8099; no se usa Firebase de producción.

Las pruebas comprueban invitaciones verificadas, registro atómico y asignación, lectura por usuario, estado pendiente, firma, revisión del texto, bloqueo por desactivación, rechazo de escalada de permisos y conservación de firmados. La configuración `firebase.tests.json` es exclusivamente local; no usarla para desplegar reglas.

El enlace de GitHub Pages para contratos redirige al dominio configurado por el repositorio de firma.

