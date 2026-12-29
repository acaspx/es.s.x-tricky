"""Print booth.js cue tables using FFmpeg and NumPy. Run from repo root.

Measure leading silence in 2 ms windows and keep a safety margin at either end.
Listen again after replacing a clip, especially words starting with a fricative.
"""
import json
import subprocess
from pathlib import Path

import numpy as np


def measure(path):
    audio = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'
    ])
    pcm = np.frombuffer(audio, np.float32)
    windows = pcm[:len(pcm) // 32 * 32].reshape(-1, 32)
    level = np.sqrt(np.mean(windows**2, axis=1))
    hits = np.flatnonzero(level > .0023)
    voiced = level[level > .016]
    if not len(voiced):
        raise ValueError(f'Check the level of {path}')
    start = max(0, int(hits[0] * 2) - 24)
    end = min(len(level) * 2, int(hits[-1] * 2) + 90)
    rms = np.sqrt(np.mean(voiced**2))
    gain = max(.74, min(1.18, round(.132 / float(rms), 2)))
    return [start, end - start, gain]


if __name__ == '__main__':
    for folder, key in [('booth', 'timing'), ('lines', 'riderTiming')]:
        paths = sorted((Path('assets') / folder).glob('*.mp3'))
        print('  const ' + key + ' = {')
        print(',\n'.join(f'    {clip.stem}: {json.dumps(measure(clip))}' for clip in paths))
        print('  };')
