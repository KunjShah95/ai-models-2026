# Voices the film with ElevenLabs, one request per subtitle line, each with its neighbours as context.
# usage: export ELEVENLABS_API_KEY=...  (never commit it)
#        python3 tools/film/voice.py <voice_id> <prefix> [line numbers]   e.g. JBFqnCBsd6RMkjVDRZzb g
import os; OUT = os.environ.get('OUT', '.')
import json, subprocess, sys, urllib.request
srt = open('media/film-voiceover.srt').read().strip().split('\n\n')
sec = lambda x: int(x[3:5])*60 + float(x[6:].replace(',', '.'))
say = {'GPT-5.5': 'GPT five point five', 'GPT-6 Astra': 'GPT six Astra', 'DeepSeek V4': 'DeepSeek V four', 'Kimi K3': 'Kimi K three',
       'ai-models-2026 dot pages dot dev': 'A.I. models twenty twenty-six, dot pages, dot dev.', 'released in 2026': 'released in twenty twenty-six',
       'One year of AI.': 'One year of A.I.', 'Every AI model': 'Every A.I. model', 'in 2026.': 'in twenty twenty-six.'}
lines = []
for b in srt:
    l = b.split('\n'); a, z = l[1].split(' --> '); t = ' '.join(l[2:])
    for k, v in say.items(): t = t.replace(k, v)
    lines.append((sec(a), sec(z), t))
voice, tag, only = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else None)
idx = [int(x) for x in only.split(',')] if only else range(len(lines))
for i in idx:
    body = {'text': lines[i][2], 'model_id': 'eleven_multilingual_v2',
            'voice_settings': {'stability': 0.55, 'similarity_boost': 0.8, 'style': 0.25, 'use_speaker_boost': True, 'speed': 1.0}}
    if i > 0: body['previous_text'] = lines[i-1][2]
    if i + 1 < len(lines): body['next_text'] = lines[i+1][2]
    req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128', data=json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json', 'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', 'proxy-injected')})
    open(f'{OUT}/{tag}{i:02d}.mp3', 'wb').write(urllib.request.urlopen(req).read())
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{OUT}/{tag}{i:02d}.mp3'], capture_output=True, text=True).stdout)
    print(i, f'slot {lines[i][1]-lines[i][0]:.2f}s', f'voice {d:.2f}s', 'OVER' if d > lines[i][1]-lines[i][0] + 0.3 else '', lines[i][2])
