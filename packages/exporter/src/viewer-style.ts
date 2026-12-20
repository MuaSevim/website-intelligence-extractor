// Stylesheet for the offline control center. Static text hashed into the page CSP; no external fonts, images or URLs.
// Design language: quiet instrument panel. Paper/graphite neutrals, hairline rules, 3px corners, one signal accent,
// monospace for metadata, no shadows or gradients. Light and dark are both first-class.
export const viewerStyle = String.raw`
:root{color-scheme:light dark;--bg:#f6f5f2;--panel:#fff;--side:#efede8;--ink:#15140f;--ink2:#3a3830;--muted:#76736a;--line:#e3e0d8;--line2:#d2cfc5;--accent:#c8400f;--accent-ink:#fff;--ok:#1d7a4a;--warn:#9a6500;--bad:#b3261e;--wash:#f0eee9;--check:#e8e6e0;--sans:system-ui,-apple-system,"Segoe UI Variable Text","Segoe UI",Roboto,"Helvetica Neue",sans-serif;--mono:ui-monospace,"Cascadia Mono","SF Mono",Consolas,Menlo,monospace}
@media (prefers-color-scheme:dark){:root{--bg:#0e0e0c;--panel:#151513;--side:#121210;--ink:#f0eee8;--ink2:#cfcdc4;--muted:#8d8a80;--line:#262522;--line2:#363531;--accent:#ff6a35;--accent-ink:#120a05;--ok:#4cc88a;--warn:#e8b04a;--bad:#ff8479;--wash:#1b1b18;--check:#1d1d1a}}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:14.5px/1.55 var(--sans);-webkit-font-smoothing:antialiased;font-feature-settings:"tnum" 1}
a{color:var(--ink);text-decoration-color:var(--line2);text-underline-offset:3px}a:hover{text-decoration-color:var(--accent);color:var(--accent)}
code,pre,.mono{font-family:var(--mono)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.app{display:grid;grid-template-columns:15.5rem minmax(0,1fr);min-height:100vh}
.side{position:sticky;top:0;height:100vh;overflow:auto;background:var(--side);border-right:1px solid var(--line);display:flex;flex-direction:column;padding:1.25rem 0 1rem}
.brand{display:flex;align-items:center;gap:.6rem;padding:0 1.25rem 1.1rem;font:600 .78rem/1 var(--mono);letter-spacing:.14em;text-transform:uppercase}
.mark{width:.8rem;height:.8rem;background:var(--accent);display:inline-block;clip-path:polygon(0 0,100% 0,100% 55%,55% 55%,55% 100%,0 100%)}
.site{padding:1rem 1.25rem;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.eyebrow{font:500 .68rem/1.2 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:0 0 .5rem}
.host{font-weight:600;font-size:1rem;overflow-wrap:anywhere;letter-spacing:-.01em}
.sstat{display:flex;align-items:center;gap:.45rem;margin-top:.5rem;font:500 .72rem/1.2 var(--mono);color:var(--muted);text-transform:uppercase;letter-spacing:.08em}
.sstat i{width:.5rem;height:.5rem;border-radius:50%;background:var(--muted);display:inline-block}.sstat.success i{background:var(--ok)}.sstat.partial i{background:var(--warn)}.sstat.failed i{background:var(--bad)}
nav.tabs{display:flex;flex-direction:column;padding:.8rem .6rem;gap:1px;flex:1}
nav.tabs a{display:grid;grid-template-columns:1.7rem 1fr auto;align-items:baseline;padding:.46rem .65rem;border-radius:3px;text-decoration:none;color:var(--ink2);font-weight:500;font-size:.9rem}
nav.tabs a .ix{font:500 .68rem/1 var(--mono);color:var(--muted)}nav.tabs a .ct{font:500 .72rem/1 var(--mono);color:var(--muted)}
nav.tabs a:hover{background:var(--wash);color:var(--ink)}
nav.tabs a[aria-current=page]{background:var(--ink);color:var(--bg)}nav.tabs a[aria-current=page] .ix,nav.tabs a[aria-current=page] .ct{color:inherit;opacity:.65}
.sidefoot{padding:.9rem 1.25rem 0;border-top:1px solid var(--line);font-size:.74rem;color:var(--muted);line-height:1.45}
.content{min-width:0;display:flex;flex-direction:column}
main{width:100%;max-width:70rem;padding:2.2rem 2.4rem 3rem}
h1{font-size:clamp(1.7rem,3.2vw,2.5rem);line-height:1.08;letter-spacing:-.025em;font-weight:650;margin:.1rem 0 .7rem;overflow-wrap:anywhere}
h2{font:600 .72rem/1.2 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:2.4rem 0 .8rem;padding-bottom:.55rem;border-bottom:1px solid var(--line)}
h3{font-size:.95rem;margin:.1rem 0 .3rem;letter-spacing:-.005em}
.lead{color:var(--ink2);max-width:46rem;font-size:1.02rem;margin:.2rem 0 1rem}
.meta{display:flex;flex-wrap:wrap;gap:.3rem 1.4rem;font:500 .76rem/1.4 var(--mono);color:var(--muted);margin:.2rem 0 1.4rem}.meta a{color:var(--muted)}
.card{background:var(--panel);border:1px solid var(--line);border-radius:3px;padding:1rem 1.1rem;min-width:0}
.grid{display:grid;gap:.8rem;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr))}.grid.wide{grid-template-columns:repeat(auto-fill,minmax(21rem,1fr))}
.grid.stats{grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:3px;overflow:hidden}
@media (max-width:760px){.grid.stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
.banner{display:flex;gap:.8rem;align-items:flex-start;border:1px solid var(--line);border-left:3px solid var(--muted);border-radius:3px;padding:.8rem 1rem;margin:1rem 0 1.4rem;background:var(--panel)}
.banner .dot{display:none}
.banner.success{border-left-color:var(--ok)}.banner.partial{border-left-color:var(--warn)}.banner.failed{border-left-color:var(--bad)}
.banner b{font-weight:600}
.card.stat{border:0;border-radius:0;padding:1rem 1.1rem 1.05rem;cursor:pointer;text-align:left;font:inherit;color:inherit;background:var(--panel)}
.stat:hover{background:var(--wash)}.stat .n{font:600 2rem/1 var(--sans);letter-spacing:-.03em}.stat .l{font:500 .7rem/1.3 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin-top:.5rem}
button,.btn{font:inherit;font-weight:500;font-size:.88rem;border:1px solid var(--line2);background:var(--panel);color:var(--ink);padding:.42rem .85rem;border-radius:3px;cursor:pointer;text-decoration:none;display:inline-block}
button:hover,.btn:hover{border-color:var(--ink);color:var(--ink)}
button.primary{background:var(--ink);color:var(--bg);border-color:var(--ink)}button.primary:hover{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
input[type=search],select{font:inherit;font-size:.9rem;padding:.5rem .75rem;border:1px solid var(--line2);border-radius:3px;background:var(--panel);color:var(--ink);min-width:0}input[type=search]{width:min(100%,24rem)}
input[type=search]:focus,select:focus{border-color:var(--ink);outline:none}
.bar{display:flex;gap:.6rem;flex-wrap:wrap;align-items:center;margin:.4rem 0 1.1rem}.bar label{display:flex;gap:.4rem;align-items:center;color:var(--muted);font-size:.85rem}
.chip{display:inline-block;border:1px solid var(--line2);color:var(--muted);border-radius:2px;padding:.08rem .4rem;font:500 .66rem/1.5 var(--mono);letter-spacing:.07em;text-transform:uppercase;white-space:nowrap}
.chip.inf{border-color:var(--warn);color:var(--warn)}.chip.ok{border-color:var(--ok);color:var(--ok)}
.chips{display:flex;gap:0;flex-wrap:wrap;margin-bottom:.8rem}.chips button{border-radius:0;margin-right:-1px;padding:.38rem .8rem;font-size:.82rem}.chips button:first-child{border-radius:3px 0 0 3px}.chips button:last-child{border-radius:0 3px 3px 0;margin-right:0}
.chips button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink);position:relative}
.swatch{padding:0;overflow:hidden;cursor:pointer;text-align:left;display:flex;flex-direction:column}.swatch .info{flex:1}.swatch:hover{border-color:var(--ink)}
.swatch .chipbox{height:5.4rem;background:repeating-conic-gradient(var(--check) 0 25%,transparent 0 50%) 0 0/14px 14px;border-bottom:1px solid var(--line)}.swatch .chipbox i{display:block;height:100%}
.swatch .info{padding:.65rem .85rem .75rem}.swatch .hex{font:600 .9rem/1.2 var(--mono);letter-spacing:.02em;text-transform:uppercase}
.small{font-size:.8rem;color:var(--muted)}.tight{margin:.15rem 0}
.tile{padding:0;overflow:hidden;cursor:pointer;text-align:left;display:flex;flex-direction:column}.tile:hover{border-color:var(--ink)}
.tile .thumb{height:9.5rem;background:repeating-conic-gradient(var(--check) 0 25%,transparent 0 50%) 0 0/14px 14px;display:flex;align-items:center;justify-content:center;overflow:hidden;border-bottom:1px solid var(--line)}
.tile .thumb img{max-width:100%;max-height:100%;object-fit:contain}.tile .thumb .aa{font:600 2.2rem/1 var(--sans);color:var(--muted);letter-spacing:-.04em}
.tile .cap{padding:.6rem .8rem .7rem}.tile .cap b{display:block;overflow-wrap:anywhere;font:500 .78rem/1.3 var(--mono);color:var(--ink);margin-bottom:.15rem}
.shot{max-width:100%;border:1px solid var(--line2);border-radius:3px;display:block}
table{border-collapse:collapse;width:100%;font-size:.86rem;background:var(--panel);border:1px solid var(--line);border-radius:3px}
th,td{text-align:left;padding:.5rem .75rem;border-bottom:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}tr:last-child td{border-bottom:0}
th{color:var(--muted);font:500 .66rem/1.2 var(--mono);letter-spacing:.12em;text-transform:uppercase;background:var(--wash)}
.card table{border:0}
.twocol{display:grid;grid-template-columns:minmax(14rem,19rem) minmax(0,1fr);gap:1.2rem;align-items:start}
@media (max-width:900px){.app{grid-template-columns:1fr}.side{position:static;height:auto;border-right:0;border-bottom:1px solid var(--line);padding-bottom:0}nav.tabs{flex-direction:row;overflow-x:auto;padding:.5rem .6rem}nav.tabs a{grid-template-columns:auto auto;gap:.4rem;white-space:nowrap}nav.tabs a .ct{display:none}.sidefoot{display:none}main{padding:1.4rem 1.1rem 2.4rem}.twocol{grid-template-columns:1fr}}
.outline{list-style:none;margin:0;padding:0}.outline li{padding:.32rem 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}.outline li:last-child{border-bottom:0}.l1{font-weight:650}.l2{padding-left:.5rem}.l3{padding-left:1.1rem;color:var(--ink2)}.l4,.l5,.l6{padding-left:1.8rem;color:var(--muted)}
.block{padding:.7rem 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}.block:last-child{border-bottom:0}.block .tags{display:flex;gap:.3rem;margin-top:.35rem;flex-wrap:wrap}
.detail{position:fixed;inset:0 0 0 auto;width:min(30rem,100%);background:var(--panel);border-left:1px solid var(--ink);padding:1.2rem 1.3rem;overflow:auto;z-index:10}.detail[hidden]{display:none}
.detail h2{margin-top:1.2rem;text-transform:none;letter-spacing:0;font:600 .95rem/1.3 var(--mono);color:var(--ink);overflow-wrap:anywhere}.detail dl{display:grid;grid-template-columns:6.5rem 1fr;gap:.4rem .8rem;margin:.8rem 0}.detail dt{color:var(--muted);font:500 .66rem/1.8 var(--mono);letter-spacing:.1em;text-transform:uppercase}.detail dd{margin:0;overflow-wrap:anywhere;font-size:.85rem}
.detail .preview{max-height:16rem;max-width:100%;display:block;margin:.8rem 0;background:repeating-conic-gradient(var(--check) 0 25%,transparent 0 50%) 0 0/14px 14px;border:1px solid var(--line);border-radius:3px}
#mediagrid.pvdark .thumb{background:#0b0b0a}#mediagrid.pvmid .thumb{background:#8a877d}
pre.json{background:var(--wash);border:1px solid var(--line);padding:.8rem;border-radius:3px;overflow:auto;max-height:22rem;font-size:.76rem;white-space:pre-wrap;overflow-wrap:anywhere;margin:.3rem 0 .6rem}
.row{display:flex;gap:.8rem;align-items:baseline;padding:.5rem .2rem;border-bottom:1px solid var(--line);cursor:pointer;overflow-wrap:anywhere;font-size:.88rem}.row:hover{background:var(--wash)}.row .t{flex:none;width:7.5rem;text-align:center}
.toast{position:fixed;bottom:1.4rem;left:50%;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:.5rem 1rem;border-radius:3px;z-index:20;font:500 .8rem var(--mono);letter-spacing:.04em}.toast[hidden]{display:none}
footer{max-width:70rem;width:100%;padding:1.2rem 2.4rem 2.4rem;color:var(--muted);font-size:.76rem;border-top:1px solid var(--line);margin-top:auto}
.empty{color:var(--muted);padding:1.4rem;text-align:center;border:1px dashed var(--line2);border-radius:3px;font-size:.88rem}
@media print{.side,.bar,.detail,.toast{display:none}.app{display:block}body{background:#fff;color:#000}}
`;
