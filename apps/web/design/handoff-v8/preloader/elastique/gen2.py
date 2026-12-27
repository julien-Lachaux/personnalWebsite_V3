import json, math
FONTS='<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&amp;family=JetBrains+Mono:wght@400;500;700&amp;display=swap" rel="stylesheet">'
THEMES='''.el-root[data-theme="sombre"]{--el-bg:#101A21;--el-muted:#A9B6BE;--el-g:#152C2D;--el-gb:#4DFFB4;--el-v:#2D2750;--el-vb:rgba(189,176,242,.45);--el-o:#3C2B1B;--el-ob:rgba(255,165,82,.45);--el-gs:0 0 14px rgba(77,255,180,.5),inset 0 0 8px rgba(77,255,180,.18);--el-vs:4px 4px 0 #215D4B;--el-os:4px 4px 0 #734B27;--el-gf:drop-shadow(0 0 6px rgba(77,255,180,.5));--el-vf:drop-shadow(4px 4px 0 #215D4B);--el-of:drop-shadow(4px 4px 0 #734B27)}
.el-root[data-theme="clair"]{--el-bg:#E6EBE5;--el-muted:#4F5B5E;--el-g:#295B43;--el-gb:#295B43;--el-v:#DAD2EE;--el-vb:#14262B;--el-o:#FAE2CF;--el-ob:#8F4F00;--el-gs:2px 2px 0 #14262B;--el-vs:4px 4px 0 #215D4B;--el-os:4px 4px 0 #8F4F00;--el-gf:drop-shadow(2px 2px 0 #14262B);--el-vf:drop-shadow(4px 4px 0 #215D4B);--el-of:drop-shadow(4px 4px 0 #8F4F00)}'''
CAP="$ npm run julien-lachaux --cv"
T=6.2

REVEALS={
 # nom : liste (fraction de l'animation, proprietes) ; duree de l'animation
 "tampon":(0.6,[(0,"opacity:0;transform:scale(1.9) rotate(-10deg)"),(0.55,"opacity:1;transform:scale(.9) rotate(1deg)"),(0.78,"transform:scale(1.05) rotate(0deg)"),(1,"opacity:1;transform:none")]),
 "saut":(0.75,[(0,"opacity:0;transform:translateY(26px) scale(.5,.5)"),(0.4,"opacity:1;transform:translateY(-20px) scale(.88,1.15)"),(0.62,"transform:translateY(0) scale(1.14,.84)"),(0.8,"transform:translateY(-4px) scale(.97,1.04)"),(1,"opacity:1;transform:none")]),
 "neon":(1.3,[(0,"opacity:0;filter:brightness(.4)"),(0.18,"opacity:.85;filter:brightness(1.3)"),(0.3,"opacity:.25;filter:brightness(.6)"),(0.55,"opacity:1;filter:brightness(1.5)"),(0.68,"opacity:.55;filter:brightness(.8)"),(1,"opacity:1;filter:none")]),
 "frappe":(0.7,[(0,"opacity:1;clip-path:inset(-12px 100% -12px -12px round 12px)"),(1,"opacity:1;clip-path:inset(-12px -12px -12px -12px round 12px)")]),
 "glisse":(0.8,[(0,"opacity:0;transform:translateX(-70px) skewX(12deg)"),(0.5,"opacity:1;transform:translateX(10px) skewX(-6deg)"),(0.72,"transform:translateX(-4px) skewX(2deg)"),(0.88,"transform:translateX(1px)"),(1,"opacity:1;transform:none")]),
}
RV_START=3.85; RV_GAP=0.28
def reveal_css():
    out=[]
    for name,(dur,steps) in REVEALS.items():
        for who,sel,delay in (("d",'p[data-glow="hl"]:has(> span[data-pulse])',0),("s",'h1 > span[data-glow="neon"]',RV_GAP)):
            a=RV_START+delay
            first=steps[0][1]; last=steps[-1][1]
            fn="steps(12,end)" if name=="frappe" else "cubic-bezier(.3,.7,.4,1)"
            k=[f"0%,{a/T*100:.3f}%{{{first};animation-timing-function:{fn}}}"]
            for fr,props in steps[1:]:
                k.append(f"{(a+fr*dur)/T*100:.3f}%{{{props};animation-timing-function:{fn}}}")
            k.append(f"100%{{{last}}}")
            out.append(f"@keyframes el-rv-{name}-{who}{{"+"".join(k)+"}")
            out.append(f'.el-root[data-reveal="{name}"] {sel}{{animation:el-rv-{name}-{who} {T}s linear infinite both}}')
    return "\n".join(out)
