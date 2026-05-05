import sys
import json
import numpy as np
import argparse
from faster_whisper import WhisperModel

def transcribe_stream(model_name='Systran/faster-whisper-tiny.en', device='cpu', format='wav'):
    # Load model with reasonable defaults for speed
    model = WhisperModel(model_name, device=device, compute_type="float32")
    
    print(json.dumps({"status": "ready"}))
    sys.stdout.flush()

    if format == 'raw':
        buffer = []
        processed_until = 0.0
        # For live feedback, we only need to look at the last ~30 seconds
        MAX_LIVE_CONTEXT = 16000 * 30 
        
        try:
            while True:
                # Read PCM data (16kHz s16le = 32000 bytes/sec)
                # We read in smaller chunks for responsiveness
                chunk = sys.stdin.buffer.read(16000) # 0.5 seconds
                if not chunk:
                    break
                
                audio_chunk = np.frombuffer(chunk, dtype=np.int16).astype(np.float32) / 32768.0
                buffer.extend(audio_chunk)
                
                # Only transcribe if we have at least 1 second of NEW audio
                if len(buffer) - (processed_until * 16000) > 16000:
                    # For stability, we transcribe the whole buffer but it gets slow.
                    # Optimized: transcribe only what's needed or use segments info.
                    # To keep it simple but faster, we limit the context for the model
                    context_start = max(0, len(buffer) - MAX_LIVE_CONTEXT)
                    audio_array = np.array(buffer[context_start:])
                    
                    segments, _ = model.transcribe(audio_array, beam_size=1) # beam_size=1 for speed
                    
                    for segment in segments:
                        # Adjust segment timing relative to the whole buffer
                        global_start = (context_start / 16000.0) + segment.start
                        global_end = (context_start / 16000.0) + segment.end
                        
                        if global_start >= processed_until - 0.5: # 0.5s overlap for stability
                            print(json.dumps({
                                'text': segment.text,
                                'start': global_start,
                                'end': global_end,
                            }))
                            sys.stdout.flush()
                            processed_until = global_end
                            
        except Exception as e:
            print(json.dumps({"error": str(e)}))
            sys.stdout.flush()
    else:
        # Standard WAV processing
        try:
            segments, _ = model.transcribe(sys.stdin.buffer, beam_size=5)
            for segment in segments:
                print(json.dumps({
                    'text': segment.text,
                    'start': segment.start,
                    'end': segment.end,
                }))
                sys.stdout.flush()
        except Exception as e:
            print(json.dumps({"error": str(e)}))
            sys.stdout.flush()

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--format", default="wav", choices=["wav", "raw"])
    parser.add_argument("--model", default="Systran/faster-whisper-tiny.en")
    args = parser.parse_args()
    
    transcribe_stream(model_name=args.model, format=args.format)
