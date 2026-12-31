import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRoom,processRoom,DEFAULT} from '../supabase/functions/ndc-rooms-v1/engine.mjs';
const ctx={window:{}};vm.runInNewContext(fs.readFileSync(new URL('../cards.js',import.meta.url),'utf8'),ctx);const packs=ctx.window.CARD_PACKS;const deck=Object.values(packs).flat();
test('expanded deck: 430 unique easy-to-clue cards, three valid forbidden words per built-in card',()=>{
 assert.equal(deck.length,430);assert.equal(new Set(deck.map(c=>c.word.trim().toLowerCase())).size,deck.length);for(const c of deck){assert(c.word.trim());assert.equal(c.ban.length,3);assert.equal(new Set(c.ban.map(b=>b.toLowerCase())).size,3);assert(c.ban.every(b=>b.trim()&&b.toLowerCase()!==c.word.toLowerCase()));}
 assert.equal(packs['Sin filtro'].length,110);assert(!DEFAULT.packs.includes('Sin filtro'));
});
test('complete deck accepted by existing multiplayer engine; adult pack is actually optional',()=>{
 const tokens=Array.from({length:5},()=>crypto.randomUUID());const r=createRoom('ABC234','Host',tokens[0]);const rpc=(i,action,payload)=>processRoom(r,{action,token:tokens[i],requestId:crypto.randomUUID(),payload}).value;for(let i=1;i<5;i++)processRoom(r,{action:'join',name:'Player '+i,token:tokens[i]});
 rpc(0,'config',{settings:{...DEFAULT,referee:true,packs:Object.keys(packs)}});rpc(0,'start',{deck});assert.equal(r.deck.length,430);rpc(0,'begin');assert.equal(r.card.ban.length,3);rpc(0,'lobby');rpc(0,'config',{settings:{...DEFAULT,referee:true}});rpc(0,'start',{deck});assert.equal(r.deck.length,320);assert(!r.deck.some(c=>c.pack==='Sin filtro'));
});
