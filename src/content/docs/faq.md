---
title: FAQ
description: Short answers about the SmartScreen warning, cost, AI providers, working offline, graphics cards, your data, and players and game masters.
---

## Windows says “Windows protected your PC”. Is it safe?

The installer is code-signed. A new release may still show "Windows protected your PC" while
its signature builds a reputation with SmartScreen. Click **More info**, then **Run anyway**.
To be sure the file is the one we published, check its SHA-256: see
[Download and install](/guide/download/#check-the-download).

## What does it cost?

The AI features use your own AI provider, so you pay that provider for what you use: with a
Claude subscription, that's your subscription, and with a local Ollama, nothing. Transcription
runs on your PC and costs nothing. **AI spending** in
**Settings › AI** shows what the AI has cost, by day, campaign, job and model. See
[AI providers and cost](/guide/ai-providers/).

## Which AI providers work?

Claude Code CLI (with a Claude subscription), the Anthropic API, OpenRouter, and a local Ollama
server. Each job, such as suggestions, writing, Ask and pictures, can use its own provider and
model. See [AI providers and cost](/guide/ai-providers/).

## Does it work offline, or without an AI?

Yes, for transcription. With every job set to **Disabled**, the default, every AI feature is
off and transcription still works, on your own PC. **Transcribe only (no AI)** does the same for
one session. Transcription needs the internet once, to download the speech model. With
[Ollama](/guide/ai-providers/), the AI runs on your network too. See [Privacy](/privacy/) for
what goes online.

## Do I need a graphics card?

No. Transcription runs on the CPU, or on any graphics card with Vulkan (AMD, Intel or NVIDIA). A
graphics card makes it a lot faster. On one with 2.5 GB of memory or more, **Auto** also picks
a more accurate speech model. See
[System requirements](/guide/system-requirements/).

## Where is my data? Does uninstalling delete it?

Everything lives in `%APPDATA%\RavensKeep`, as plain Markdown, TOML and JSON files. Updating
keeps it, and so does uninstalling: the uninstaller asks before it removes anything.
**Back up…** in **Settings › Your data** saves it all to one file. See
[Your data](/guide/your-data/).

## Is it for players or game masters?

Both. When you make a campaign, RavensKeep asks whether you're a player or the game master.
A player's notes start with **Your character** and **Story**, ideas come in your character's
voice, and the Raven never reads your entries' secrets. A game master's start with
**Your table**, and the GM chooses which entries go in the wiki they export for the group. See
[Notes](/guide/notes/).

## Something's wrong, or I have an idea

See [Feedback](/feedback/).
