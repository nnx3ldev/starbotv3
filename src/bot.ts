import {
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  MessageFlags,
  PermissionsBitField,
  type ChatInputCommandInteraction,
} from "discord.js";
import { handleEmbedButton, handleEmbedCommand, handleEmbedModalSubmit } from "./embedBuilder";
import { logger } from "./logger";
import { registerCommands } from "./commands";
import {
  CHAT_ALLOW, CHAT_DENY, DECORATIVO_ROLE_PERMISSIONS,
  DEFAULT_MEMBER_ROLE_PERMISSIONS, FORUM_ALLOW, FORUM_DENY,
  NOCHAT_ALLOW, NOCHAT_DENY,
} from "./permissions";

const HEX_COLOR_PATTERN = /^#?[0-9a-fA-F]{6}$/;

async function handleCrearCanal(interaction: ChatInputCommandInteraction) {
  if (!interaction.guild) { await interaction.reply({ content: "Este comando solo funciona dentro de un servidor.", flags: MessageFlags.Ephemeral }); return; }
  const nombre = interaction.options.getString("nombre", true);
  const tipo = interaction.options.getString("tipo", true) as "nochat" | "chat";
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const everyoneRoleId = interaction.guild.roles.everyone.id;
  const { allow, deny } = tipo === "nochat" ? { allow: NOCHAT_ALLOW, deny: NOCHAT_DENY } : { allow: CHAT_ALLOW, deny: CHAT_DENY };
  try {
    const channel = await interaction.guild.channels.create({
      name: nombre, type: ChannelType.GuildText,
      parent: interaction.channel && "parentId" in interaction.channel ? interaction.channel.parentId : undefined,
      permissionOverwrites: [{ id: everyoneRoleId, allow, deny }],
      reason: `Canal creado por /crearcanal (${tipo}) - solicitado por ${interaction.user.tag}`,
    });
    const descripcion = tipo === "nochat" ? "Solo lectura: nadie puede escribir, reaccionar ni crear hilos." : "Chat habilitado: se puede escribir y reaccionar, pero no crear hilos.";
    await interaction.editReply({ content: `Canal creado: <#${channel.id}> (${tipo}). ${descripcion}` });
  } catch (err) { logger.error({ err }, "Failed to create channel"); await interaction.editReply({ content: "No pude crear el canal. Revisa que el bot tenga el permiso 'Manage Channels'." }); }
}

async function handleCrearForo(interaction: ChatInputCommandInteraction) {
  if (!interaction.guild) { await interaction.reply({ content: "Este comando solo funciona dentro de un servidor.", flags: MessageFlags.Ephemeral }); return; }
  const nombre = interaction.options.getString("nombre", true);
  const tema = interaction.options.getString("tema");
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    const foro = await interaction.guild.channels.create({
      name: nombre, type: ChannelType.GuildForum, topic: tema ?? undefined,
      parent: interaction.channel && "parentId" in interaction.channel ? interaction.channel.parentId : undefined,
      permissionOverwrites: [{ id: interaction.guild.roles.everyone.id, allow: FORUM_ALLOW, deny: FORUM_DENY }],
      reason: `Foro creado por /crearforo - solicitado por ${interaction.user.tag}`,
    });
    await interaction.editReply({ content: `Foro creado: <#${foro.id}>. Los miembros pueden crear publicaciones y responder, pero no pueden gestionar hilos, borrar mensajes ajenos, gestionar el canal ni mencionar a todos.` });
  } catch (err) { logger.error({ err }, "Failed to create forum channel"); await interaction.editReply({ content: "No pude crear el foro. Revisa que el bot tenga el permiso 'Manage Channels'." }); }
}

async function handleEditarCanal(interaction: ChatInputCommandInteraction) {
  if (!interaction.guild) { await interaction.reply({ content: "Este comando solo funciona dentro de un servidor.", flags: MessageFlags.Ephemeral }); return; }
  const canal = interaction.options.getChannel("canal", true);
  const tipo = interaction.options.getString("tipo", true) as "nochat" | "chat";
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const { allow, deny } = tipo === "nochat" ? { allow: NOCHAT_ALLOW, deny: NOCHAT_DENY } : { allow: CHAT_ALLOW, deny: CHAT_DENY };
  try {
    const channel = await interaction.guild.channels.fetch(canal.id);
    if (!channel || (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildCategory)) { await interaction.editReply({ content: "Ese canal o categoría no es válido." }); return; }
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone.id, { ...Object.fromEntries(allow.toArray().map((f) => [f, true])), ...Object.fromEntries(deny.toArray().map((f) => [f, false])) } as never);
    const descripcion = tipo === "nochat" ? "Solo lectura: nadie puede escribir, reaccionar ni crear hilos." : "Chat habilitado: se puede escribir y reaccionar, pero no crear hilos.";
    const esCategoria = channel.type === ChannelType.GuildCategory;
    await interaction.editReply({ content: `${esCategoria ? "Categoría" : "Canal"} <#${channel.id}> actualizado a (${tipo}). ${descripcion}${esCategoria ? " Los canales dentro de esta categoría con permisos sincronizados heredarán este cambio automáticamente." : ""}` });
  } catch (err) { logger.error({ err }, "Failed to edit channel"); await interaction.editReply({ content: "No pude editar el canal o categoría. Revisa que el bot tenga el permiso 'Manage Channels'." }); }
}

