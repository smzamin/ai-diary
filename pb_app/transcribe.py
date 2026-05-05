import argparse
import json
import sys
from faster_whisper import WhisperModel

parser = argparse.ArgumentParser(description='Local speech-to-text with faster-whisper')
parser.add_argument('--audio', required=True, help='Path to the audio file')
parser.add_argument('--model', default='Systran/faster-whisper-tiny.en', help='HuggingFace model name')
parser.add_argument('--device', default='cpu', help='Computation device to use (cpu, cuda)')
args = parser.parse_args()

model = WhisperModel(args.model, device=args.device)
segments, _ = model.transcribe(args.audio, beam_size=5)

for segment in segments:
    print(json.dumps({
        'text': segment.text,
        'start': segment.start,
        'end': segment.end,
    }))
    sys.stdout.flush()
