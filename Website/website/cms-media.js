// Shared CMS media rendering. Keep bundled fallbacks hidden until the published document resolves.
export function validPhoto(value){if(typeof value!=='string'||/[\r\n\\]/.test(value))return false;if(value==='')return true;if(/^\/(?:images|assets)\/[a-zA-Z0-9_./-]+$/.test(value)&&!value.includes('..'))return true;if(/^\/api\/site-images\/[a-f0-9-]{36}$/.test(value))return true;try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
window.mwaValidPhoto=validPhoto;
window.mwaApplyPhotos=config=>{
 if(config){window.MWA_PUBLIC_CONTENT=config.content;window.MWA_PUBLIC_LOGO=config.logo;}
 if(!window.MWA_CMS_MEDIA_READY)return;
 const content=window.MWA_PUBLIC_CONTENT||{};
 for(const img of document.querySelectorAll('img[data-cms-photo]')){
  const value=content[img.dataset.cmsPhoto];if(typeof value==='string'&&validPhoto(value)){
   if(value&&img.getAttribute('src')!==value){
    img.style.visibility='hidden';
    img.onload=()=>{if(img.getAttribute('src')===value)img.style.visibility=''};
    img.onerror=()=>{if(img.getAttribute('src')===value)img.style.visibility='hidden'};
    img.setAttribute('src',value);
    if(img.complete&&img.naturalWidth)img.style.visibility='';
   }
   if(!value){img.removeAttribute('src');img.style.visibility='hidden'}
   img.hidden=!value;
  }
  const alt=content[img.dataset.cmsAlt];if(typeof alt==='string')img.alt=alt;
  img.dataset.cmsResolved='true';
 }
 const logo=window.MWA_PUBLIC_LOGO;
 if(typeof logo==='string')for(const img of document.querySelectorAll('img[data-cms-image="logo"]')){
  if(img.getAttribute('src')!==logo)img.setAttribute('src',logo);
  img.dataset.cmsResolved='true';
 }
};
let scheduled=false;new MutationObserver(records=>{if(!records.some(r=>r.addedNodes.length)||scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;window.mwaApplyPhotos();});}).observe(document.body,{childList:true,subtree:true});
window.mwaApplyPhotos();
