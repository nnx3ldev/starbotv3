import {
  ChannelType,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
} from "discord.js";

export const commands = [
  new SlashCommandBuilder()
    .setName("crearcanal")
    .setDescription("Crea un canal de texto con permisos preconfigurados")
    .addStringOption((o) => o.setName("nombre").setDescription("Nombre del canal").setRequired(true))
    .addStringOption((o) =>
      o.setName("tipo").setDescription("Tipo de canal").setRequired(true)
        .addChoices(
          { name: "nochat (solo anuncios, nadie puede escribir)", value: "nochat" },
          { name: "chat (todos pueden chatear, sin hilos)", value: "chat" },
        ),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setDMPermission(false),

  new SlashCommandBuilder()
    .setName("editarcanal")
    .setDescription("Cambia los permisos de un canal o categoría existente a nochat o chat")
    .addChannelOption((o) =>
      o.setName("canal").setDescription("Canal o categoría a editar")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildCategory)
        .setRequired(true),
    )
    .addStringOption((o) =>
      o.setName("tipo").setDescription("Tipo de canal").setRequired(true)
        .addChoices(
          { name: "nochat (solo anuncios, nadie puede escribir)", value: "nochat" },
          { name: "chat (todos pueden chatear, sin hilos)", value: "chat" },
        ),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setDMPermission(false),

  new SlashCommandBuilder()
    .setName("crearforo")
    .setDescription("Crea un canal de foro con permisos preconfigurados para evitar abusos")
    .addStringOption((o) => o.setName("nombre").setDescription("Nombre del foro").setRequired(true))
    .addStringOption((o) =>
      o.setName("tema").setDescription("Guía/tema del foro (se muestra al crear una publicación)").setRequired(false),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setDMPermission(false),

  new SlashCommandBuilder()
    .setName("agregaremoji")
    .setDescription("Agrega un emoji personalizado al servidor desde una URL de imagen")
    .addStringOption((o) => o.setName("nombre").setDescription("Nombre del emoji (sin espacios, sin dos puntos)").setRequired(true))
    .addStringOption((o) => o.setName("url").setDescription("URL directa de la imagen (png, jpg, gif hasta 256kb)").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuildExpressions)
    .setDMPermission(false),

  new SlashCommandBuilder()
    .setName("serverinfo")
    .setDescription("Muestra información general del servidor")
    .setDMPermission(false),

  new SlashCommandBuilder()
    .setName("embed")
    .setDescription("Abre un constructor interactivo para crear un embed personalizado")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false),

  new SlashCommandBuilder()
    .setName("crearrol")
    .setDescription("Crea uno o varios roles con un conjunto de permisos predefinido")
    .addIntegerOption((o) =>
      o.setName("cantidad").setDescription("Cantidad de roles a crear (1-10)").setRequired(true).setMinValue(1).setMaxValue(10),
    )
    .addStringOption((o) =>
      o.setName("permisos").setDescription("Tipo de permisos del rol").setRequired(true)
        .addChoices(
          { name: "decorativo (sin permisos, solo color/etiqueta)", value: "decorativo" },
          { name: "nivel (se muestra por encima, permisos de escritura óptimos)", value: "nivel" },
          { name: "miembro (permisos básicos necesarios)", value: "miembro" },
        ),
    )
    .addStringOption((o) => o.setName("nombre").setDescription("Nombre del rol").setRequired(true))
    .addStringOption((o) => o.setName("color").setDescription("Color en hexadecimal, ej: #5865F2 (opcional)").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .setDMPermission(false),
];

export async function registerCommands({
  token,
  clientId,
  guildId,
}: {
  token: string;
  clientId: string;
  guildId: string;
}) {
  const rest = new REST().setToken(token);
  await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
    body: commands.map((c) => c.toJSON()),
  });
}
