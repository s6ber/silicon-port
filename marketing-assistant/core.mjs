const clone = x=>JSON.parse(JSON.stringify(x));
export function catalogue(initial=[],save=()=>{}){
 let data=clone(initial);
 return {all:()=>clone(data),search(q){q=q.toLowerCase();return clone(data.filter(p=>[p.sku,p.name,p.barcode,p.url].some(v=>String(v||'').toLowerCase().includes(q))).slice(0,20));},get(sku){return clone(data.find(p=>p.sku.toLowerCase()===sku.toLowerCase())||null);},write(p,rev){let i=data.findIndex(x=>x.sku.toLowerCase()===p.sku.toLowerCase());if(rev===null?i>=0:i<0||data[i].revision!==rev)throw Error('Duplicate SKU or concurrent change. Reopen product.');const next={...clone(p),revision:i<0?1:data[i].revision+1};let updated=data.slice();if(i<0)updated.push(next);else updated[i]=next;save(updated);data=updated;return clone(next);}};
}

export function draft(input,currency='EUR'){
 const t=input.instructions, get=k=>t.match(new RegExp('(?:^|\\n|;)\\s*'+k+'\\s*:\\s*([^\\n;]+)','i'))?.[1]?.trim()||'';
 const price=(get('price')||t.match(/\bprice\s*[:=]?\s*(\d+(?:[.,]\d{1,2})?)(?![\d.,])/i)?.[1]||'').replace(new RegExp('\\s*'+currency+'$','i'),'').replace(',','.'), stock=get('stock')||t.match(/\b(\d+)\s+(?:units?\s+)?in stock\b/i)?.[1]||t.match(/\bstock\s*[:=]?\s*(\d+)(?![\d.,])\b/i)?.[1]||'';
 return {sku:get('sku'),name:get('name'),description:get('description'),category:get('category'),priceMinor:/^\d+(\.\d{1,2})?$/.test(price)?Math.round(Number(price)*100):null,stock:/^\d+$/.test(stock)?Number(stock):null,currency,barcode:get('barcode'),specifications:get('specifications'),seoTitle:get('name'),seoDescription:get('description').slice(0,160),images:input.images,source:input.source};
}

