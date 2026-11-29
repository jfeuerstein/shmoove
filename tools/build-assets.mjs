// Rebuilds assets/*.glb from the KayKit packs (CC0, kaylousberg.com): strips each climber to its skinned mesh, keeps one shared
// set of animation clips, merges the props into one file, shrinks the colour-ramp textures to 256 px and compresses with meshopt.
// Not part of the game and not needed to run it. To use: download the three packs (Adventurers, Skeletons, Dungeon Remastered)
// into ./dl/ beside this script's working directory, then:
//   npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp && node tools/build-assets.mjs
// The output directory is OUT below.
import { NodeIO, Document } from '@gltf-transform/core';
import { prune, dedup, resample, mergeDocuments, unpartition, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer'; import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'; import { weld, meshopt } from '@gltf-transform/functions';
import sharp from 'sharp';
import fs from 'fs'; import path from 'path';
await MeshoptEncoder.ready; const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({'meshopt.encoder':MeshoptEncoder}); const MO=meshopt({encoder:MeshoptEncoder, level:'medium'});
// the atlases are flat colour ramps: 256 px looks the same as 1024 and takes a sixteenth of the memory
const TX=textureCompress({encoder:sharp, resize:[256,256], targetFormat:'png'});
const D='dl/KayKit-Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures', S='dl/KayKit-Character-Pack-Skeletons-1.0/addons/kaykit_character_pack_skeletons', G='dl/KayKit-Dungeon-Remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf';
const kill=a=>{ for(const c of a.listChannels()) c.dispose(); for(const x of a.listSamplers()){ const i=x.getInput(),o=x.getOutput(); x.dispose(); } a.dispose(); };
const OUT=new URL('../assets', import.meta.url).pathname; fs.mkdirSync(OUT,{recursive:true});
const CH={ knight:[D,'Knight',[]], mage:[D,'Mage',['2H_Staff']], rogue:[D,'Rogue',[]], hood:[D,'Rogue_Hooded',[]], barb:[D,'Barbarian',[]],
  smage:[S,'Skeleton_Mage',[]], sminion:[S,'Skeleton_Minion',[]], srogue:[S,'Skeleton_Rogue',[]], swar:[S,'Skeleton_Warrior',[]] };
const KEEP=['Idle','Running_A','Running_B','Walking_A','Jump_Start','Jump_Idle','Jump_Land','Jump_Full_Long','Cheer','Dodge_Forward','Interact','PickUp','Spellcasting','Spellcast_Raise','Spellcast_Long','Sit_Floor_Idle','Sit_Floor_Pose','Lie_Pose','Lie_Idle','Hit_A','Death_A','Unarmed_Idle','Use_Item','Blocking','2H_Melee_Attack_Spinning','Unarmed_Pose','Throw'];
for (const [id,[dir,name,keep]] of Object.entries(CH)) {
  const doc = await io.read(`${dir}/Characters/gltf/${name}.glb`);
  for (const a of doc.getRoot().listAnimations()) kill(a);
  for (const n of doc.getRoot().listNodes()) { const p=n.getParentNode(); if (n.getMesh() && p && /handslot/.test(p.getName()) && !keep.includes(n.getName())) n.dispose(); }
  await doc.transform(prune(), dedup(), weld(), TX, MO);
  await io.write(`${OUT}/c_${id}.glb`, doc);
}
{ const doc = await io.read(`${D}/Characters/gltf/Knight.glb`);
  for (const a of doc.getRoot().listAnimations()) if (!KEEP.includes(a.getName())) kill(a);
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) n.dispose();
  for (const s of doc.getRoot().listSkins()) s.dispose();
  await doc.transform(prune({keepLeaves:true}), resample({tolerance:0.0005}), dedup(), MO);
  await io.write(`${OUT}/anims.glb`, doc); }
// props: one file, one texture per source pack
const P={ dungeon:[G,'.gltf.glb',['pillar','pillar_decorated','column','wall_broken','wall_arched','wall_half','wall','wall_pillar','wall_archedwindow_open','rubble_large','rubble_half','banner_patternA_blue','banner_patternA_yellow','banner_patternB_blue','banner_thin_blue','banner_shield_yellow','banner_triple_blue','torch_lit','torch_mounted','barrel_small','barrel_large','crates_stacked','box_small','candle_triple','candle_lit','coin_stack_large','coin_stack_medium','coin','key','keyring','bottle_A_labeled_green','bottle_C_green','bottle_B_brown','sword_shield_gold','floor_tile_large','floor_tile_small_decorated','floor_tile_small_broken_A','floor_tile_small_weeds_A','stairs','barrier','barrier_column','trunk_small_A','plate_food_A']],
  dungeon2:[G,'.glb',['chest','chest_gold']],
  adv:[D+'/Assets/gltf','.gltf',['spellbook_open','spellbook_closed','staff','wand','dagger','smokebomb','mug_full','quiver','arrow_bundle','shield_round_color','shield_badge_color','shield_square_color','sword_2handed_color','sword_1handed','crossbow_1handed','axe_1handed','axe_2handed']],
  skel:[S+'/Assets/gltf','.gltf',['Skeleton_Staff','Skeleton_Blade','Skeleton_Shield_Large_A','Skeleton_Axe','Skeleton_Crossbow']] };
const all = new Document(); all.createBuffer(); const scene = all.createScene('props');
for (const [k,[dir,ext,names]] of Object.entries(P)) for (const n of names) {
  const f=`${dir}/${n}${ext}`; if(!fs.existsSync(f)){ console.log('MISSING',f); continue; }
  const d = await io.read(f); const map = mergeDocuments(all, d);
  const sc = all.getRoot().listScenes().find(s=>s!==scene && s.listChildren().length);
  const holder = all.createNode(n);
  for (const s of all.getRoot().listScenes()) if (s!==scene) { for (const c of s.listChildren()) holder.addChild(c); s.dispose(); }
  scene.addChild(holder);
}
await all.transform(unpartition(), dedup(), prune(), weld(), TX, MO);
await io.write(`${OUT}/props.glb`, all);
for (const f of fs.readdirSync(OUT)) console.log(f, (fs.statSync(OUT+'/'+f).size/1024|0)+'KB');
