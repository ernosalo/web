/* Baccarat strategy engine: adapted adjustment semantics from Roulette Backtester. */
const ADJUSTMENT_MODES = [
  { value: "rebet", label: "Rebet (same amount)" },
  { value: "double", label: "Double (×2 current)" },
  { value: "remove", label: "Remove this bet" },
  { value: "resetOriginal", label: "Reset to original (this bet)" },
  { value: "resetTo", label: "Reset to another bet's original…" },
  { value: "flat", label: "Flat $ amount (+/-)" },
  { value: "multiplier", label: "Multiply bet (×N)" },
  { value: "fixedUnit", label: "Fixed Units (Fu)" },
  { value: "compoundUnit", label: "Compounding Units (Cu)" },
  { value: "formula", label: "Custom (type a formula)" },
];

const DEFAULT_ADJ = { mode: "rebet", value: 0, base: "current", formula: "", targetUid: "" };

function parseFormula(str) {
  if (!str) return null;
  const s = String(str).replace(/\s+/g, "");
  if (/^(reset|orig|original)$/i.test(s)) return [{ kind: "resetOriginal" }];
  if (s.length === 0) return null;
  const re = /([+-]?)\$?(\d*\.?\d+)(fu|cu|x|\*)?(orig|o)?/gi;
  const terms = [];
  let pos = 0, match;
  while (pos < s.length) {
    re.lastIndex = pos;
    match = re.exec(s);
    if (!match || match.index !== pos || match[0].length === 0) return null;
    const [full, signStr, numStr, suffixRaw, origRaw] = match;
    if (!numStr) return null;
    const sign = signStr === "-" ? -1 : 1;
    const num = parseFloat(numStr) * sign;
    const suffix = (suffixRaw || "").toLowerCase();
    const useOriginal = !!origRaw;
    if (suffix === "fu") terms.push({ kind: "fixedUnit", value: num });
    else if (suffix === "cu") terms.push({ kind: "compoundUnit", value: num });
    else if (suffix === "x" || suffix === "*") terms.push({ kind: "multiplier", value: Math.abs(num), base: useOriginal ? "original" : "current" });
    else terms.push({ kind: "flat", value: num });
    pos += full.length;
  }
  return terms.length ? terms : null;
}

function describeFormula(str) {
  const terms = parseFormula(str);
  if (!terms) return null;
  return terms.map(t => {
    if (t.kind === "resetOriginal") return "reset to original bet";
    if (t.kind === "flat") return `${t.value >= 0 ? "+" : ""}$${t.value}`;
    if (t.kind === "multiplier") return `×${t.value} (${t.base === "original" ? "original" : "current"})`;
    if (t.kind === "fixedUnit") return `${t.value >= 0 ? "+" : ""}${t.value}Fu`;
    if (t.kind === "compoundUnit") return `${t.value >= 0 ? "+" : ""}${t.value}Cu`;
    return "";
  }).join(" then ");
}

function applyFormulaTerms(terms, currentAmt, originalAmt, bankrollNow, fixedUnit) {
  let amt = currentAmt;
  for (const t of terms) {
    if (t.kind === "resetOriginal") { amt = originalAmt; continue; }
    if (t.kind === "flat") amt = amt + t.value;
    else if (t.kind === "multiplier") amt = (t.base === "original" ? originalAmt : amt) * t.value;
    else if (t.kind === "fixedUnit") amt = amt + t.value * fixedUnit;
    else if (t.kind === "compoundUnit") amt = amt + t.value * (bankrollNow * 0.01);
  }
  return Math.max(0, amt);
}

function adjustmentSymbol(adj) {
  if (!adj) return "same";
  const v = Number(adj.value || 0);
  switch (adj.mode) {
    case "double": return "×2";
    case "remove": return "remove";
    case "resetOriginal": return "= original";
    case "resetTo": return adj.targetUid ? "= another bet's original" : "";
    case "flat": return `${v >= 0 ? "+" : ""}$${v}`;
    case "multiplier": return `×${v}${adj.base === "original" ? " orig" : ""}`;
    case "fixedUnit": return `${v >= 0 ? "+" : ""}${v}Fu`;
    case "compoundUnit": return `${v >= 0 ? "+" : ""}${v}Cu`;
    case "formula": return "";
    default: return "same";
  }
}

