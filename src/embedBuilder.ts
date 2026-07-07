import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type ModalSubmitInteraction,
} from "discord.js";
import { logger } from "./logger";

interface EmbedDraft {
  title?: string;
  description?: string;
  color?: number;
  imageUrl?: string;
  thumbnailUrl?: string;
  footerText?: string;
  userId: string;
}

const drafts = new Map<string, EmbedDraft>();
const DRAFT_TTL_MS = 15 * 60 * 1000;

function draftKey(cmdId: string) { return `embed_${cmdId}`; }

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch { return false; }
}

function buildPreviewEmbed(draft: EmbedDraft): EmbedBuilder {
  const embed = new EmbedBuilder();
  embed.setTitle(draft.title || "Sin título");
  embed.setDescription(draft.description || "Sin descripción");
  embed.setColor(draft.color ?? 0x5865f2);
  if (draft.imageUrl) embed.setImage(draft.imageUrl);
  if (draft.thumbnailUrl) embed.setThumbnail(draft.thumbnailUrl);
  if (draft.footerText) embed.setFooter({ text: draft.footerText });
  return embed;
}

function buildComponents(cmdId: string) {
  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`embedfield_title_${cmdId}`).setLabel("Título").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`embedfield_description_${cmdId}`).setLabel("Descripción").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`embedfield_color_${cmdId}`).setLabel("Color").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`embedfield_image_${cmdId}`).setLabel("Imagen").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`embedfield_thumbnail_${cmdId}`).setLabel("Miniatura").setStyle(ButtonStyle.Secondary),
  );
  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`embedfield_footer_${cmdId}`).setLabel("Footer").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`embedaction_send_${cmdId}`).setLabel("Enviar").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`embedaction_cancel_${cmdId}`).setLabel("Cancelar").setStyle(ButtonStyle.Danger),
  );
  return [row1, row2];
}

export async function handleEmbedCommand(interaction: ChatInputCommandInteraction) {
  const cmdId = interaction.id;
  const draft: EmbedDraft = { userId: interaction.user.id };
  drafts.set(draftKey(cmdId), draft);
  setTimeout(() => drafts.delete(draftKey(cmdId)), DRAFT_TTL_MS);
  await interaction.reply({ embeds: [buildPreviewEmbed(draft)], components: buildComponents(cmdId), flags: 64 });
}

export async function handleEmbedButton(interaction: ButtonInteraction) {
  const [prefix, field, cmdId] = interaction.customId.split("_");
  const key = draftKey(cmdId ?? "");
  const draft = drafts.get(key);
  if (!draft) { await interaction.reply({ content: "Este constructor de embeds expiró. Ejecuta /embed de nuevo.", flags: 64 }); return; }
  if (draft.userId !== interaction.user.id) { await interaction.reply({ content: "Solo quien ejecutó /embed puede usar estos botones.", flags: 64 }); return; }

  if (prefix === "embedaction" && field === "send") {
    if (!interaction.channel || !("send" in interaction.channel)) { await interaction.reply({ content: "No puedo enviar el embed en este tipo de canal.", flags: 64 }); return; }
    try {
      await interaction.channel.send({ embeds: [buildPreviewEmbed(draft)] });
      await interaction.update({ content: "Embed enviado.", embeds: [], components: [] });
    } catch (err) {
      logger.error({ err }, "Failed to send embed");
      await interaction.reply({ content: "No pude enviar el embed. Revisa que el bot pueda escribir en este canal.", flags: 64 });
    }
    drafts.delete(key);
    return;
  }

  if (prefix === "embedaction" && field === "cancel") {
    drafts.delete(key);
    await interaction.update({ content: "Constructor de embed cancelado.", embeds: [], components: [] });
    return;
  }

  const fieldLabels: Record<string, string> = { title: "Título", description: "Descripción", color: "Color (hexadecimal, ej: #5865F2)", image: "URL de la imagen", thumbnail: "URL de la miniatura", footer: "Texto del footer" };
  const currentValues: Record<string, string | undefined> = { title: draft.title, description: draft.description, color: draft.color !== undefined ? draft.color.toString(16) : undefined, image: draft.imageUrl, thumbnail: draft.thumbnailUrl, footer: draft.footerText };
  const label = fieldLabels[field ?? ""];
  if (!label) return;

  const input = new TextInputBuilder().setCustomId("value").setLabel(label)
    .setStyle(field === "description" ? TextInputStyle.Paragraph : TextInputStyle.Short)
    .setRequired(false).setMaxLength(field === "description" ? 4000 : 256);
  const existing = currentValues[field ?? ""];
  if (existing) input.setValue(existing);

  const modal = new ModalBuilder().setCustomId(`embedmodal_${field}_${cmdId}`).setTitle(`Editar ${label}`)
    .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
  await interaction.showModal(modal);
}

export async function handleEmbedModalSubmit(interaction: ModalSubmitInteraction) {
  const [, field, cmdId] = interaction.customId.split("_");
  const key = draftKey(cmdId ?? "");
  const draft = drafts.get(key);
  if (!draft) { await interaction.reply({ content: "Este constructor de embeds expiró. Ejecuta /embed de nuevo.", flags: 64 }); return; }

  const value = interaction.fields.getTextInputValue("value").trim();
  if (field === "color") {
    if (value === "") { delete draft.color; }
    else if (!/^#?[0-9a-fA-F]{6}$/.test(value)) { await interaction.reply({ content: "Color inválido. Usa formato hexadecimal como #5865F2 o déjalo vacío.", flags: 64 }); return; }
    else { draft.color = parseInt(value.replace("#", ""), 16); }
  } else if (field === "image" || field === "thumbnail") {
    if (value !== "" && !isValidHttpUrl(value)) { await interaction.reply({ content: "La URL no es válida. Debe ser un link http(s) directo.", flags: 64 }); return; }
    if (field === "image") draft.imageUrl = value || undefined;
    else draft.thumbnailUrl = value || undefined;
  } else if (field === "title") { draft.title = value || undefined; }
  else if (field === "description") { draft.description = value || undefined; }
  else if (field === "footer") { draft.footerText = value || undefined; }

  if (interaction.isFromMessage()) {
    await interaction.update({ embeds: [buildPreviewEmbed(draft)], components: buildComponents(cmdId ?? "") });
  } else {
    await interaction.reply({ embeds: [buildPreviewEmbed(draft)], components: buildComponents(cmdId ?? ""), flags: 64 });
  }
}
