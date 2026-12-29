try{require('../src/run/run-bosses.js')}catch(e){};const fs=require('fs'),EV=require('../src/run/run-events.js'),P=require('../src/run/run-places.js');
let s=fs.readFileSync(__dirname+'/../src/run/ui-events.js','utf8');
const grab=n=>{const i=s.search(new RegExp('const '+n+' *='));let j=s.indexOf('{',i),d=0,k=j;for(;;k++){if(s[k]==='{')d++;if(s[k]==='}'&&!--d)break;}return new Function('return '+s.slice(j,k+1))();};
const A=Object.assign(grab('EV_ART'),{patient_kettle:[1],two_calls:[2],fever_ship:[3],who_won:[4],livestock:[5]}),F=grab('FOUND_ART');const by={};let own=0;
EV.EVENTS.forEach(e=>{let src,a;if(A[e.id]){a=A[e.id];src='own'}else if(A[e.who]){a=A[e.who];src='person'}else if(P.found(e.id)){a=F[P.found(e.id).art];src='found'}else{a=A[e.kind];src='generic '+e.kind}by[src]=(by[src]||0)+1;(by['_'+JSON.stringify(a&&a.slice(0,3))]=by['_'+JSON.stringify(a&&a.slice(0,3))]||[]).push(e.id)});
console.log(EV.EVENTS.length);for(const k in by)if(k[0]!=='_')console.log(k,by[k]);
console.log('distinct pictures',Object.keys(by).filter(k=>k[0]==='_').length);Object.entries(by).filter(([k,v])=>k[0]==='_'&&v.length>2).sort((a,b)=>b[1].length-a[1].length).forEach(([k,v])=>console.log(v.length,k.slice(0,70),v.join(' ')));
