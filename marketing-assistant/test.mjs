import {catalogue,assistant,draft} from './core.mjs';
function assert(value,label){if(!value)throw Error(label);}
async function run(){
 const initial={sku:'P1',name:'Pot',description:'Original description',category:'Garden',priceMinor:1000,stock:10,images:[{name:'a'}],currency:'EUR',revision:1};
 const store=catalogue([initial]),bot=assistant({store});let x=bot.start();
 const a=async id=>{x=await bot.dispatch(x.state,{type:'action',id});},m=async text=>{x=await bot.dispatch(x.state,{type:'text',text});};
 async function pick(mode){await a('home');await a(mode);await m('P1');await a('pick:P1');}
 await pick('stock');await a('add');await m('5');assert(store.get('P1').stock===10,'unapproved stock write');await a('confirm');assert(store.get('P1').stock===15,'stock');
 await pick('stock');await a('remove');await m('16');assert(x.state.stage==='stock-value','negative stock blocked');await m('3');await a('cancel');assert(store.get('P1').stock===15,'cancelled stock');
 await pick('price');await m('12.555');assert(x.state.stage==='price-value','fractional cents rejected');await m('12.50');await a('confirm');assert(store.get('P1').priceMinor===1250,'price');
 await pick('edit');await a('field:description');await m('New description');await a('publish');assert(store.get('P1').description==='New description'&&store.get('P1').stock===15,'edit preserves unrelated fields');
 await a('home');await a('new');await m('https://supplier.example/p');await a('next');assert(x.state.stage==='photos','missing photo blocked');
 x=await bot.dispatch(x.state,{type:'images',images:[{name:'b'}]});await a('next');await m('Name: New Pot\nSKU: P2\nCategory: Garden\nPrice: 9.99\nStock: 20\nDescription: A pot');
 assert(x.buttons.some(b=>b.id==='publish'),'valid new draft');assert(!store.get('P2'),'not published before approval');await a('publish');assert(store.get('P2').stock===20,'new publish');
 let blocked=false;try{store.write(store.get('P2'),null);}catch{blocked=true;}assert(blocked,'duplicate SKU');
 await pick('price');await m('20');let latest=store.get('P1');store.write({...latest,stock:17},latest.revision);await a('confirm');assert(store.get('P1').priceMinor===1250&&store.get('P1').stock===17,'stale update blocked');
 assert(draft({instructions:'price 299 SEK, 50 in stock',images:[]},'SEK').stock===50,'natural language stock');
 console.log('PASS: new, edit, stock, price, approval, validation, duplicate and concurrent update tests');
}
await run();
