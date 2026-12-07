#!/usr/bin/env python3
"""favicon-16/32/48.png → favicon.ico (kök klasör; eski tarayıcılar /favicon.ico arar)."""
import os
from PIL import Image
KOK = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
M = os.path.join(KOK, 'assets', 'marka')
im = [Image.open(os.path.join(M, f'favicon-{n}.png')).convert('RGBA') for n in (16, 32, 48)]
im[2].save(os.path.join(KOK, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)], append_images=im[:2])
print('favicon.ico')
