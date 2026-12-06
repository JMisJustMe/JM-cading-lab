import assert from 'node:assert/strict';import {issueBody,revokeBody,request} from './integration/fob-owner/owner.js';
assert.deepEqual(issueBody('demo','play',1),{grants:[{resource:'release:demo',action:'play'}],ttl:3600000});
assert.throws(()=>issueBody('../vault','play',1));assert.throws(()=>issueBody('demo','write',1));assert.throws(()=>issueBody('demo','play',721));assert.throws(()=>revokeBody('bad'));assert.deepEqual(revokeBody('a'.repeat(64)),{id:'a'.repeat(64)});
await assert.rejects(request('issue','short',{}));await assert.rejects(request('other','a'.repeat(32),{}));
await request('issue','a'.repeat(32),{},async(url,opts)=>{assert.equal(url,'/api/fob/issue');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');return Response.json({ok:true});});
await assert.rejects(request('revoke','a'.repeat(32),{},async()=>new Response('',{status:401})));console.log('10/10 owner control assertions passed');
