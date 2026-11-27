const ErrorLogger={info(){},warn(){},error(){}};
try {
  importScripts('engine.js','paytable.js','chips.js','bot.js','phase-rules.js','strategy.js');
  self.onmessage = e => {
    try {
      const {strategies,config}=e.data;
      const results=strategies.map((s,i)=>BaccaratLab.backtest(s,config,(done,total)=>self.postMessage({type:'progress',done,total,index:i,count:strategies.length})));
      self.postMessage({type:'done',results});
    } catch(err) { self.postMessage({type:'error',message:err.message}); }
  };
  self.postMessage({type:'ready'});
} catch(err) { self.postMessage({type:'error',message:'Worker initialization failed: '+err.message}); }
