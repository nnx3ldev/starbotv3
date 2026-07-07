# Star-Bot

Bot de gestión para servidores de Discord.

## Comandos disponibles

- `/crearcanal nombre tipo` — crea un canal nochat o chat
- `/editarcanal canal tipo` — edita permisos de un canal existente
- `/crearforo nombre [tema]` — crea un canal de foro
- `/agregaremoji nombre url` — sube un emoji desde una URL
- `/serverinfo` — muestra info del servidor
- `/embed` — constructor interactivo de embeds
- `/crearrol cantidad permisos nombre [color]` — crea roles

## Configuración

1. Copia `.env.example` a `.env` y rellena tus tokens
2. Instala dependencias: `npm install`
3. Compila: `npm run build`
4. Inicia: `npm start`

## Variables de entorno necesarias

| Variable | Descripción |
|---|---|
| `DISCORD_BOT_TOKEN` | Token del bot (Bot tab en Developer Portal) |
| `DISCORD_CLIENT_ID` | ID de la aplicación (OAuth2 > General) |
| `DISCORD_GUILD_ID` | ID de tu servidor de Discord |

## Despliegue en Render

1. Sube este repositorio a GitHub
2. En Render: New → Background Worker → conecta el repo
3. Render detectará el `render.yaml` automáticamente
4. Agrega las variables de entorno en el panel de Render
5. Deploy