def f2(x): return f"{x:.1f}".rstrip('0').rstrip('.')
def build(kind):
    hd = kind=="hd"
    W,H=(1920,1080) if hd else (390,844)
    S=80 if hd else 60
    gap=110 if hd else 72
    cy=H//2-S//2-20; yb=cy+S; X0=W/2
    if hd:
        spec=[('g',(0,0,1920,57),2),('v',(252,69,420,979),0),('v',(684,69,592,702),1),('v',(684,783,592,285),3),('o',(1288,69,380,317),4),('v',(1288,398,380,670),5)]
    else:
        spec=[('g',(0,713,390,131),2),('v',(0,0,390,713),3),('v',None,0),('o',None,1),('v',None,4)]
    n=len(spec); mid=(n-1)/2
    H1=2.4*S; H3=1.5*S
    rq=round(S*0.12); rc=S/2
    css=[]; tiles=[]
    for variant in ('a','b'):
        r_rest,r_air=(rq,rc) if variant=='a' else (rc,rq)
        for i,(c,final,rk) in enumerate(spec):
            rx=X0+(rk-mid)*gap
            H2=S*(2.2+0.8*(1-abs(rk-mid)/mid))
            st=0.03*rk
            # phases : (type, debut, fin, params)
            ph=[('rest',0,0.20,X0),
                ('antic',0.20,0.32,X0),('air',0.32,0.88,(X0,X0,H1)),('land',0.88,1.18,X0),
                ('antic',1.18,1.30,X0),('air',1.30,1.92,(X0,rx,H2)),('land',1.92,2.22,rx),
                ('rest',2.22,2.22+st,rx),
                ('antic',2.22+st,2.32+st,rx),('air',2.32+st,2.80+st,(rx,rx,H3))]
            Tf=2.32+st+0.3*0.48
            def state(t):
                for typ,a,b,p in ph:
                    if a<=t<=b+1e-9 and b>a or (typ=='rest' and a<=t<=b):
                        q=(t-a)/(b-a) if b>a else 0
                        if typ=='rest': return p,yb,S,S,r_rest
                        if typ=='antic':
                            k=0.30*math.sin(q*math.pi/2); return p,yb,S*(1+k),S*(1-k),r_rest
                        if typ=='air':
                            x0,x1,hh=p; v=1-2*q; e=0.38*math.exp(-q/0.2)*math.cos(2*math.pi*q/0.45)+0.28*max(0,-v)**2
                            m=min(1,q/0.3); m=m*m*(3-2*m)
                            return x0+(x1-x0)*q, yb-4*hh*q*(1-q), S*(1-0.6*e), S*(1+e), r_rest+(r_air-r_rest)*(1-m) if False else r_air+(r_rest-r_air)*(1-m)
                        if typ=='land':
                            tau=t-a; k=0 if q>=1 else 0.32*math.exp(-tau/0.08)*math.cos(2*math.pi*tau/0.19)
                            m=min(1,tau/0.12); m=1-(1-m)**2
                            return p,yb,S*(1+k),S*(1-k),r_air+(r_rest-r_air)*m
                return None
            times=set()
            for typ,a,b,p in ph:
                times.add(round(a,4)); times.add(round(b,4))
                if typ in('air','land','antic'):
                    k=1
                    while a+0.03*k<b-0.005: times.add(round(a+0.03*k,4)); k+=1
            kf=[]
            for t in sorted(times):
                if t>Tf+1e-6: continue
                x,bot,w,h,r=state(t)
                op=1 if (i==0 or t>=1.30) else 0
                extra=';transform:none' if t==0 else ''
                kf.append(f"{t/T*100:.3f}%{{left:{f2(x-w/2)}px;top:{f2(bot-h)}px;width:{f2(w)}px;height:{f2(h)}px;border-radius:{f2(r)}px;opacity:{op}{extra}}}")
            # envol : part de l'etat en l'air, sans arret ; vers le bas = chute (gravite) ; petits arcs
            x0,b0,w0,h0,r0=state(Tf); y0=b0-h0/2
            v0=-4*H3*(1-2*0.3)/0.48
            sgn=1 if rk%2==0 else -1
            D=0.72 if final else 0.55
            if final:
                l,tp,w1,h1=final; r1=6 if hd else 0; x1=l+w1/2; y1=tp+h1/2
            else:
                w1=h1=S; r1=r0; x1=x0+sgn*S*0.8; y1=y0+S*4
            down=y1>y0
            dist=math.hypot(x1-x0,y1-y0); A=min(0.18*dist,2.2*S)*sgn
            nx,ny=(-(y1-y0)/dist,(x1-x0)/dist) if dist else (0,0)
            n=int(D/0.03)
            for k in range(1,n+1):
                u=k/n; t=Tf+D*u; sm=u*u*(3-2*u)
                if down:
                    y=y0+v0*D*u+((y1-y0)-v0*D)*u*u; x=x0+(x1-x0)*u
                else:
                    h00=2*u**3-3*u**2+1; h10=u**3-2*u**2+u; h01=-2*u**3+3*u**2
                    y=h00*y0+h10*D*v0+h01*y1; x=x0+(x1-x0)*sm
                arc=A*math.sin(math.pi*u)
                x+=nx*arc; y+=ny*arc
                w=w0+(w1-w0)*sm; h=h0+(h1-h0)*sm; r=r0+(r1-r0)*sm
                if final:
                    tr='transform:none'; op=1
                else:
                    tr=f'transform:scale({f2(1-u)}) rotate({f2(60*u*sgn)}deg)'; op=f2(1-u*u)
                last = k==n
                pct=f"{t/T*100:.3f}%" + (",100%" if last else "")
                kf.append(f"{pct}{{left:{f2(x-w/2)}px;top:{f2(y-h/2)}px;width:{f2(w)}px;height:{f2(h)}px;border-radius:{f2(r)}px;opacity:{op};{tr}}}")
            css.append(f"@keyframes el-{variant}{i}{{"+"".join(kf)+"}")
            if variant=='a':
                airs=[(a,b,p) for typ,a,b,p in ph if typ=='air']
                def neck(t):
                    for hi,(a,b,p) in enumerate(airs):
                        if hi==0 and i!=0: continue
                        q=(t-a)/(b-a)
                        if 0<q<=0.30:
                            x,bot,w,h,r=state(t); xb=p[0]
                            if q<=0.2:
                                u=q/0.2; yt=bot; wt=w*0.42*(1-0.3*u); wb=S*(1.15-0.45*u); wm=S*0.5*(1-u)**1.6+2; op=1
                            else:
                                u=(q-0.2)/0.1; yt=bot+(yb-bot)*u; wt=3*(1-u); wb=S*0.7*(1-u); wm=2*(1-u); op=1-u
                            return x,yt,wt,xb,wb,wm,op
                    return None
                def path(x,yt,wt,xb,wb,wm):
                    ybb=yb; xm=(x+xb)/2; ym=(yt+ybb)/2; hs=ybb-yt
                    tl,tr=x-wt/2,x+wt/2; ml,mr=xm-wm/2,xm+wm/2; bl,br=xb-wb/2,xb+wb/2
                    g=lambda v: f2(v)
                    fill=(f"M{g(tl)} {g(yt)}C{g(tl*.4+ml*.6)} {g(yt)} {g(ml)} {g(ym-.35*hs)} {g(ml)} {g(ym)}"
                          f"C{g(ml)} {g(ym+.35*hs)} {g(bl*.4+ml*.6)} {g(ybb)} {g(bl)} {g(ybb)}"
                          f"L{g(br)} {g(ybb)}C{g(br*.4+mr*.6)} {g(ybb)} {g(mr)} {g(ym+.35*hs)} {g(mr)} {g(ym)}"
                          f"C{g(mr)} {g(ym-.35*hs)} {g(tr*.4+mr*.6)} {g(yt)} {g(tr)} {g(yt)}Z")
                    stroke=(f"M{g(tl)} {g(yt)}C{g(tl*.4+ml*.6)} {g(yt)} {g(ml)} {g(ym-.35*hs)} {g(ml)} {g(ym)}"
                          f"C{g(ml)} {g(ym+.35*hs)} {g(bl*.4+ml*.6)} {g(ybb)} {g(bl)} {g(ybb)}"
                          f"M{g(br)} {g(ybb)}C{g(br*.4+mr*.6)} {g(ybb)} {g(mr)} {g(ym+.35*hs)} {g(mr)} {g(ym)}"
                          f"C{g(mr)} {g(ym-.35*hs)} {g(tr*.4+mr*.6)} {g(yt)} {g(tr)} {g(yt)}")
                    return fill,stroke
                nf=[];ns=[]
                nt=set(times)
                for a,b,p in airs:
                    k=0
                    while a+0.015*k<=a+0.31*(b-a): nt.add(round(a+0.015*k,4)); k+=1
                    nt.add(round(a+0.3*(b-a),4)+0.0001); nt.add(round(a+0.3*(b-a)+0.02,4))
                for t in sorted(nt):
                    if t>Tf+1e-6: continue
                    nk=neck(t)
                    if nk:
                        x,yt,wt,xb,wb,wm,op=nk
                    else:
                        x,yt,wt,xb,wb,wm,op=X0,yb,0,X0,0,0,0
                    fp,sp=path(x,yt,wt,xb,wb,wm)
                    nf.append(f'{t/T*100:.3f}%{{d:path("{fp}");opacity:{f2(op)}}}')
                    ns.append(f'{t/T*100:.3f}%{{d:path("{sp}");opacity:{f2(op)}}}')
                fp,sp=path(X0,yb,0,X0,0,0)
                nf.append(f'{(Tf+0.01)/T*100:.3f}%,100%{{d:path("{fp}");opacity:0}}'); ns.append(f'{(Tf+0.01)/T*100:.3f}%,100%{{d:path("{sp}");opacity:0}}')
                css.append(f"@keyframes el-nf{i}{{"+"".join(nf)+"}")
                css.append(f"@keyframes el-ns{i}{{"+"".join(ns)+"}")
            css.append(f'.el-root[data-forme="{variant}"] .el-t{i}{{animation-name:el-{variant}{i}}}')
    for i,(c,_,_) in enumerate(spec):
        tiles.append(f'<svg class="el-neck" width="{W}" height="{H}" viewBox="0 0 {W} {H}" style="filter: var(--el-{c}f)"><path class="el-nfill" style="animation-name: el-nf{i}; fill: var(--el-{c})"></path><path class="el-nstroke" style="animation-name: el-ns{i}; stroke: var(--el-{c}b)"></path></svg><span class="el-tile el-t{i}" style="animation-name: el-{{{{forme}}}}{i}; background: var(--el-{c}); border: 1.5px solid var(--el-{c}b); box-shadow: var(--el-{c}s)"></span>')
    tiles=tiles[1:]+[tiles[0]]
    imp=lambda th: f'<dc-import name="S-{"fullhd-1920" if hd else "mobile-390"}-{th}" hint-size="{W}px,{H}px"></dc-import>'
    props={"theme":{"editor":"enum","options":["sombre","clair"],"default":"sombre"},
           "forme":{"editor":"enum","options":["a","b"],"default":"b"},
           "pastilles":{"editor":"enum","options":["aucune","tampon","saut","neon","frappe","glisse"],"default":"neon"},
           "$preview":{"width":W,"height":H}}
    return f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Préloader {"full HD" if hd else "mobile"} — sauts élastiques</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>
