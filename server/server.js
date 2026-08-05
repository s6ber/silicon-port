import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const app = express();
const port = Number(process.env.PORT || 3000);
const discountDatabaseUrl = new URL('./data/discount-codes.json', import.meta.url);
const products = new Map([
  ['tshirt',{name:'Silicon Port T-shirt',price:29.90}],
  ['mug',{name:'Silicon Port Mug',price:16.90}],
  ['keychain',{name:'Silicon Port Keychain',price:9.90}],
  ['magnet',{name:'Silicon Port Magnet',price:7.90}]
]);

app.use(cors({origin:process.env.ALLOWED_ORIGIN?.split(',').map(value=>value.trim())||true}));
app.use(express.json({limit:'100kb'}));

const roundMoney = value => Math.round((value + Number.EPSILON) * 100) / 100;
async function findDiscount(rawCode, subtotal){
  const codes = JSON.parse(await readFile(discountDatabaseUrl, 'utf8'));
  const code = String(rawCode || '').trim().toUpperCase();
  const record = codes[code];
  const now = Date.now();
  if(!record || !record.active) return null;
  if(record.validFrom && now < Date.parse(record.validFrom)) return null;
  if(record.validUntil && now > Date.parse(record.validUntil)) return null;
  if(subtotal < Number(record.minimumOrder || 0)) return {code,error:`Minimum order is €${Number(record.minimumOrder).toFixed(2)}.`};
  const percent = Number(record.percent);
  if(!Number.isFinite(percent) || percent <= 0 || percent > 100) return null;
  return {code,percent};
}

function buildCart(items){
  if(!Array.isArray(items)) throw new Error('Cart is missing.');
  return items.map(({id,quantity})=>{
    const product=products.get(id); const safeQuantity=Number(quantity);
    if(!product || !Number.isInteger(safeQuantity) || safeQuantity < 1 || safeQuantity > 20) throw new Error('Cart contains an invalid product or quantity.');
    return {id,name:product.name,quantity:safeQuantity,unitPrice:product.price,finalPrice:roundMoney(product.price*safeQuantity)};
  });
}

app.get('/health',(_req,res)=>res.json({ok:true}));
app.post('/api/discounts/validate',async(req,res)=>{
  try{
    const subtotal=Number(req.body.subtotal || 0); const discount=await findDiscount(req.body.code,subtotal);
    if(!discount || discount.error) return res.status(400).json({valid:false,error:discount?.error||'This discount code is not valid.'});
    res.json({valid:true,code:discount.code,percent:discount.percent,discountAmount:roundMoney(subtotal*discount.percent/100)});
  }catch{res.status(500).json({valid:false,error:'Discount database is unavailable.'});}
});

app.post('/api/checkout',async(req,res)=>{
  try{
    const {customer={},items=[],discountCode=''}=req.body;
    const cart=buildCart(items); if(!cart.length)return res.status(400).json({error:'Cart is empty.'});
    const subtotal=roundMoney(cart.reduce((sum,item)=>sum+item.finalPrice,0));
    const discount=discountCode ? await findDiscount(discountCode,subtotal) : null;
    if(discount?.error)return res.status(400).json({error:discount.error});
    const discountAmount=discount?.percent?roundMoney(subtotal*discount.percent/100):0;
    const delivery=customer.delivery==='pickup'?0:3.90;
    const grandTotal=roundMoney(subtotal-discountAmount+delivery);
    const apiBase=process.env.MONTONIO_ENV==='production'?'https://stargate.montonio.com/api':'https://sandbox-stargate.montonio.com/api';
    if(!process.env.MONTONIO_ACCESS_KEY||!process.env.MONTONIO_SECRET_KEY)throw new Error('Montonio merchant keys are not configured.');
    const [firstName,lastName,email,addressLine1,locality,postalCode,country]=['firstName','lastName','email','address','city','postalCode','country'].map(key=>String(customer[key]||'').trim());
    if(!firstName||!lastName||!email||!addressLine1||!locality||!postalCode||!country)return res.status(400).json({error:'Delivery details are incomplete.'});
    const merchantReference=`SP-${Date.now()}-${randomUUID().slice(0,8)}`;
    const publicApiUrl=process.env.PUBLIC_API_URL?.replace(/\/$/,''); const storefrontUrl=process.env.STOREFRONT_URL?.replace(/\/$/,'');
    const lineItems=cart.map(item=>({name:item.name,quantity:item.quantity,finalPrice:item.finalPrice}));
    if(discountAmount)lineItems.push({name:`Discount ${discount.code} (${discount.percent}%)`,quantity:1,finalPrice:-discountAmount});
    if(delivery)lineItems.push({name:'Parcel delivery',quantity:1,finalPrice:delivery});
    const order={accessKey:process.env.MONTONIO_ACCESS_KEY,merchantReference,returnUrl:`${storefrontUrl}/?payment=return`,notificationUrl:`${publicApiUrl}/api/montonio/webhook`,currency:'EUR',grandTotal,locale:'en',billingAddress:{firstName,lastName,email,addressLine1,locality,country,postalCode},shippingAddress:{firstName,lastName,email,addressLine1,locality,country,postalCode},lineItems,payment:{method:'paymentInitiation',methodDisplay:'Pay with your bank',methodOptions:{paymentDescription:`Silicon Port order ${merchantReference}`,preferredCountry:country},amount:grandTotal,currency:'EUR'}};
    const token=jwt.sign(order,process.env.MONTONIO_SECRET_KEY,{algorithm:'HS256',expiresIn:'10m'});
    const response=await fetch(`${apiBase}/orders`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:token})});
    const result=await response.json(); if(!response.ok||!result.paymentUrl)throw new Error(result.message||'Montonio rejected the order.');
    res.json({paymentUrl:result.paymentUrl,merchantReference,grandTotal});
  }catch(error){res.status(500).json({error:error.message||'Could not create payment.'});}
});

app.post('/api/montonio/webhook',(req,res)=>{
  try{
    const order=jwt.verify(req.body.orderToken,process.env.MONTONIO_SECRET_KEY,{algorithms:['HS256']});
    if(order.accessKey!==process.env.MONTONIO_ACCESS_KEY)return res.sendStatus(403);
    if(order.paymentStatus!=='PAID')return res.sendStatus(200);
    // Connect your fulfilment/email system here. Never fulfil before this verified PAID event.
    console.log(`Verified paid Montonio order ${order.merchantReference}`);
    res.sendStatus(200);
  }catch{res.sendStatus(400);}
});

app.listen(port,()=>console.log(`Silicon Port shop API listening on ${port}`));
