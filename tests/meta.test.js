import test from 'node:test'
import assert from 'node:assert/strict'
import {Duel,dist} from '../src/game.js'
function simulate(g,t,dx=0,dy=0) {
 for(let i=0;i<Math.round(120*t);i++)g.step(1/120,dx,dy)
}
test('the pause icon drops, the player can retrieve it, and time resumes',()=>{
 const g=new Duel({seed:4,difficulty:0})
 g.phase=2;g.openPhase();simulate(g,3.25)
 assert.ok(g.pauseToken)
 for(let i=0;i<360&&g.pauseToken;i++){
  const {x,y}=g.pauseToken
  g.step(1/120,x-g.p.x,y-g.p.y)
 }
 assert.equal(g.pauseToken,null);assert.ok(g.frozen>0)
 const {x,y}=g.b
 simulate(g,1,1)
 assert.equal(g.b.x,x);assert.equal(g.b.y,y)
 simulate(g,2.1)
 assert.equal(g.frozen,0)
 assert.ok(g.meta.some(r=>r.msg.includes('冻结')))
})
test('the final stage replays historical position, permits a paradox and enforces cooldown',()=>{
 const g=new Duel({seed:10,difficulty:0})
 g.phase=3;g.openPhase();simulate(g,1,1)
 const p={x:g.p.x,y:g.p.y}
 simulate(g,2.5,-1)
 assert.ok(dist(p,g.echo)<4)
 Object.assign(g.b,p)
 const hp=g.b.hp
 simulate(g,.05)
 assert.ok(g.b.hp<=hp-25)
 assert.ok(g.echoCD>3)
 simulate(g,.2)
 assert.equal(g.meta.filter(e=>e.msg.includes('悖论')).length,1)
})
test('movement into a solid wall is observed as standing still',()=>{
 const g=new Duel({seed:99})
 simulate(g,2,0,1)
 assert.equal(g.rows.at(-1).still,true)
 assert.equal(g.rows.at(-1).edge,true)
 assert.equal(g.rows.at(-1).trace,false)
})
