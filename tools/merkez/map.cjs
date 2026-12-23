const topo=require('topojson-client');const fs=require('fs');
(async()=>{const d3=await import('d3-geo');
const W=500,H=510;
const t10=require('world-atlas/countries-10m.json'),t50=require('world-atlas/countries-50m.json');
const f10=topo.feature(t10,t10.objects.countries).features,f50=topo.feature(t50,t50.objects.countries).features;
const box={type:'Feature',geometry:{type:'Polygon',coordinates:[[[42.2,38.2],[42.2,44.9],[51.0,44.9],[51.0,38.2],[42.2,38.2]]]}};
const proj=d3.geoMercator().fitExtent([[8,8],[W-8,H-8]],box).clipExtent([[0,0],[W,H]]);
const path=d3.geoPath(proj);
const r=s=>s?s.replace(/(\d+\.\d)\d+/g,'$1'):'';
const az=f10.find(f=>f.properties.name==='Azerbaijan');
const nb=f50.filter(f=>['Russia','Georgia','Armenia','Iran','Turkey','Turkmenistan','Kazakhstan'].includes(f.properties.name));
const out={W,H,az:r(path(az)),nb:nb.map(f=>({n:f.properties.name,d:r(path(f))})).filter(x=>x.d),pts:{}};
const P={baki:[49.87,40.41],imisli:[48.06,39.87],pyat:[43.06,44.04]};
for(const k in P){const p=proj(P[k]);out.pts[k]=[Math.round(p[0]),Math.round(p[1])];}
const hav=(a,b)=>{const R=6371,t=x=>x*Math.PI/180,dl=t(b[1]-a[1]),dn=t(b[0]-a[0]);const h=Math.sin(dl/2)**2+Math.cos(t(a[1]))*Math.cos(t(b[1]))*Math.sin(dn/2)**2;return Math.round(2*R*Math.asin(Math.sqrt(h)));};
out.km={bi:hav(P.baki,P.imisli),bp:hav(P.baki,P.pyat)};
fs.writeFileSync('map.json',JSON.stringify(out));console.log(out.pts,out.km,'az',out.az.length,out.nb.map(x=>x.n+':'+x.d.length).join(' '));})();
