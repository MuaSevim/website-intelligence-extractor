// Stylesheet for the offline control center. Static text hashed into the page CSP; no external fonts, images or URLs.
export const viewerStyle = String.raw`
:root{color-scheme:light dark;--bg:#f5f6f9;--panel:#fff;--ink:#141a26;--muted:#5b6578;--line:#e1e5ee;--accent:#4f46e5;--accent-ink:#fff;--ok:#0f7a4d;--warn:#a15c00;--bad:#b3261e;--chip:#eef0f6;--shadow:0 1px 2px rgba(20,26,38,.06),0 8px 24px rgba(20,26,38,.06);--check:#e9ebf1}
@media (prefers-color-scheme:dark){:root{--bg:#0d1017;--panel:#161b26;--ink:#e8ecf5;--muted:#9aa5ba;--line:#262d3d;--accent:#8b8cff;--accent-ink:#0d1017;--ok:#4cd39b;--warn:#f2b45a;--bad:#ff8a80;--chip:#202737;--shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px rgba(0,0,0,.35);--check:#1d2330}}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--accent)}code,pre,.mono{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
.top{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--panel) 92%,transparent);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.top-in{max-width:76rem;margin:auto;padding:.7rem 1.2rem;display:flex;gap:1rem;align-items:center;flex-wrap:wrap}
.logo{font-weight:700;letter-spacing:.01em;white-space:nowrap}.logo b{color:var(--accent)}
.host{color:var(--muted);font-size:.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:22rem}
nav.tabs{display:flex;gap:.25rem;flex-wrap:wrap;margin-left:auto}
nav.tabs a{padding:.4rem .8rem;border-radius:999px;text-decoration:none;color:var(--muted);font-weight:600;font-size:.9rem}
nav.tabs a:hover{background:var(--chip);color:var(--ink)}nav.tabs a[aria-current=page]{background:var(--accent);color:var(--accent-ink)}
main{max-width:76rem;margin:auto;padding:1.4rem 1.2rem 4rem}
h1{font-size:clamp(1.6rem,3vw,2.3rem);line-height:1.15;margin:.2rem 0 .4rem}h2{font-size:1.15rem;margin:1.8rem 0 .7rem}h3{font-size:1rem;margin:.2rem 0}
.lead{color:var(--muted);max-width:50rem;margin:.2rem 0 .8rem}.meta{color:var(--muted);font-size:.85rem;display:flex;gap:.4rem 1.1rem;flex-wrap:wrap}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:1rem 1.1rem;box-shadow:var(--shadow);min-width:0}
.grid{display:grid;gap:.9rem;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr))}.grid.wide{grid-template-columns:repeat(auto-fill,minmax(21rem,1fr))}
.grid.stats{grid-template-columns:repeat(auto-fill,minmax(9.5rem,1fr))}
.banner{display:flex;gap:.8rem;align-items:flex-start;border-radius:14px;padding:.9rem 1.1rem;margin:1rem 0;border:1px solid var(--line);background:var(--panel)}
.banner .dot{width:.8rem;height:.8rem;border-radius:50%;margin-top:.45rem;flex:none}
.banner.success{border-color:var(--ok)}.banner.success .dot{background:var(--ok)}.banner.partial{border-color:var(--warn)}.banner.partial .dot{background:var(--warn)}.banner.failed{border-color:var(--bad)}.banner.failed .dot{background:var(--bad)}
.stat{cursor:pointer;text-align:left;font:inherit;color:inherit}.stat:hover{border-color:var(--accent)}.stat .n{font-size:1.9rem;font-weight:700;line-height:1.1}.stat .l{color:var(--muted);font-size:.85rem}
button,.btn{font:inherit;border:1px solid var(--line);background:var(--panel);color:var(--ink);padding:.45rem .85rem;border-radius:9px;cursor:pointer}button:hover,.btn:hover{border-color:var(--accent)}button.primary{background:var(--accent);color:var(--accent-ink);border-color:var(--accent);font-weight:600}
input[type=search],select{font:inherit;padding:.55rem .8rem;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--ink);min-width:0}input[type=search]{width:min(100%,26rem)}
.bar{display:flex;gap:.6rem;flex-wrap:wrap;align-items:center;margin:.6rem 0 1rem}.bar label{display:flex;gap:.35rem;align-items:center;color:var(--muted);font-size:.9rem}
.chip{display:inline-block;background:var(--chip);color:var(--muted);border-radius:999px;padding:.12rem .6rem;font-size:.78rem;font-weight:600}.chip.inf{background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)}.chip.ok{background:color-mix(in srgb,var(--ok) 16%,transparent);color:var(--ok)}
.chips{display:flex;gap:.4rem;flex-wrap:wrap}.chips button{border-radius:999px;padding:.25rem .8rem;font-size:.85rem}.chips button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.swatch{padding:0;overflow:hidden;cursor:pointer;text-align:left}.swatch .chipbox{border-bottom:1px solid var(--line);height:5.2rem;background:repeating-conic-gradient(var(--check) 0 25%,transparent 0 50%) 0 0/16px 16px}.swatch .chipbox i{display:block;height:100%}.swatch .info{padding:.6rem .8rem}.swatch .hex{font-weight:700}
.small{font-size:.82rem;color:var(--muted)}.tight{margin:.15rem 0}
.tile{padding:0;overflow:hidden;cursor:pointer;text-align:left;display:flex;flex-direction:column}.tile .thumb{height:10rem;background:repeating-conic-gradient(var(--check) 0 25%,transparent 0 50%) 0 0/16px 16px;display:flex;align-items:center;justify-content:center;overflow:hidden}.tile .thumb img{max-width:100%;max-height:100%;object-fit:contain}.tile .thumb .aa{font-size:2.4rem;font-weight:700;color:var(--muted)}.tile .cap{padding:.55rem .75rem}.tile .cap b{display:block;overflow-wrap:anywhere;font-size:.85rem}
.shot{max-width:100%;border-radius:10px;border:1px solid var(--line);display:block}
table{border-collapse:collapse;width:100%;font-size:.9rem}th,td{text-align:left;padding:.45rem .6rem;border-bottom:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}th{color:var(--muted);font-weight:600;font-size:.8rem}
.twocol{display:grid;grid-template-columns:minmax(14rem,20rem) 1fr;gap:1.2rem;align-items:start}@media (max-width:820px){.twocol{grid-template-columns:1fr}.host{display:none}nav.tabs{margin-left:0}}
.outline{list-style:none;margin:0;padding:0}.outline li{padding:.28rem 0;border-bottom:1px dashed var(--line)}.l1{font-weight:700}.l3{padding-left:1rem}.l4,.l5,.l6{padding-left:2rem;color:var(--muted)}.l2{padding-left:.4rem}
.block{padding:.55rem 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}.block .tags{display:flex;gap:.3rem;margin-top:.25rem;flex-wrap:wrap}
.detail{position:fixed;inset:0 0 0 auto;width:min(30rem,100%);background:var(--panel);border-left:1px solid var(--line);box-shadow:var(--shadow);padding:1.1rem;overflow:auto;z-index:10}.detail[hidden]{display:none}.detail dl{display:grid;grid-template-columns:7rem 1fr;gap:.35rem .8rem;margin:.8rem 0}.detail dt{color:var(--muted)}.detail dd{margin:0;overflow-wrap:anywhere}.detail .preview{max-height:16rem;max-width:100%;display:block;margin:.6rem 0;background:repeating-conic-gradient(var(--check) 0 25%,transparent 0 50%) 0 0/16px 16px;border-radius:8px}
#mediagrid.pvdark .thumb{background:#10131a}#mediagrid.pvmid .thumb{background:#8a93a6}
pre.json{background:var(--chip);padding:.7rem;border-radius:9px;overflow:auto;max-height:22rem;font-size:.78rem;white-space:pre-wrap;overflow-wrap:anywhere}
.row{display:flex;gap:.7rem;align-items:baseline;padding:.5rem 0;border-bottom:1px solid var(--line);cursor:pointer;overflow-wrap:anywhere}.row .t{flex:none;width:7rem}
.toast{position:fixed;bottom:1.2rem;left:50%;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:.5rem 1rem;border-radius:999px;z-index:20;font-weight:600}.toast[hidden]{display:none}
footer{max-width:76rem;margin:auto;padding:1rem 1.2rem 3rem;color:var(--muted);font-size:.82rem}
.empty{color:var(--muted);padding:1.2rem;text-align:center;border:1px dashed var(--line);border-radius:12px}
@media print{.top,.bar,.detail,.toast{display:none}body{background:#fff;color:#000}}
`;
