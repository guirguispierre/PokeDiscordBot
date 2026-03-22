import "dotenv/config";
import {
  ChannelType,
  Client,
  GatewayIntentBits,
  Partials,
} from "discord.js";

const REQUIRED_ENV_VARS = ["DISCORD_BOT_TOKEN", "POKE_API_KEY"];

for (const envVar of REQUIRED_ENV_VARS) {
  if (!process.env[envVar]) {
    console.error(`Missing required environment variable: ${envVar}`);
    process.exit(1);
  }
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel],
});

const pokeEndpoint =
  process.env.POKE_API_URL ?? "https://poke.com/api/v1/inbound-sms/webhook";
const includeAuthor =
  (process.env.POKE_INCLUDE_AUTHOR ?? "true").toLowerCase() === "true";

client.once("clientReady", (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
});

client.on("messageCreate", async (message) => {
  if (message.author.bot) {
    return;
  }

  const isDirectMessage = message.channel.type === ChannelType.DM;
  const isMentionedInGuild =
    !isDirectMessage &&
    client.user &&
    message.mentions.users.has(client.user.id);

  if (!isDirectMessage && !isMentionedInGuild) {
    return;
  }

  const prompt = normalizePrompt(message.content, client.user?.id);

  if (!prompt) {
    await message.reply("Mention me with a message, like `@poke hello`.");
    return;
  }

  try {
    await message.channel.sendTyping();

    const reply = await sendMessageToPoke({
      authorTag: message.author.tag,
      prompt,
    });

    for (const chunk of splitDiscordMessage(reply)) {
      await message.reply(chunk);
    }
  } catch (error) {
    console.error("Failed to process message", error);
    await message.reply(
      "I couldn't get a reply from Poke right now. Check the server logs and API key."
    );
  }
});

async function sendMessageToPoke({ authorTag, prompt }) {
  const message = includeAuthor
    ? `[Discord user: ${authorTag}] ${prompt}`
    : prompt;

  const response = await fetch(pokeEndpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.POKE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message }),
  });

  const rawBody = await response.text();
  const payload = parseResponseBody(rawBody);

  if (!response.ok) {
    const errorMessage = extractReply(payload) ?? rawBody ?? response.statusText;
    throw new Error(`Poke API ${response.status}: ${errorMessage}`);
  }

  return extractReply(payload) ?? rawBody ?? "Poke returned an empty response.";
}

function normalizePrompt(content, botId) {
  if (!content) {
    return "";
  }

  const mentionPattern = botId
    ? new RegExp(`<@!?${escapeRegex(botId)}>`, "g")
    : null;

  return (mentionPattern ? content.replace(mentionPattern, "") : content).trim();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseResponseBody(body) {
  if (!body) {
    return null;
  }

  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

function extractReply(payload) {
  if (!payload) {
    return null;
  }

  if (typeof payload === "string") {
    return payload.trim() || null;
  }

  if (Array.isArray(payload)) {
    for (const item of payload) {
      const reply = extractReply(item);
      if (reply) {
        return reply;
      }
    }

    return null;
  }

  if (typeof payload !== "object") {
    return String(payload);
  }

  const candidateKeys = [
    "message",
    "reply",
    "response",
    "text",
    "output",
    "content",
    "answer",
  ];

  for (const key of candidateKeys) {
    if (key in payload) {
      const reply = extractReply(payload[key]);
      if (reply) {
        return reply;
      }
    }
  }

  if (Array.isArray(payload.choices)) {
    for (const choice of payload.choices) {
      const reply =
        extractReply(choice?.message?.content) ??
        extractReply(choice?.text) ??
        extractReply(choice?.content);

      if (reply) {
        return reply;
      }
    }
  }

  if (payload.data) {
    const reply = extractReply(payload.data);
    if (reply) {
      return reply;
    }
  }

  return JSON.stringify(payload);
}

function splitDiscordMessage(content, maxLength = 2000) {
  if (content.length <= maxLength) {
    return [content];
  }

  const chunks = [];
  let remaining = content;

  while (remaining.length > maxLength) {
    const slice = remaining.slice(0, maxLength);
    const breakIndex =
      slice.lastIndexOf("\n") > 100
        ? slice.lastIndexOf("\n")
        : slice.lastIndexOf(" ") > 100
          ? slice.lastIndexOf(" ")
          : maxLength;

    chunks.push(remaining.slice(0, breakIndex).trim());
    remaining = remaining.slice(breakIndex).trim();
  }

  if (remaining) {
    chunks.push(remaining);
  }

  return chunks;
}

client.login(process.env.DISCORD_BOT_TOKEN);
