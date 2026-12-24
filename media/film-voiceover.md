# Voiceover: "AI in 2026, in one minute"

Voiced by ElevenLabs ("George", eleven_multilingual_v2) and mixed into `ai-models-2026-film.mp4`. Each line is generated with its neighbours as context, so it reads as one continuous take, then placed to the frame; most lines start a beat before their caption. Subtitles with the same timing: `film-voiceover.srt`.

| Time | Heard in the film | On screen |
| --- | --- | --- |
| 0:00.2–0:03.0 | Twenty twenty-six. One year of AI. | "2026" title card |
| 0:04.2–0:07.0 | Every lab is a line. Every release is a stop. | "Every lab is a line." |
| 0:11.6–0:12.7 | Let's ride. | The ride begins at January |
| 0:13.1–0:15.8 | February twelfth: five releases in a single day. | "Five releases in one day." |
| 0:18.7–0:23.7 | April. GPT-5.5. A day later, DeepSeek V4. | "Two flagships, a day apart." |
| 0:23.9–0:29.0 | July. Inkling, then Kimi K3. Two open models, two days. | "Open weights keep coming." |
| 0:29.2–0:31.9 | September third. GPT-6 Astra. | "GPT-6 Astra." |
| 0:35.8–0:36.8 | The busiest month. | "December: 49 releases." |
| 0:37.0–0:40.7 | Pull back, and the year becomes a map. Fourteen lines. | The map, from above |
| 0:44.9–0:49.2 | Bend it, and it becomes a clock. The year runs clockwise from the top. | The ring |
| 0:50.7–0:53.5 | Models you can download: sixteen in the first half. | 16 and 45 count up |
| 0:55.9–1:00.1 | Every AI model released in 2026. Ride it yourself. | End card, fade to black |

The dataset grew after the narration was recorded, so the phrases that quoted old totals are muted and the captions carry those numbers. To voice them again, record these lines with `tools/film/voice.py`:

- 0:07.9: A hundred and ninety-one releases, from forty labs. Let's ride.
- 0:33.1: December. Forty-nine releases. The busiest month.
- 0:37.0: Pull back, and the year becomes a map. Fourteen lines. Forty labs. A hundred and ninety-one stops.
- 0:50.7: Models you can download: sixteen in the first half. Forty-five in the second.

Breaths with no voice: the music carries the camera between stations, swells into the map, and lands low hits on the cuts to the map (0:36), the ring (0:44) and the end card (0:56).

**Mix.** Voice: high-pass 80 Hz, +2 dB presence at 3.2 kHz, gentle compression, a short room reflection, −16 LUFS. Music (composed in code, `tools/film/music.py`): a pad that changes chord on each cut (Am9, Fmaj7, C, G6, Am9, Fmaj7♯11, C/E, G, Cmaj9), a soft 100 bpm rail pulse during the ride, a riser and three hits; −28 LUFS and ducked under the voice. Master: −16 LUFS integrated, −1.5 dBTP.

**Credits.** Voice generated with ElevenLabs (elevenlabs.io). The account used is on the free plan, which requires this credit and allows non-commercial use only; use a paid plan before using the film commercially.
