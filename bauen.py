#!/usr/bin/env python3
"""Baut aus den Dateien in src/ die fertige index.html.   Aufruf: python3 bauen.py [Zieldatei]"""
import pathlib, subprocess, sys
HIER = pathlib.Path(__file__).parent
SRC = HIER / 'src'

def bauen(ziel=HIER / 'index.html'):
    lies = lambda name: (SRC / name).read_text(encoding='utf-8').rstrip('\n')
    js = '\n'.join(p.read_text(encoding='utf-8')[:-1] for p in sorted((SRC / 'js').glob('*.js')))
    seite = lies('seite.html').replace('<!-- STARTANIMATION -->', '    <script>\n' + lies('startanimation.js') + '\n    </script>')
    html = '\n'.join([lies('kopf.html'), '    <style>', lies('design.css'), '    </style>', '    <style id="tailwind">',
                      lies('tailwind.css'), '</style>', seite, '    <script>', js, '    </script>', lies('ende.html')]) + '\n'
    pathlib.Path(ziel).write_text(html, encoding='utf-8')
    return html

if __name__ == '__main__':
    print(len(bauen(*sys.argv[1:2])), 'Zeichen geschrieben')
