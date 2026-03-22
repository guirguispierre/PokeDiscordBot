# Poke Discord Bot

An open-source Discord bot that lets users mention `@poke` and have the message forwarded to the Poke API.

## What it does

- Watches Discord messages for mentions of the bot
- Sends the cleaned message to `https://poke.com/api/v1/inbound-sms/webhook`
- Replies in Discord with Poke's response
- Also works in direct messages with the bot

## Setup

1. Create a Discord application and bot in the Discord Developer Portal.
2. In the bot settings, enable the `Message Content Intent`.
3. Invite the bot to your server with permissions to:
   - View channels
   - Send messages
   - Read message history
4. Create a Poke API key at `https://poke.com/settings/advanced`.
5. Copy `.env.example` to `.env` and fill in your secrets.

## Open-source repo checklist

- Safe to publish: all secrets are loaded from environment variables only
- Included: `README.md`, `.env.example`, `LICENSE`, and `CONTRIBUTING.md`
- Before publishing: replace the placeholder copyright year/name in `LICENSE`

## Install

```bash
npm install
```

## Run

```bash
npm run dev
```

or

```bash
npm start
```

## Discord usage

In a server:

```text
@poke what should I work on today?
```

In DM:

```text
what should I work on today?
```

## Notes

- `POKE_INCLUDE_AUTHOR=true` prepends the Discord username to the message sent to Poke. This helps when multiple Discord users share one Poke API key.
- The public Poke docs only document a `message` field in the request body, so this bot assumes conversation context is managed on the Poke side for that API key.
- If you want community contributions, document the exact Poke response shape once you confirm it from a live API call.
