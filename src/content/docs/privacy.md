---
title: Privacy
description: What stays on your PC, what each AI job sends to your AI provider, and what else RavensKeep goes online for. There's no telemetry.
---

**RavensKeep transcribes everyone it hears.** The person running it must tell everyone at the
table that they're being transcribed, and follow the recording laws where each of them lives.

## What stays on your PC

- Audio and transcription. whisper.cpp runs locally, and no audio is ever sent anywhere.
- Recordings, made only while **Record this session** is ticked (it's off by default).
- Voice tagging. **Tag speakers by voice** matches voices on your PC, and the voice prints it
  keeps, which are numbers rather than recordings, stay there. Backups and exports leave them out.
- Discord speaker names, read from the Discord app on your PC. No bot joins the call.
- Your API keys, in Windows Credential Manager.
- PDFs you import. Their text is read on your PC, and only the text you then import is sent.

## What goes to your AI provider

Only when you've picked one:

| Job | Sends |
|---|---|
| Suggestions | The last few minutes of transcript with speaker names, and excerpts from your notes |
| Writing | The session's transcript, for recaps, memory, notes updates and illustrated stories. For **Update from notes…**, the entry, the entries linked to it and the recap passages that name it. For **Import from a source…**, the text you import and the entries it names |
| Ask | Your question, earlier turns of the chat, recent recaps and excerpts from your notes |
| Pictures | Descriptions of the scene or entry, and Compendium pictures and cast portraits with their descriptions as reference |
| Describe pictures with | One Compendium picture or cast portrait at a time, with nothing else from your notes |

With every job set to **Disabled** (the default), nothing is sent. Ollama stays on your
network. Anthropic, OpenRouter and the Claude CLI send data to that company, under its own
terms and policies. In a player's campaign, the Raven never reads your entries' secrets.

Pick a provider, and a model for each job, in [AI providers and cost](/guide/ai-providers/).

## What else goes online

There's no telemetry. Apart from the AI, RavensKeep goes online only to check
[its releases on GitHub](https://github.com/ravenskeep-app/releases/releases) for a new version
when it starts, to download the speech model (from Hugging Face) and whisper.cpp (from GitHub),
to download the voice model (from GitHub) if you turn on **Tag speakers by voice**, and to sign
in to Discord if you turn on speaker names.

This website has no analytics, sets no cookies and loads nothing from other sites. It's served
by GitHub Pages.