function computeAdjustedAmount(adj, currentAmt, originalAmt, bankrollNow, fixedUnit, baseAmountByUid) {
  if (!adj) return currentAmt;
  const v = Number(adj.value || 0);
  switch (adj.mode) {
    case "double": return currentAmt * 2;
    case "remove": return null;
    case "resetOriginal": return originalAmt;
    case "resetTo": {
      const target = baseAmountByUid ? baseAmountByUid[adj.targetUid] : undefined;
      return target !== undefined ? target : currentAmt;
    }
    case "flat": return Math.max(0, currentAmt + v);
    case "multiplier": return Math.max(0, (adj.base === "original" ? originalAmt : currentAmt) * v);
    case "fixedUnit": return Math.max(0, currentAmt + v * fixedUnit);
    case "compoundUnit": return Math.max(0, currentAmt + v * (bankrollNow * 0.01));
    case "formula": {
      const terms = parseFormula(adj.formula);
      if (!terms) return currentAmt;
      return applyFormulaTerms(terms, currentAmt, originalAmt, bankrollNow, fixedUnit);
    }
    default: return currentAmt;
  }
}

const BaccaratLab = (() => {
  const copy = x => JSON.parse(JSON.stringify(x));
  const money = x => Math.round((x + Number.EPSILON)*100)/100;
  const uid = () => 'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,9);
  const bet = (spot='banker',amount=5) => ({uid:uid(),spot,amount,phaseGroup:'A',onWin:{mode:'rebet'},onLoss:{mode:'rebet'},onPush:{mode:'rebet'},linkedRules:[]});
  const fresh = () => ({game:'baccarat',version:1,name:'Untitled strategy',mode:'legacy',layouts:[{bets:[bet()]}]});
  const defaults = {bankroll:1000,minBet:1,maxBet:500,stopLoss:200,takeProfit:2000,hands:500,sessions:300,seed:12345,decks:8};
  const bad = x => {throw new Error(x);};
  const finite = (x,min,max) => typeof x==='number' && Number.isFinite(x) && x>=min && x<=max;
  const validId = x => typeof x==='string' && /^[A-Za-z0-9_-]{1,80}$/.test(x);
  function validate(s) {
    if (!s || s.game!=='baccarat'||s.version!==1||typeof s.name!=='string'||!s.name.trim()||s.name.length>120) bad('Expected a named baccarat strategy, version 1.');
    if (s.mode==='preset') {if (!Object.hasOwn(AutoStrategies,s.preset)||!finite(s.unit,.01,1e9)||money(s.unit)!==s.unit) bad('Invalid preset or unit.'); if(s.layouts!==undefined&&!Array.isArray(s.layouts))bad('Invalid optional layout data.'); return s;}
    if (!['legacy','phase'].includes(s.mode)||!Array.isArray(s.layouts)||!s.layouts.length||s.layouts.length>30) bad('Use 1–30 layouts and a valid mode.');
    const ids=new Set();
    for(const l of s.layouts) {
      if(!Array.isArray(l.bets)||!l.bets.length||l.bets.length>8) bad('Each layout needs 1–8 distinct bet spots.');
      const spots=new Set();
      for(const b of l.bets) {
        if(!validId(b.uid)||ids.has(b.uid)||!Object.hasOwn(BetSpotsPaytable,b.spot)||spots.has(b.spot)||!finite(b.amount,.01,1e9)||money(b.amount)!==b.amount) bad('Invalid or duplicate bet ID/spot, or amount (use cents).');
        ids.add(b.uid); spots.add(b.spot);
      }
    }
    if(s.mode==='phase') { if(s.layouts.length!==1||!s.layouts[0].phaseRules) bad('Phase mode requires exactly one layout and phase rules.'); validatePhaseRules(s.layouts); if(s.layouts[0].phaseRules.phases.length>50||s.layouts[0].phaseRules.groups.length>30)bad('Maximum 50 phases and 30 groups.'); }
    const modes=ADJUSTMENT_MODES.map(x=>x.value);
    function adj(a) {
      if(!a||!modes.includes(a.mode)) bad('Invalid adjustment mode.');
      if(a.mode==='resetTo'&&!ids.has(a.targetUid)) bad('Reset target does not exist.');
      if(['flat','multiplier','fixedUnit','compoundUnit'].includes(a.mode)&&!finite(a.value,a.mode==='multiplier'?0:-1e9,1e9)) bad('Invalid adjustment value.');
      if(a.mode==='multiplier'&&!['current','original'].includes(a.base)) bad('Select multiplier base.');
      if(a.mode==='formula'&&(!parseFormula(a.formula)||parseFormula(a.formula).some(t=>!Number.isFinite(t.value??0)))) bad('Invalid formula.');
    }
    for(const l of s.layouts) for(const b of l.bets) {
      adj(b.onWin||(s.mode==='phase'?{mode:'rebet'}:null));adj(b.onLoss||(s.mode==='phase'?{mode:'rebet'}:null));adj(b.onPush||{mode:'rebet'});
      const links=b.linkedRules??(s.mode==='phase'?[]:null);if(!Array.isArray(links)||links.length>30) bad('Invalid linked rules.');
      for(const rule of links) {
        if(!['any','all','exactlyOne'].includes(rule.condition)||!['win','lose','push','breakEven'].includes(rule.outcome)||!Array.isArray(rule.triggerUids)||!rule.triggerUids.length||new Set(rule.triggerUids).size!==rule.triggerUids.length||rule.triggerUids.some(id=>id===b.uid||!l.bets.some(t=>t.uid===id))) bad('Linked triggers must be other bets in the same layout.');
        adj(rule.adjustment);
      }
    }
    return s;
  }
  function config(c) {
    for(const [k,lo,hi] of [['bankroll',.01,1e9],['minBet',.01,1e9],['maxBet',.01,1e9],['stopLoss',0,1e9],['takeProfit',0,1e10],['hands',1,5000],['sessions',1,3000],['seed',0,4294967295],['decks',1,8]]) if(!finite(c[k],lo,hi)) bad('Invalid '+k);
    for(const k of ['hands','sessions','seed','decks']) if(!Number.isInteger(c[k])) bad(k+' must be an integer.');
    for(const k of ['bankroll','minBet','maxBet','stopLoss','takeProfit']) if(money(c[k])!==c[k]) bad(k+' must use cents.');
    if(c.minBet>c.maxBet||c.stopLoss>=c.bankroll&&c.stopLoss!==0||c.takeProfit!==0&&c.takeProfit<=c.bankroll) bad('Check table limits and absolute bankroll thresholds (0 disables).');
    return c;
  }
  function seeded(seed) {let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  function preset(key,unit=5) {return {game:'baccarat',version:1,name:AutoStrategies[key].label,mode:'preset',preset:key,unit};}
  function phaseExample() {
    const s=fresh();s.name='Two-group phase example';s.mode='phase';s.layouts[0].bets=[bet('banker',10),bet('tie',2)];s.layouts[0].bets[1].phaseGroup='B';
    s.layouts[0].phaseRules={version:1,initial:'base',groups:['A','B'],phases:[{id:'base',transitions:{profit:{next:'base',action:'reset'},breakEven:{next:'base',action:'keep'},loss:{next:'elevated',action:'multiply',group:'A',multiplier:2}}},{id:'elevated',transitions:{profit:{next:'base',action:'reset'},breakEven:{next:'elevated',action:'keep'},loss:{next:'base',action:'reset'}}}]};return s;
  }
  function createRun(s,c,seed=c.seed) {
    validate(s);config(c);
    const shoe=new Shoe(c.decks,seeded(seed),true), originals=Object.create(null), amounts=Object.create(null);
    for(const l of (s.mode==='preset'?[]:s.layouts)) for(const b of l.bets) originals[b.uid]=amounts[b.uid]=b.amount;
    const rules=s.mode==='phase'?s.layouts[0].phaseRules:null;
    const run={s,c,shoe,originals,amounts,phase:rules?.initial,bankroll:c.bankroll,peak:c.bankroll,maxDrawdown:0,hands:0,reason:null,history:[],progression:resetProgression(),netWins:0,netLosses:0,pushes:0,totalWager:0};
    run.step=()=>{
      if(run.reason) return null;
      if(run.hands>=c.hands){run.reason='completed';return null;}
      if(run.bankroll<=0){run.reason='busted';return null;}
      if(c.stopLoss&&run.bankroll<=c.stopLoss){run.reason='stopLoss';return null;}
      if(c.takeProfit&&run.bankroll>=c.takeProfit){run.reason='takeProfit';return null;}
      if(shoe.prepareHand())run.history=[];
      let layoutIndex=s.mode==='preset'?0:run.hands%s.layouts.length;
      let bets=s.mode==='preset'?[{uid:'preset',spot:AutoStrategies[s.preset].pickSide(run.history),amount:s.unit*AutoStrategies[s.preset].nextUnits(run.progression)}]:s.layouts[layoutIndex].bets;
      let wagers=[];
      for(const b of bets){let amount=s.mode==='preset'?b.amount:amounts[b.uid];if(!rules&&(amount===null||amount===0))continue;
        if(!Number.isFinite(amount)){run.reason='tableLimit';return null;}
        if(rules&&(amount<c.minBet||amount>c.maxBet)){run.reason='tableLimit';return null;}
        amount=money(rules?amount:Math.max(c.minBet,Math.min(c.maxBet,amount)));if(amount<=0)continue;
        if(s.mode!=='preset')amounts[b.uid]=amount;wagers.push({uid:b.uid,spot:b.spot,amount});
      }
      const total=money(wagers.reduce((a,b)=>a+b.amount,0));
      if(!total){if(s.mode!=='preset'&&Object.values(amounts).some(a=>a>0)){/* empty layout: observe and advance */}else{run.reason='noBets';return null;}}
      if(total>run.bankroll){run.reason='busted';return null;}
      const slate=new BetSlate();wagers.forEach(w=>slate.place(w.spot,w.amount));const result=playRound(shoe);const settled=settleSlate(slate,result);
      const outcomes=Object.fromEntries(wagers.map((w,i)=>[w.uid,settled.find(z=>z.key===w.spot)]));
      const net=money(settled.reduce((a,b)=>a+b.delta,0)), before=run.bankroll, phaseBefore=run.phase;
      run.bankroll=money(before+net);run.totalWager=money(run.totalWager+total);run.hands++;run.history.push(result);run.peak=Math.max(run.peak,run.bankroll);run.maxDrawdown=Math.max(run.maxDrawdown,money(run.peak-run.bankroll));
      if(net>0)run.netWins++;else if(net<0)run.netLosses++;else run.pushes++;
      if(s.mode==='preset') {if(settled[0].result!=='push')run.progression.lastUnits=AutoStrategies[s.preset].nextUnits(run.progression);advanceProgression(run.progression,s.preset,settled[0].result);}
      else if(rules){const t=rules.phases.find(p=>p.id===run.phase).transitions[phaseOutcome(net)];if(t.action==='reset')Object.assign(amounts,originals);if(t.action==='multiply')for(const b of bets)if(b.phaseGroup===t.group)amounts[b.uid]=money(amounts[b.uid]*t.multiplier);run.phase=t.next;}
      else for(const b of bets){const o=outcomes[b.uid];if(!o)continue;let a=o.result==='win'?b.onWin:o.result==='lose'?b.onLoss:b.onPush;
        for(const r of b.linkedRules){const triggers=r.triggerUids.map(id=>outcomes[id]);let match=false;if(r.outcome==='breakEven')match=triggers.every(Boolean)&&money(o.delta+triggers.reduce((sum,t)=>sum+t.delta,0))===0;else{const n=triggers.filter(t=>t?.result===r.outcome).length;match=r.condition==='any'?n>0:r.condition==='all'?n===triggers.length:n===1;}if(match){a=r.adjustment;break;}}
        const v=computeAdjustedAmount(a,amounts[b.uid],originals[b.uid],run.bankroll,c.bankroll*.01,originals);amounts[b.uid]=v===null?null:money(v);
      }
      if(run.bankroll<=0)run.reason='busted';else if(c.stopLoss&&run.bankroll<=c.stopLoss)run.reason='stopLoss';else if(c.takeProfit&&run.bankroll>=c.takeProfit)run.reason='takeProfit';else if(run.hands>=c.hands)run.reason='completed';
      return {hand:run.hands,result,wagers,settled,total,net,before,bankroll:run.bankroll,layout:layoutIndex+1,phaseBefore,phaseAfter:run.phase,nextAmounts:{...amounts}};
    };
    return run;
  }
  const mean = a=>a.reduce((s,v)=>s+v,0)/a.length;
  function quantile(sorted,p){let i=(sorted.length-1)*p,j=Math.floor(i);return sorted[j]+(sorted[Math.min(j+1,sorted.length-1)]-sorted[j])*(i-j);}
  function backtest(s,c,progress=()=>{}) {
    const finals=[],drawdowns=[],durations=[],reasons={},samples=[],points=Math.min(c.hands,200),sums=Array(points+1).fill(0),cols=Array.from({length:points+1},()=>[]);let totalWager=0;
    for(let i=0;i<c.sessions;i++){
      const r=createRun(s,c,(c.seed+Math.imul(i,2654435761))>>>0),path=[c.bankroll];while(!r.reason){const x=r.step();if(x)path.push(x.bankroll);}
      finals.push(r.bankroll);drawdowns.push(r.maxDrawdown);durations.push(r.hands);totalWager+=r.totalWager;reasons[r.reason]=(reasons[r.reason]||0)+1;
      const sampled=cols.map((col,j)=>{const x=path[Math.min(path.length-1,Math.round(j*c.hands/points))];col.push(x);sums[j]+=x;return x;});if(i<8)samples.push(sampled);
      if(i%25===0||i===c.sessions-1)progress(i+1,c.sessions);
    }
    finals.sort((a,b)=>a-b);const avg=mean(finals),n=finals.length;
    const data={name:s.name,total:n,avg,median:quantile(finals,.5),roiPct:(avg/c.bankroll-1)*100,profitable:finals.filter(x=>x>c.bankroll).length,breakEven:finals.filter(x=>x===c.bankroll).length,busted:reasons.busted||0,hitTableLimit:reasons.tableLimit||0,tookProfit:reasons.takeProfit||0,completedFull:reasons.completed||0,avgMaxDrawdown:mean(drawdowns),worstDrawdown:Math.max(...drawdowns),avgSpins:mean(durations),p10:quantile(finals,.1),p25:quantile(finals,.25),p75:quantile(finals,.75),p90:quantile(finals,.9),min:finals[0],max:finals[n-1],stdDev:Math.sqrt(mean(finals.map(x=>(x-avg)**2))),reasons,finals,samples,totalWager,trajectory:sums.map(x=>x/n),corridors:cols.map(col=>{col.sort((a,b)=>a-b);return [.1,.25,.5,.75,.9].map(p=>quantile(col,p));}),points};
    data.score=score(data,c.bankroll,c.hands);return data;
  }
  function score(d,start,hands){const clip=(v,max)=>Math.max(0,Math.min(max,v));const ret=clip(d.roiPct>=0?9+d.roiPct/12*6:9+d.roiPct/22.5*9,15)+clip((d.profitable/d.total-.15)/.65*15,15);const survival=20*Math.pow(clip(1-((d.busted+d.hitTableLimit+(d.reasons.noBets||0))/d.total)/.25,1),1.3)+15*clip(1-d.avgMaxDrawdown/start/.85,1);const consistency=clip(d.median>=start?6+(d.median/start-1)*15:6*d.median/start,10)+10*clip(d.p10/start/.75,1);const execution=8*clip(d.avgSpins/hands,1)+clip(d.tookProfit/d.total*7+d.completedFull/d.total*3.5,7);const total=Math.round((ret+survival+consistency+execution)*10)/10;return {total,grade:total>=88?'A+':total>=78?'A':total>=68?'B':total>=55?'C':total>=40?'D':'F',parts:[ret,survival,consistency,execution]};}
  return {copy,money,uid,bet,fresh,defaults,validate,config,seeded,preset,phaseExample,createRun,backtest,score};
})();