body{{margin:0}}
{THEMES}
.el-neck{{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}}
.el-nfill,.el-nstroke{{animation-duration:{T}s;animation-timing-function:linear;animation-iteration-count:infinite;animation-fill-mode:both}}
.el-nstroke{{fill:none;stroke-width:1.5}}
.el-tile{{position:absolute;display:block;box-sizing:border-box;animation-duration:{T}s;animation-timing-function:linear;animation-iteration-count:infinite;animation-fill-mode:both}}
@keyframes el-ov{{0%,{3.36/T*100:.2f}%{{opacity:1;visibility:visible}}{3.90/T*100:.2f}%,100%{{opacity:0;visibility:hidden}}}}
@keyframes el-cap{{0%,{2.5/T*100:.2f}%{{opacity:1}}{2.9/T*100:.2f}%,100%{{opacity:0}}}}
@keyframes el-blink{{50%{{opacity:0}}}}
{chr(10).join(css)}
{reveal_css()}
@media (prefers-reduced-motion:reduce){{.el-ov{{display:none}}.el-root p[data-glow],.el-root h1 > span[data-glow]{{animation:none!important}}}}
</style>
</helmet>
<div class="el-root" data-forme="{{{{forme}}}}" data-reveal="{{{{pastilles}}}}" data-theme="{{{{theme}}}}" style="width: {W}px; height: {H}px; position: relative; overflow: hidden">
<div style="position: absolute; inset: 0; z-index: 0; isolation: isolate">
<sc-if value="{{{{dark}}}}" hint-placeholder-val="{{{{ true }}}}">{imp("sombre")}</sc-if>
<sc-if value="{{{{light}}}}" hint-placeholder-val="{{{{ false }}}}">{imp("clair")}</sc-if>
</div>
<div class="el-ov" role="status" aria-label="Chargement du site" style="position: absolute; inset: 0; z-index: 10; background: var(--el-bg); animation: el-ov {T}s infinite both">
<div aria-hidden="true">
{chr(10).join(tiles)}
<p lang="en" style="position: absolute; left: 0; right: 0; top: {cy+S+70}px; margin: 0; text-align: center; font-family: 'JetBrains Mono', monospace; font-size: {15 if hd else 14}px; color: var(--el-muted); animation: el-cap {T}s infinite both">{CAP}<span style="animation: el-blink 1s steps(1) infinite">▌</span></p>
</div>
</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{json.dumps(props,ensure_ascii=False).replace("&","&amp;").replace("'","&#39;")}'>
class Component extends DCLogic {{
  renderVals() {{
    const theme = this.props.theme ?? 'sombre';
    const forme = this.props.forme === 'a' ? 'a' : 'b';
    const pastilles = this.props.pastilles ?? 'neon';
    return {{ theme, forme, pastilles, dark: theme === 'sombre', light: theme === 'clair' }};
  }}
}}
</script>
</body>
</html>
'''
P='/home/user/canvas/project/'
open(P+'Elas-hd.dc.html','w').write(build('hd'))
open(P+'Elas-mobile.dc.html','w').write(build('mobile'))
for kind,w,h in (('hd',1920,1080),('mobile',390,844)):
    for f,th,rv in [('b','sombre','neon-base'),('b','clair','neon-base')]+[('b','sombre',r) for r in REVEALS]:
            suf='' if rv=='neon-base' else '-'+rv
            rv='neon' if rv=='neon-base' else rv
            open(P+f'Elas-{kind}-{f}-{th}{suf}.dc.html','w').write(f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Sauts élastiques {kind} {f.upper()} — {th} — pastilles {rv}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>body{{margin:0}}</style>
</helmet>
<div style="width: {w}px; height: {h}px">
<dc-import name="Elas-{kind}" theme="{th}" forme="{f}" pastilles="{rv}" hint-size="{w}px,{h}px"></dc-import>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
''')
