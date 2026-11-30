(function(root,factory){
  'use strict';
  var fallback=root.PresenceWeeklyCatchupModel;
  if(typeof module==='object'&&module.exports&&typeof require==='function')fallback=require('./presence-weekly-catchup-model.js');
  var api=factory(root,fallback);root.PresenceWeeklyCatchupShare=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis,function(root,fallback){
  'use strict';
  var WIDTH=1080,MAX_HEIGHT=2400,MARGIN=64,CONTENT=WIDTH-MARGIN*2,HEADER=252,FOOTER=104;
  var COLORS={paper:'#F7F5EC',ink:'#153E31',muted:'#647267',gold:'#B68B39',line:'#D9DEC9',white:'#FFFFFF',soft:'#E9EFE1',warm:'#F4E7C7'};
  var FONT='"Pretendard Variable", Pretendard, "Wanted Sans Variable", "Apple SD Gothic Neo", sans-serif';
  var TITLES=['1. 좋았던 점','2. 아쉬웠던 점','3. 특이사항 있는 인원','4. 오너에게 요청하고 싶은거(선택사항)','5. 액션플랜'];
  var FIELDS=['good','regret','people','request','action'];
  function model(){var M=root.PresenceWeeklyCatchupModel||fallback;if(!M)throw Error('공유 자료 도구를 먼저 불러와 주세요.');return M;}
  function graphemes(value){var text=String(value);return typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(text),function(item){return item.segment;}):Array.from(text);}
  function wrapText(value,width,measure){
    if(!(width>0)||typeof measure!=='function')throw Error('공유 이미지의 본문 너비를 확인해 주세요.');
    var output=[];
    String(value).split('\n').forEach(function(paragraph){
      if(paragraph===''){output.push('');return;}
      var chars=graphemes(paragraph),line='';
      chars.forEach(function(char){
        if(line&&measure(line+char)>width){
          var split=line.lastIndexOf(' ');
          if(split>0&&measure(line.slice(0,split+1))>width*.45){output.push(line.slice(0,split+1));line=line.slice(split+1)+char;}
          else{output.push(line);line=char;}
        }else line+=char;
      });
      output.push(line);
    });
    return output;
  }
  function number(value,avg){return value===null||value===undefined?'—':Number(value).toLocaleString('ko-KR',{maximumFractionDigits:avg?2:0});}
  function createLayout(snapshot,measure){
    var M=model(),data=M.createShareSnapshot(snapshot),teamSize=measure(data.teamName,54,700)>CONTENT?40:54,teamLines=wrapText(data.teamName,CONTENT,function(value){return measure(value,teamSize,700);}),header={teamSize:teamSize,teamLines:teamLines,dateY:96+teamLines.length*50+16},pages=[],page=null;
    var headerHeight=Math.max(HEADER,header.dateY+70),y=headerHeight;
    function next(){page={commands:[],height:0};pages.push(page);y=headerHeight;}
    function space(height){if(y+height>MAX_HEIGHT-FOOTER){next();return true;}return false;}
    function text(value,x,top,size,weight,color){page.commands.push({type:'text',text:String(value),x:x,y:top,size:size,weight:weight||500,color:color||COLORS.ink});}
    function rect(x,top,width,height,fill,radius,stroke){page.commands.push({type:'rect',x:x,y:top,width:width,height:height,fill:fill,radius:radius||0,stroke:stroke||null});}
    function wrapped(value,width,size,weight){return wrapText(value,width,function(line){return measure(line,size,weight||500);});}
    function lines(value,options){
      options=options||{};var size=options.size||42,lineHeight=options.lineHeight||60,rows=wrapped(value,options.width||CONTENT,size,options.weight||500);
      rows.forEach(function(row){space(lineHeight);text(row,options.x===undefined?MARGIN:options.x,y,size,options.weight||500,options.color);y+=lineHeight;});
      return rows.length;
    }
    function section(title,minimum){
      var rows=wrapped(title,CONTENT,42,700),h=rows.length*58+22;space(h+(minimum||60));
      rect(MARGIN,y+5,7,42,COLORS.gold,3);rows.forEach(function(row){text(row,MARGIN+24,y,42,700);y+=58;});y+=22;
    }
    function metricCards(){
      var cells=[['달성 세일즈',number(data.metrics.sales),'건',data.metrics.salesManual],['총 필드 인원',number(data.metrics.fieldDays),'명',data.metrics.fieldDaysManual],['전체 AVG',number(data.metrics.avg,true),'',data.metrics.avgManual]],gap=18,w=(CONTENT-gap*2)/3;
      var sizes=cells.map(function(cell){var size=64;while(size>40&&measure(cell[1],size,700)>w-44)size-=2;return size;});
      var heights=cells.map(function(cell,i){return 74+wrapped(cell[1],w-44,sizes[i],700).length*(sizes[i]+12)+54;});
      var h=Math.max.apply(Math,heights);
      if(h+30>MAX_HEIGHT-headerHeight-FOOTER){section('전체 주간 실적',60);cells.forEach(function(cell){lines(cell[0]+': '+cell[1]+(cell[2]?' '+cell[2]:''),{size:42,lineHeight:60,weight:700});});y+=24;return;}
      space(h+30);
      cells.forEach(function(cell,i){var x=MARGIN+i*(w+gap);rect(x,y,w,h,i===2?COLORS.ink:COLORS.white,22);var color=i===2?COLORS.paper:COLORS.ink;text(cell[0],x+22,y+26,34,600,color);var values=wrapped(cell[1],w-44,sizes[i],700);values.forEach(function(row,n){text(row,x+22,y+78+n*(sizes[i]+12),sizes[i],700,color);});text(cell[3]?'직접 입력 반영':cell[2]?cell[2]+' · 원본 기준':'세일즈 ÷ 필드',x+22,y+h-48,34,500,i===2?'#C9D5C6':COLORS.muted);});
      y+=h+30;
      if(data.metrics.salesManual||data.metrics.fieldDaysManual||data.metrics.avgManual){lines('전체 수치에 직접 입력한 값을 반영했어요.',{size:36,lineHeight:52,color:COLORS.muted});y+=14;}
    }
    function memberRows(){
      section('팀원별 실적 · 원본 기록',100);
      if(!data.rows.length){lines('확인된 필드 기록 없음',{size:40,color:COLORS.muted});y+=24;return;}
      data.rows.forEach(function(row){
        var parts=[wrapped(row.name,300,42,700),wrapped(number(row.fieldDays)+(row.fieldDays===null?'':'일'),170,40,600),wrapped(number(row.sales)+(row.sales===null?'':'건'),170,40,600),wrapped(number(row.avg,true),190,40,600)];
        var rowHeight=Math.max(1,...parts.map(function(part){return part.length;}))*56+32;
        if(rowHeight>MAX_HEIGHT-headerHeight-FOOTER-140){
          section(row.name,60);lines('필드 '+number(row.fieldDays)+'일 · 세일즈 '+number(row.sales)+'건 · AVG '+number(row.avg,true),{size:40,lineHeight:58});y+=24;return;
        }
        if(space(rowHeight+60))section('팀원별 실적 · 원본 기록 (계속)',rowHeight+60);
        rect(MARGIN,y,CONTENT,rowHeight+42,COLORS.white,16);var columns=[MARGIN+24,MARGIN+350,MARGIN+548,MARGIN+744],labels=['팀원','필드','세일즈','AVG'];
        labels.forEach(function(label,i){text(label,columns[i],y+14,34,500,COLORS.muted);});
        parts.forEach(function(part,i){part.forEach(function(value,n){text(value,columns[i],y+62+n*56,i===0?42:40,i===0?700:600);});});
        y+=rowHeight+60;
      });
      if(data.metrics.salesManual||data.metrics.fieldDaysManual||data.metrics.avgManual){lines('팀원별 수치는 직접 입력한 전체 합계와 별개인 원본 기록이에요.',{size:36,lineHeight:52,color:COLORS.muted});y+=18;}
      y+=10;
    }
    function recruiting(){
      var value=data.recruiting;if(!value.enabled)return;
      section('임재영 개인 리쿠르팅',136);
      if(value.mode==='camp'){
        var rows=M.recruitingRows(value),gap=20,w=(CONTENT-gap)/2;
        for(var i=0;i<4;i+=2){
          var pair=rows.slice(i,i+2),size=48,pieces=pair.map(function(row){return wrapped(row.display,w-48,size,700);}),h=Math.max.apply(Math,pieces.map(function(part){return part.length;}))*64+100;
          if(space(h+22))section('임재영 개인 리쿠르팅 (계속)',h+22);
          pair.forEach(function(row,index){var x=MARGIN+index*(w+gap);rect(x,y,w,h,COLORS.white,18);text(row.label,x+24,y+20,40,600);pieces[index].forEach(function(part,line){text(part,x+24,y+78+line*64,size,700);});});y+=h+22;
        }
        lines(rows.slice(4).map(function(row){return row.label+' '+row.display;}).join('   ·   '),{size:40,lineHeight:58,color:COLORS.muted});y+=12;
        lines(value.status==='ready'?'Crew Camp 성장 기록 · 단계별 발생일 기준':M.recruitingCaption(value),{size:36,lineHeight:52,color:COLORS.muted});if(value.status==='ready'&&value.invalidEvents)lines('날짜 확인이 필요한 이력 '+value.invalidEvents+'건 제외',{size:36,lineHeight:52,color:COLORS.muted});y+=20;
        if(value.daily.length){section('일별 입력 참고 · 별도 기록',60);lines('위 성장 기록에 합산하지 않은 일별 입력입니다.',{size:36,lineHeight:52,color:COLORS.muted});value.daily.forEach(function(field){lines(({recruit:'리쿠르팅',showup:'쇼업',starter:'스타터'})[field.key]+' '+number(field.total)+'건 · 기록 '+field.knownDays+'/7일 · 미입력 '+field.missingDays+'일',{size:36,lineHeight:52,color:COLORS.muted});});y+=20;}
        return;
      }
      var total=value.status==='error'?'확인 불가':value.status==='loading'?'불러오는 중':number(value.total)+(value.total===null?'':'건');
      lines(total,{size:58,lineHeight:76,weight:700});
      lines('기록 확인 '+value.knownDays+'/7일 · 미입력 '+value.missingDays+'일',{size:36,lineHeight:52,color:COLORS.muted});y+=24;
    }
    next();metricCards();
    if(data.sourceStatus!=='ready'||data.sourceWarning){section('기록 확인',60);if(data.sourceStatus!=='ready')lines(data.sourceStatus==='error'?'원본 실적을 불러오지 못했어요.':'원본 실적을 불러오는 중이에요.',{size:38,lineHeight:56,color:COLORS.muted});if(data.sourceWarning)lines(data.sourceWarning,{size:38,lineHeight:56,color:COLORS.muted});y+=24;}
    memberRows();recruiting();
    FIELDS.forEach(function(field,index){
      section(TITLES[index],60);var content=data.notes[field]===''?'—':data.notes[field];
      var body=wrapped(content,CONTENT,42,500);
      body.forEach(function(line){if(space(60))section(TITLES[index]+' (계속)',60);text(line,MARGIN,y,42,500,content==='—'?COLORS.muted:COLORS.ink);y+=60;});y+=32;
    });
    pages.forEach(function(item,index){var last=index===pages.length-1?y:MAX_HEIGHT-FOOTER;item.height=Math.max(900,Math.min(MAX_HEIGHT,Math.ceil(last+FOOTER)));});
    return {snapshot:data,pages:pages,width:WIDTH,maxHeight:MAX_HEIGHT,header:header,headerHeight:headerHeight,fingerprint:M.fingerprint(data)};
  }
  function roundRect(ctx,x,y,w,h,r,fill,stroke){
    ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(x,y,w,h,r);else{r=Math.min(r,w/2,h/2);ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
    if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}
  }
  function drawText(ctx,value,x,y,size,weight,color){ctx.font=(weight||500)+' '+size+'px '+FONT;ctx.fillStyle=color||COLORS.ink;ctx.textBaseline='top';ctx.fillText(String(value),x,y);}
  function drawPage(ctx,layout,page,index){
    var data=layout.snapshot;ctx.fillStyle=COLORS.paper;ctx.fillRect(0,0,WIDTH,page.height);
    ctx.fillStyle=COLORS.ink;ctx.fillRect(0,0,WIDTH,12);
    drawText(ctx,'PRESENCE  /  WEEKLY CATCH-UP',MARGIN,45,32,700,COLORS.gold);
    layout.header.teamLines.forEach(function(line,n){drawText(ctx,line,MARGIN,96+n*50,layout.header.teamSize,700,COLORS.ink);});
    var dateY=layout.header.dateY;
    drawText(ctx,data.period.start.replace(/-/g,'.')+' — '+data.period.end.replace(/-/g,'.'),MARGIN,dateY,36,500,COLORS.muted);
    if(data.unsaved||data.readOnly){var badge=data.unsaved?'미저장 작성 내용 포함':'읽기 전용';ctx.font='500 34px '+FONT;var w=ctx.measureText(badge).width+34;roundRect(ctx,WIDTH-MARGIN-w,dateY-2,w,48,COLORS.warm,12);drawText(ctx,badge,WIDTH-MARGIN-w+17,dateY+5,34,500,COLORS.ink);}
    page.commands.forEach(function(command){if(command.type==='text')drawText(ctx,command.text,command.x,command.y,command.size,command.weight,command.color);else roundRect(ctx,command.x,command.y,command.width,command.height,command.radius,command.fill,command.stroke);});
    var foot=page.height-68;ctx.strokeStyle=COLORS.line;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(MARGIN,foot-22);ctx.lineTo(WIDTH-MARGIN,foot-22);ctx.stroke();drawText(ctx,'PRESENCE · 주간 캐치업',MARGIN,foot,34,600,COLORS.muted);
    var count=String(index+1).padStart(2,'0')+' / '+String(layout.pages.length).padStart(2,'0');ctx.font='600 34px '+FONT;drawText(ctx,count,WIDTH-MARGIN-ctx.measureText(count).width,foot,34,600,COLORS.muted);
  }
  async function fontsReady(document){
    if(!document.fonts)return;
    var timer;try{await Promise.race([Promise.all([document.fonts.ready,document.fonts.load('600 42px '+FONT,'프레젠스 주간 캐치업')]),new Promise(function(_,reject){timer=setTimeout(function(){reject(Error('공유 이미지 글꼴을 준비하지 못했어요. 잠시 후 다시 시도해 주세요.'));},10000);})]);}finally{clearTimeout(timer);}
  }
  function toBlob(canvas){return new Promise(function(resolve,reject){canvas.toBlob(function(blob){if(blob&&blob.size)resolve(blob);else reject(Error('공유 이미지를 만들지 못했어요. 다시 시도해 주세요.'));},'image/png');});}
  async function render(value){
    if(!root.document||typeof root.document.createElement!=='function')throw Error('이미지는 브라우저에서 만들 수 있어요.');
    var M=model(),snapshot=M.createShareSnapshot(value);await fontsReady(root.document);
    var canvas=root.document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('이 브라우저에서 공유 이미지를 만들 수 없어요.');
    var layout=createLayout(snapshot,function(text,size,weight){ctx.font=weight+' '+size+'px '+FONT;return ctx.measureText(text).width;}),pages=[];
    try{
      for(var i=0;i<layout.pages.length;i++){
        var page=layout.pages[i];canvas.width=WIDTH;canvas.height=page.height;drawPage(ctx,layout,page,i);
        var blob=await toBlob(canvas),safe=snapshot.teamName.replace(/[^\p{L}\p{N}_-]+/gu,'_');
        pages.push({blob:blob,fileName:'Presence_'+safe+'_'+snapshot.period.start+'_catchup_'+String(i+1).padStart(2,'0')+'.png',width:WIDTH,height:page.height});
        // One canvas at a time; encoded Blobs hold prior pages without retaining
        // a full RGBA backing store for every page.
        canvas.width=0;canvas.height=0;
      }
    }catch(error){pages.length=0;throw error;}finally{canvas.width=0;canvas.height=0;}
    return {pages:pages,fingerprint:layout.fingerprint};
  }
  return {render:render,createLayout:createLayout,wrapText:wrapText,width:WIDTH,maxHeight:MAX_HEIGHT};
});
