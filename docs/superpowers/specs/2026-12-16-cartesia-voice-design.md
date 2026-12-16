# Cartesia as a voice provider

## Intent
The owner also uses voices from play.cartesia.ai and wants to use one for videos, choosing and changing the voice ID in the dashboard.

## Approaches
- **Picked per brand (chosen).** `TTS_PROVIDER=cartesia` on a brand. The channel voice changes only when the owner chooses it.
- **Automatic backup for ElevenLabs.** Rejected: a channel could change voice without the owner choosing it.

## Design
- Settings: `CARTESIA_API_KEY` (shared secret), `CARTESIA_VOICE_ID` and `CARTESIA_SPEED` (0.6-1.5, default 1) per brand.
- Model fixed to `sonic-3.6` (supports Bangla).
- `POST /tts/sse` with `add_timestamps`: the only route with word timings. It returns raw PCM, which ffmpeg turns into the scene MP3.
- Language is sent as `bn` / `en` / `hi` from the brand's language, otherwise left out.
- ElevenLabs delivery tags are not sent.
- A failure behaves like ElevenLabs: the whole video is redone with the Edge voice, with the loud warning.
- `auto` is unchanged: it never picks Cartesia.
- "Test Cartesia" button checks the shared key.

## Not doing
Voice picker listing the Cartesia library, emotion controls (English only), cloning.

## Checked
2026-12-16: a one-line request with the owner's key and voice returned Bangla word timings.
