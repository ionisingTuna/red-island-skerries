import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPONS,initialWeapon,selectWeapon,canFire,afterFire,afterReload,cycleWeapon,swingAmount} from './weapons.js';

test('the pistol starts loaded and fires on a cooldown',()=>{
 const bare=initialWeapon();
 assert.equal(bare.held,null);
 assert.equal(canFire(bare,0).ok,false);
 assert.equal(selectWeapon(selectWeapon(bare,'axe'),null).held,null);
 const s=selectWeapon(bare,'pistol');
 assert.equal(s.ammo,WEAPONS.pistol.magazine);
 assert.equal(canFire(s,0).ok,true);
 const fired=afterFire(s,0);
 assert.equal(fired.ammo,WEAPONS.pistol.magazine-1);
 assert.equal(canFire(fired,0.05).ok,false);
 assert.equal(canFire(fired,WEAPONS.pistol.cooldown+0.01).ok,true);
});

test('an empty pistol starts a reload and refills when it finishes',()=>{
 let s=selectWeapon(initialWeapon(),'pistol');
 for(let i=0;i<WEAPONS.pistol.magazine;i++)s=afterFire(s,i*WEAPONS.pistol.cooldown);
 assert.equal(s.ammo,0);
 const time=WEAPONS.pistol.magazine*WEAPONS.pistol.cooldown;
 assert.equal(canFire(s,time).ok,false);
 assert.equal(canFire(s,time).reason,'Reloading');
 const later=time+WEAPONS.pistol.reload+0.01;
 assert.equal(canFire(s,later).ok,true);
 assert.equal(s.ammo,0);
 const reloaded=afterReload(s,time);
 assert.equal(reloaded.ammo,WEAPONS.pistol.magazine);
});

test('the axe swings without ammo and lands its arc once per swing',()=>{
 let s=cycleWeapon(selectWeapon(initialWeapon(),'pistol'));
 assert.equal(s.held,'axe');
 assert.equal(canFire(s,0).ok,true);
 const swing=afterFire(s,0);
 assert.equal(canFire(swing,0.1).ok,false);
 assert.equal(canFire(swing,WEAPONS.axe.cooldown+0.01).ok,true);
 assert.equal(swing.ammo,initialWeapon().ammo);
 assert.equal(swingAmount(swing,0),0);
 assert.ok(swingAmount(swing,WEAPONS.axe.swing/2)>0.99);
 assert.equal(swingAmount(swing,WEAPONS.axe.swing),0);
 assert.equal(swingAmount(selectWeapon(initialWeapon(),'axe'),1),0);
});
