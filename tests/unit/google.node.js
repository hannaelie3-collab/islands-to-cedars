import {test} from 'node:test';
import assert from 'node:assert/strict';
import {safeNext,challenge,GoogleProvider} from '../../server/infrastructure/auth/google.js';
import {token,hash} from '../../server/infrastructure/auth/tokens.js';
test('redirects are local',()=>{for(const value of ['//evil.test','/\\evil.test','https://evil.test','/\nevil.test',undefined])assert.equal(safeNext(value),'/account');assert.equal(safeNext('/booking?x=1'),'/booking?x=1');});
test('OAuth uses PKCE and state',()=>{const verifier=token();const provider=new GoogleProvider({clientId:'test',clientSecret:'secret',callback:'http://localhost:3000/api/v1/auth/google/callback'});const url=new URL(provider.authorizationUrl('state',verifier));assert.equal(url.searchParams.get('state'),'state');assert.equal(url.searchParams.get('code_challenge'),challenge(verifier));assert.equal(url.searchParams.get('code_challenge_method'),'S256');assert.equal(url.searchParams.has('client_secret'),false);assert.equal(hash(verifier).length,64);});
