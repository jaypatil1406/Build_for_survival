
(function(g){
 const libs={},images={},posters={},outcomes={},raw=new Map();
 const compositions={
  plant:['MOE_SC3_LO_007_SIM_Plant.js','686A3B87A26D5C45B2E2D70513D28937'],
  plantOutcome:['MOE_SC3_LO_007_SIM_Plant_Anim.js','5A0DE1628D3D4144A85BA54665D5C689']
 };
 const loadImage=src=>{
  if(!raw.has(src))raw.set(src,new Promise((ok,fail)=>{
   const image=new Image();image.onload=()=>ok(image);image.onerror=()=>fail(Error('Asset failed: '+src));image.src=src;
  }));
  return raw.get(src);
 };
 function loadComposition(key){
  const [file,id]=compositions[key];
  return new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='./common/libs/animate/'+file;
   script.onload=()=>{
    const comp=g.AdobeAn.getComposition(id);
    if(!comp){reject(Error('Composition missing: '+key));return}
    const lib=comp.getLibrary(),manifest=comp.getImages();
    Promise.all(lib.properties.manifest.map(item=>loadImage('./'+item.src.split('?')[0]).then(image=>{
     manifest[item.id]=image;if(key==='plant')images[item.id]=image;
    }))).then(()=>{libs[key]=lib;resolve()},reject);
   };
   script.onerror=()=>reject(Error('Composition failed to load: '+key));document.head.appendChild(script);
  });
 }
 const names=[];
 for(const seed of ['Tomato','Sunflower','Beans']){
  const prefix='mc'+seed;
  names.push(prefix+'HealthyPlantAnim',prefix+'CaseOneSoilPlantNotGrowAnim',prefix+'CaseOnePebblePlantNotGrowAnim',prefix+'CaseTwoSoilPlantNotGrowAnim',prefix+'CaseTwoPebblePlantNotGrowAnim',prefix+'CaseFourSoilStrugglingPlant',prefix+(seed==='Tomato'?'CaseThreeStrugglingPlant':'CaseThreePebbleStrugglingPlant'));
 }
 const ready=Promise.all([
  loadComposition('plant').then(()=>loadComposition('plantOutcome')),
  ...Object.entries({opening:'posterImg.png',intro:'posterImgPlant.png',animalIntro:'posterImgAnimal.png'}).map(([key,file])=>loadImage('./common/media/'+file).then(image=>posters[key]=image)),
  ...names.map(name=>loadImage('./common/plantPng/'+name+'.png').then(image=>outcomes[name]=image))
 ]).then(()=>undefined);
 g.SurvivalPlantAssets={ready,libs,images,posters,outcomes};
})(window);