export function assistant({store,generate=draft,currency='EUR'}){
 const menu=[['new','➕ Upload New Product'],['edit','✏️ Edit Product'],['stock','📦 Update Stock'],['price','💰 Update Price']],cancel=[['cancel','Cancel']],back=[['back','Back'],...cancel],photos=[['more','Upload more photos'],['next','Next'],...back];
 const fields=[['name','Product name'],['description','Description'],['images','Photographs'],['category','Category'],['priceMinor','Price'],['stock','Stock'],['specifications','Specifications'],['seoTitle','SEO title'],['seoDescription','SEO description'],['sku','Article number'],['barcode','Barcode']];
 const money=n=>Number.isSafeInteger(n)?`${(n/100).toFixed(2)} ${currency}`:'Not set';
 const numeric=(t,price)=>{t=t.trim();if(price)t=t.replace(new RegExp('\\s*'+currency+'$','i'),'').replace(',','.');return (price?/^\d+(\.\d{1,2})?$/:/^\d+$/).test(t)?Math.round(Number(t)*(price?100:1)):NaN;};
 const out=(s,message,buttons=[],extra={})=>({state:clone(s),message,buttons:buttons.map(([id,label])=>({id,label})),...extra});
 const home=()=>out({stage:'home'},'Welcome to Silicon Port Marketing Assistant. What would you like to do?',menu);
 function missing(p){let a=[];if(!/^[A-Za-z0-9._-]{1,80}$/.test(p.sku||''))a.push('Article number');for(const k of ['name','description','category'])if(!p[k]?.trim())a.push(k);for(const k of ['priceMinor','stock'])if(!Number.isSafeInteger(p[k])||p[k]<0)a.push(k);if(!p.images?.length)a.push('photographs');return a;}
 function preview(s){s.stage='preview';const p=s.draft,m=missing(p);return out(s,`${s.mode==='new'?'New product':'Updated product'} — review before saving\n\n${p.name||'Name not set'}\nArticle number: ${p.sku||'Not set'}\nCategory: ${p.category||'Not set'}\nPrice: ${money(p.priceMinor)}\nStock: ${p.stock??'Not set'}\nPhotos: ${p.images?.length||0}\n\nDescription: ${p.description||'Not set'}\nSpecifications: ${p.specifications||'Not set'}\nSEO title: ${p.seoTitle||'Not set'}\nSEO description: ${p.seoDescription||'Not set'}\nBarcode: ${p.barcode||'Not set'}${m.length?'\n\nRequired: '+m.join(', '):''}`,[...(!m.length?[['publish',s.mode==='new'?'Publish':'Save changes']]:[]),['change','Change'],...cancel],{product:p});}
 function changes(s){s.stage='change';return out(s,'What would you like to change?',[...fields.filter(([k])=>s.mode==='new'||k!=='sku').map(([k,v])=>['field:'+k,v]),...back]);}
 function selected(s,p){s.original=p;s.draft=clone(p);if(s.mode==='edit')return changes(s);if(s.mode==='stock'){s.stage='stock-action';return out(s,`${p.name}\nCurrent stock: ${p.stock}`,[['add','Add stock'],['remove','Remove stock'],['set','Set stock quantity'],...cancel]);}s.stage='price-value';return out(s,`${p.name}\nCurrent price: ${money(p.priceMinor)}\nEnter new selling price.`,cancel);}
 function confirm(s){s.stage='confirm';let p=s.draft,o=s.original;return out(s,s.mode==='stock'?`${p.name}\nPrevious stock: ${o.stock}\nNew stock: ${p.stock}`:`${p.name}\nPrevious price: ${money(o.priceMinor)}\nNew price: ${money(p.priceMinor)}`,[['confirm','Confirm'],['change','Change'],...cancel]);}
 function finish(s){try{let p=store.write(s.draft,s.mode==='new'?null:s.original.revision);return out({stage:'done'},`✅ Saved to the local catalogue.\n${p.name}\nSKU: ${p.sku}\nPrice: ${money(p.priceMinor)}\nStock: ${p.stock}`,[['home','Main menu'],['new','Upload another product']],{product:p});}catch(e){return out(s,'Not saved: '+e.message,[['home','Main menu']]);}}
 async function dispatch(state,event){
 const s=clone(state||{stage:'home'}),a=event.type==='action'?event.id:'',t=event.type==='text'?String(event.text||'').trim():'';
 if(a==='cancel'||a==='home')return home();
 if(['home','done'].includes(s.stage)&&menu.some(([id])=>id===a)){s.mode=a;s.stage=a==='new'?'source':'search';s.images=[];return out(s,a==='new'?'1. Send a supplier link, upload a supplier PDF, or paste supplier information. Local demo records links and PDF names; configured local AI mode can read approved links and text PDFs.':'Send a product name, SKU, barcode or product URL.',cancel);}
 if(s.stage==='source'&&(t||event.type==='pdf')){s.source=event.type==='pdf'?'PDF: '+event.name:t;s.stage='photos';return out(s,'2. Upload product photographs.',photos);}
 if(s.stage==='photos'){
 if(a==='back'){s.stage='source';return out(s,'Send supplier link or PDF again.',cancel);}
 if(a==='next'){if(!s.images.length)return out(s,'Upload at least one photo.',photos);s.stage='instructions';return out(s,'3. Provide information and instructions. Include name, SKU, category, price, stock and description.\nExample:\nName: Plant Pot\nSKU: POT-01\nCategory: Gardening\nPrice: 12.90\nStock: 20\nDescription: Durable 5 L pot.',cancel);}
 if(event.type==='images'){s.images=[...s.images,...event.images].slice(0,6);return out(s,`${s.images.length} photograph(s) received (maximum 6). Upload more or continue.`,photos);}
 return out(s,'Use the attachment control to upload photos, or select Next.',photos);
 }
 if(s.stage==='instructions'&&t){try{s.draft=await generate({source:s.source,images:s.images,instructions:t},currency);s.draft={...s.draft,currency,images:s.images,source:s.source};return preview(s);}catch(e){return out(s,'Draft generation failed: '+e.message+' You can retry or return to the menu.',cancel);}}
 if(s.stage==='search'&&t){let found=store.search(t);s.matches=found.map(p=>p.sku);if(!found.length)return out(s,'No product found. Try another name or SKU.',cancel);s.stage='select';return out(s,'Select product.',[...found.map(p=>['pick:'+p.sku,`${p.name} (${p.sku})`]),['back','Search again'],...cancel]);}
 if(s.stage==='select'){if(a==='back'){s.stage='search';return out(s,'Search for a product.',cancel);}if(a.startsWith('pick:')&&s.matches.includes(a.slice(5))){let p=store.get(a.slice(5));if(p)return selected(s,p);}}
 if(s.stage==='preview'){if(a==='change')return changes(s);if(a==='publish'&&!missing(s.draft).length)return finish(s);return preview(s);}
 if(s.stage==='change'){if(a==='back')return preview(s);if(a.startsWith('field:')){let k=a.slice(6);if(fields.some(([id])=>id===k)&&(s.mode==='new'||k!=='sku')){s.field=k;s.stage='field';return out(s,k==='images'?'Upload replacement photographs.':'Enter new '+fields.find(([id])=>id===k)[1].toLowerCase()+'.',back);}}}
 if(s.stage==='field'){if(a==='back')return changes(s);if(s.field==='images'&&event.type==='images'&&event.images.length){s.draft.images=event.images.slice(0,6);return preview(s);}if(t&&s.field!=='images'){let v=['stock','priceMinor'].includes(s.field)?numeric(t,s.field==='priceMinor'):t;if(typeof v==='number'&&(!Number.isSafeInteger(v)||v<0))return out(s,'Enter a valid non-negative number.',back);s.draft[s.field]=v;return preview(s);}}
 if(s.stage==='stock-action'&&['add','remove','set'].includes(a)){s.stockAction=a;s.stage='stock-value';return out(s,'Enter a whole number of units.',back);}
 if(s.stage==='stock-value'){if(a==='back')return selected(s,s.original);if(t){let n=numeric(t,false),v=s.stockAction==='add'?s.original.stock+n:s.stockAction==='remove'?s.original.stock-n:n;if(!Number.isSafeInteger(v)||v<0)return out(s,'Invalid quantity or insufficient stock.',back);s.draft.stock=v;return confirm(s);}}
 if(s.stage==='price-value'&&t){let n=numeric(t,true);if(!Number.isSafeInteger(n)||n<0)return out(s,'Enter a valid price with at most two decimals.',cancel);s.draft.priceMinor=n;return confirm(s);}
 if(s.stage==='confirm'){if(a==='confirm')return finish(s);if(a==='change')return selected(s,s.original);}
 return out(s,'Use the available menu options or return to the main menu.',[['home','Main menu']]);
 }
 return {start:home,dispatch};
}