async function handleAgregarEmoji(interaction: ChatInputCommandInteraction) {
  if (!interaction.guild) { await interaction.reply({ content: "Este comando solo funciona dentro de un servidor.", flags: MessageFlags.Ephemeral }); return; }
  const nombre = interaction.options.getString("nombre", true);
  const url = interaction.options.getString("url", true);
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  let parsedUrl: URL;
  try { parsedUrl = new URL(url); if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") throw new Error("Invalid protocol"); }
  catch { await interaction.editReply({ content: "La URL no es válida. Debe ser un link directo a una imagen." }); return; }
  const nombreLimpio = nombre.replace(/[^a-zA-Z0-9_]/g, "");
  if (!nombreLimpio || nombreLimpio.length < 2 || nombreLimpio.length > 32) { await interaction.editReply({ content: "El nombre del emoji debe tener entre 2 y 32 caracteres, solo letras, números y guiones bajos." }); return; }
  try {
    const emoji = await interaction.guild.emojis.create({ attachment: parsedUrl.toString(), name: nombreLimpio, reason: `Emoji agregado por /agregaremoji - solicitado por ${interaction.user.tag}` });
    await interaction.editReply({ content: `Emoji agregado: ${emoji.toString()} (:${emoji.name}:)` });
  } catch (err) { logger.error({ err }, "Failed to create emoji"); await interaction.editReply({ content: "No pude agregar el emoji. Revisa que la URL sea una imagen válida (png/jpg/gif, menos de 256kb), que el nombre no esté en uso y que el bot tenga el permiso 'Manage Expressions'." }); }
}

async function handleServerInfo(interaction: ChatInputCommandInteraction) {
  if (!interaction.guild) { await interaction.reply({ content: "Este comando solo funciona dentro de un servidor.", flags: MessageFlags.Ephemeral }); return; }
  await interaction.deferReply();
  try {
    const guild = await interaction.guild.fetch();
    const owner = await guild.fetchOwner();
    let botCount: number | null = null; let humanCount: number | null = null;
    try { const members = await guild.members.fetch(); botCount = members.filter((m) => m.user.bot).size; humanCount = members.size - botCount; }
    catch (err) { logger.warn({ err }, "Could not fetch full member list (requires the 'Server Members Intent')"); }
    const textChannels = guild.channels.cache.filter((c) => c.type === ChannelType.GuildText).size;
    const voiceChannels = guild.channels.cache.filter((c) => c.type === ChannelType.GuildVoice).size;
    const categories = guild.channels.cache.filter((c) => c.type === ChannelType.GuildCategory).size;
    const verificationLevels: Record<number, string> = { 0: "Ninguno", 1: "Bajo", 2: "Medio", 3: "Alto", 4: "Muy alto" };
    const embed = new EmbedBuilder().setTitle(guild.name).setColor(0x5865f2)
      .addFields(
        { name: "Dueño", value: `<@${owner.id}>`, inline: true },
        { name: "Miembros totales", value: `${guild.memberCount}`, inline: true },
        { name: "Humanos / Bots", value: botCount !== null && humanCount !== null ? `${humanCount} / ${botCount}` : "No disponible", inline: true },
        { name: "Creado el", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
        { name: "Nivel de boost", value: `${guild.premiumTier} (${guild.premiumSubscriptionCount ?? 0} boosts)`, inline: true },
        { name: "Verificación", value: verificationLevels[guild.verificationLevel] ?? "Desconocido", inline: true },
        { name: "Canales", value: `${textChannels} de texto, ${voiceChannels} de voz, ${categories} categorías`, inline: true },
        { name: "Roles", value: `${guild.roles.cache.size}`, inline: true },
        { name: "Emojis", value: `${guild.emojis.cache.size}`, inline: true },
      ).setFooter({ text: `ID del servidor: ${guild.id}` }).setTimestamp();
    if (guild.iconURL()) embed.setThumbnail(guild.iconURL({ size: 256 }));
    await interaction.editReply({ embeds: [embed] });
  } catch (err) { logger.error({ err }, "Failed to fetch server info"); await interaction.editReply({ content: "No pude obtener la información del servidor." }); }
}

async function handleCrearRol(interaction: ChatInputCommandInteraction) {
  if (!interaction.guild) { await interaction.reply({ content: "Este comando solo funciona dentro de un servidor.", flags: MessageFlags.Ephemeral }); return; }
  const cantidad = interaction.options.getInteger("cantidad", true);
  const permisos = interaction.options.getString("permisos", true) as "decorativo" | "nivel" | "miembro";
  const nombre = interaction.options.getString("nombre", true);
  const colorInput = interaction.options.getString("color");
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  let color: number | undefined;
  if (colorInput) {
    if (!HEX_COLOR_PATTERN.test(colorInput)) { await interaction.editReply({ content: "Color inválido. Usa un formato hexadecimal como #5865F2 o 5865F2." }); return; }
    color = parseInt(colorInput.replace("#", ""), 16);
  }
  const config = {
    decorativo: { permissions: DECORATIVO_ROLE_PERMISSIONS, hoist: false, descripcion: "sin ningún permiso (no influye en nada), solo sirve como color/etiqueta decorativa" },
    nivel: { permissions: DEFAULT_MEMBER_ROLE_PERMISSIONS, hoist: true, descripcion: "se muestra por encima de los demás roles en la lista de miembros, con los permisos óptimos para escribir" },
    miembro: { permissions: DEFAULT_MEMBER_ROLE_PERMISSIONS, hoist: false, descripcion: "los permisos básicos necesarios de un miembro (chat, voz, reacciones)" },
  }[permisos];
  try {
    const botMember = interaction.guild.members.me;
    const createdRoles = [];
    for (let i = 0; i < cantidad; i++) {
      const roleName = cantidad > 1 ? `${nombre} ${i + 1}` : nombre;
      const role = await interaction.guild.roles.create({ name: roleName, permissions: config.permissions, ...(color !== undefined ? { color } : {}), hoist: config.hoist, mentionable: false, reason: `Rol creado por /crearrol (${permisos}) - solicitado por ${interaction.user.tag}` });
      if (permisos === "nivel" && botMember) { const pos = Math.max(1, botMember.roles.highest.position - 1); await role.setPosition(pos).catch((err) => logger.warn({ err, roleId: role.id }, "Failed to reposition nivel role")); }
      createdRoles.push(role);
    }
    const listado = createdRoles.map((r) => `<@&${r.id}>`).join(", ");
    await interaction.editReply({ content: `${createdRoles.length === 1 ? "Rol creado" : `${createdRoles.length} roles creados`}: ${listado}. Tipo: ${permisos} — ${config.descripcion}.` });
  } catch (err) { logger.error({ err }, "Failed to create role"); await interaction.editReply({ content: "No pude crear el/los rol(es). Revisa que el bot tenga el permiso 'Manage Roles' y que su rol esté por encima en la jerarquía." }); }
}

export function startDiscordBot() {
  const token = process.env["DISCORD_BOT_TOKEN"];
  const clientId = process.env["DISCORD_CLIENT_ID"];
  const guildId = process.env["DISCORD_GUILD_ID"];
  if (!token || !clientId || !guildId) { logger.error("Faltan variables de entorno: DISCORD_BOT_TOKEN, DISCORD_CLIENT_ID o DISCORD_GUILD_ID"); process.exit(1); }

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });

  client.once("clientReady", async (readyClient) => {
    logger.info({ tag: readyClient.user.tag }, "Discord bot conectado");
    try { await registerCommands({ token, clientId, guildId }); logger.info("Slash commands registrados"); }
    catch (err) { logger.error({ err }, "Error al registrar slash commands"); }
  });

  client.on("interactionCreate", async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        if (interaction.commandName === "crearcanal") await handleCrearCanal(interaction);
        else if (interaction.commandName === "crearforo") await handleCrearForo(interaction);
        else if (interaction.commandName === "editarcanal") await handleEditarCanal(interaction);
        else if (interaction.commandName === "agregaremoji") await handleAgregarEmoji(interaction);
        else if (interaction.commandName === "serverinfo") await handleServerInfo(interaction);
        else if (interaction.commandName === "embed") await handleEmbedCommand(interaction);
        else if (interaction.commandName === "crearrol") await handleCrearRol(interaction);
      } else if (interaction.isButton() && interaction.customId.startsWith("embed")) {
        await handleEmbedButton(interaction);
      } else if (interaction.isModalSubmit() && interaction.customId.startsWith("embedmodal")) {
        await handleEmbedModalSubmit(interaction);
      }
    } catch (err) { logger.error({ err }, "Error handling Discord interaction"); }
  });

  client.on("error", (err) => logger.error({ err }, "Discord client error"));
  client.login(token).catch((err) => { logger.error({ err }, "Failed to log in Discord bot"); process.exit(1); });
}
