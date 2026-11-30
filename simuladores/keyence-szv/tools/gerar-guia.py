#!/usr/bin/env python3
"""GUIA.md -> public/guia.html (botão "Guia" da tela) e copia guia/ para public/guia/."""
import os, shutil, markdown
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
md = open(os.path.join(raiz, 'GUIA.md'), encoding='utf-8').read()
corpo = markdown.markdown(md, extensions=['tables'])
css = """body{margin:0;background:#fff;color:#1d2125;font:15px/1.55 'Segoe UI',Arial,sans-serif}.g-body{max-width:980px;margin:0 auto;padding:18px 26px 60px}
h1{font-size:24px;border-bottom:3px solid #F2B705;padding-bottom:6px}h2{font-size:19px;margin-top:30px;border-bottom:1px solid #ddd;padding-bottom:4px}h3{font-size:16px}
.g-body img{max-width:100%;height:auto;border:1px solid #d6d9dc;border-radius:6px;margin:6px 0}table{border-collapse:collapse;width:100%;font-size:13.5px;margin:8px 0;display:block;overflow-x:auto}
td,th{border:1px solid #d3d7da;padding:5px 8px;text-align:left;vertical-align:top}th{background:#f1f3f4}code{background:#f3f3f1;padding:1px 4px;border-radius:3px}blockquote{margin:10px 0;padding:6px 14px;border-left:4px solid #F2B705;background:#fffbe9}"""
html = f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Guia - SZ-V32N</title><style>{css}</style></head><body><div class="g-body">{corpo}</div></body></html>'
open(os.path.join(raiz, 'public', 'guia.html'), 'w', encoding='utf-8').write(html)
dst = os.path.join(raiz, 'public', 'guia')
shutil.rmtree(dst, ignore_errors=True); shutil.copytree(os.path.join(raiz, 'guia'), dst)
print('public/guia.html gerado')
