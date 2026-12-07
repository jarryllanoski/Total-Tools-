import re, subprocess, sys, os
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BASE = '7b12785'
viejo = subprocess.run(['git', 'show', BASE + ':panel.css'], capture_output=True, text=True, cwd=RAIZ).stdout
actual = open(os.path.join(RAIZ, 'panel.css')).read()
CABEZA = open(os.path.join(RAIZ, 'herramientas', 'clasico-paleta.css')).read()
FUERA = {'#garBadge.rojo'}
AJUSTES = {'.gar-rojo': {'color': '#ff7b72'}}
def reglas(css):
    css = re.sub(r'/\*.*?\*/','',css,flags=re.S)
    out = {}
    i = 0; prof = 0; ini = 0; sel = None
    while i < len(css):
        c = css[i]
        if c == '{':
            if prof == 0: sel = css[ini:i].strip(); cuerpo_ini = i+1
            prof += 1
        elif c == '}':
            prof -= 1
            if prof == 0:
                cuerpo = css[cuerpo_ini:i]
                if sel and not sel.startswith('@') and '{' not in cuerpo:
                    d = {}
                    for decl in cuerpo.split(';'):
                        if ':' in decl:
                            k, v = decl.split(':',1); d[k.strip()] = v.strip()
                    out.setdefault(sel, {}).update(d)
                ini = i+1; sel = None
        i += 1
    return out
COLOR = {'background','background-color','background-image','border-color','color','box-shadow','fill','stroke','outline-color','border','border-bottom','border-top','border-left','border-right','border-bottom-color','border-left-color','border-top-color','border-right-color','text-decoration-color','caret-color'}
V = reglas(viejo); A = reglas(actual)
PRE = 'html[data-estilo="clasico"][data-modo="oscuro"] '
lineas = []
for sel, dv in V.items():
    if sel.startswith(':root') or sel not in A or sel in FUERA: continue
    da = A[sel]
    props = {k: v for k, v in dv.items() if k in COLOR and da.get(k) != v}
    if not props: continue
    if any(k.startswith('border') and k not in ('border-color','border-bottom-color','border-left-color','border-top-color','border-right-color') for k in props):
        props = {k: v for k, v in props.items() if not (k.startswith('border') and re.search(r'\d+px', v) and da.get(k) and re.sub(r'(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|var\([^)]*\))','',v) != re.sub(r'(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|var\([^)]*\))','',da.get(k)))}
    props.update(AJUSTES.get(sel, {}))
    if not props: continue
    sels = ','.join(PRE + s.strip() for s in sel.split(','))
    lineas.append(sels + '{' + ';'.join(k + ':' + v for k, v in props.items()) + '}')
print(len(lineas), 'reglas', file=sys.stderr)
open(os.path.join(RAIZ, 'panel', 'pantalla', 'clasico.css'), 'w').write(CABEZA + '\n'.join(lineas) + '\n')
