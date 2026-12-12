import {drive} from './pilot.mjs'
import {Duel} from '../src/game.js'
const hz=Number(process.argv[2]||120),count=Number(process.argv[3]||40)
const outcomes=[]
for(const difficulty of [0,1,2])for(const rescue of [false,true]){
 const runs=[]
 for(let seed=1;seed<=count;seed++){
  const g=new Duel({seed,difficulty})
  while(!['victory','defeat'].includes(g.mode)&&g.t<300)drive(g,1/hz,rescue)
  runs.push({seed,won:g.mode==='victory',t:+g.t.toFixed(2),hp:g.p.hp,chains:g.score.chains,reads:g.score.reads})
 }
 outcomes.push({difficulty,rescue,hz,count,wins:runs.filter(r=>r.won).length,first:runs[0],
  meanSeconds:+(runs.reduce((s,r)=>s+r.t,0)/count).toFixed(2),
  ...(process.argv.includes('--details')?{runs}:{})})
}
console.log(JSON.stringify(outcomes,null,2))
