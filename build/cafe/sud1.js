// Makes sudokus at every level, checks each has one answer and that every hint agrees with it. Run with run.py and sud.html.
const out=[]; 
for(let L=1;L<=5;L++){ const ts=[],h={},cl=[],tr=[]; let bad=0; const end=performance.now()+6000; let k=0;
 for(;k<60&&performance.now()<end;k++){const t=performance.now(); const p=S.makeNow('t'+k,L); ts.push(performance.now()-t); h[p.hardest]=(h[p.hardest]||0)+1; cl.push(p.clues); tr.push(p.tries);
  const g=[...p.g].map(Number), s=S.solve(g,2), q=S.grade(g); if(s.length!==1||q.v.join('')!==s[0].join('')) bad++; 
  // every step on the way must agree with the answer
  const v=g.slice(),c=S.candidates(v); while(v.includes(0)){const st=S.nextStep(v,c); if(st.put? s[0][st.put[0]]!==st.put[1] : st.out.some(([i,d])=>s[0][i]===d)) {bad++;console.log('WRONG STEP',st.tech,st.text);break} S.apply(v,c,st);} }
 ts.sort((a,b)=>a-b); out.push({L,n:k,bad,med:ts[k>>1]|0,max:ts[k-1]|0,clues:cl.reduce((a,b)=>a+b)/k|0,tries:Math.max(...tr),h}); console.log(JSON.stringify(out.at(-1)));}
const p=S.makeNow('daily:2027-01-02',5),v=[...p.g].map(Number),c=S.candidates(v),seen={}; while(v.includes(0)){const s=S.nextStep(v,c); if(!seen[s.tech]){seen[s.tech]=1;console.log(s.tech,'|',s.nudge,'|',s.text,'|',JSON.stringify(s.out||s.put))} S.apply(v,c,s)}
return p.g;
