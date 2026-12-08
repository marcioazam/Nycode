(function(){
 var S=6*60,E=16*60,span=E-S;function p(t){var a=t.split(":");return ((+a[0]*60+ +a[1])-S)/span*100}
 var hrs=document.getElementById("t6hrs");for(var h=6;h<=16;h++){var s=document.createElement("span");s.style.left=((h*60-S)/span*100)+"%";s.textContent=(h<10?"0":"")+h+":00";hrs.appendChild(s)}
 var C={o:"var(--violet)",s:"var(--blue)",g:"var(--green)",h:"var(--yellow)"};
 var lanes=[
  ["p3 step 0b","dot a",[["09:12","09:40","o",9],["09:40","09:52","w"],["09:52","10:30","o",14],["10:30","11:05","o",11],["11:40","12:20","o",16],["12:20","12:31","w"],["12:31","13:30","o",22],["13:30","13:40","w"],["13:40","13:57","o",9],["13:57","14:10","w"]]],
  ["kit-owner build","dot b",[["11:20","12:05","s",18],["12:10","12:50","s",15],["13:05","13:58","s",20,1]]],
  ["astra review","dot",[["13:45","14:10","o",8]]],
  ["sol review","dot g",[["10:15","10:50","g",9],["11:00","11:30","g",7],["12:50","13:40","g",12],["13:40","14:10","w"]]],
  ["Discord plugin design","dot",[["08:10","09:05","o",12],["09:05","09:20","w"],["09:20","10:40","o",15],["12:20","13:31","o",10]]],
  ["Discord bot: grants","dot",[["13:02","13:40","s",14],["13:42","14:10","s",9]]],
  ["Journal","dot y",[["07:30","07:34","h",2],["12:15","12:18","h",2],["14:01","14:10","h",3]]],
  ["slayer CVE check","dot",[["06:00","06:02","h",3]]],
  ["Mario","P",[["08:05","11:10"],["11:35","13:46"]]],
  ["Cristina","P",[["09:30","12:00"],["12:40","14:10"]]],
  ["Colin","P",[["12:55","14:10"]]]
 ];
 var box=document.getElementById("t6lanes");
 lanes.forEach(function(l){var row=document.createElement("div");row.className="lane"+(l[1]=="P"?" person":"");
  var nm=document.createElement("div");nm.className="nm";
  if(l[1]=="P"){var cls={Mario:"m",Cristina:"c",Colin:"co"}[l[0]];nm.innerHTML='<span class="av '+cls+'" style="width:16px;height:16px;font-size:8px">'+{Mario:"M",Cristina:"C",Colin:"CO"}[l[0]]+'</span><span class="muted">'+l[0]+'</span>'}
  else nm.innerHTML='<span class="'+l[1]+'"></span>'+l[0];
  var tr=document.createElement("div");tr.className="track";
  l[2].forEach(function(b){var d=document.createElement("div");d.className="blk";var a=p(b[0]),z=p(b[1]);d.style.left=a+"%";d.style.width=Math.max(.25,z-a)+"%";
   if(l[1]=="P"){d.style.background="rgba(232,227,216,.28)"}
   else if(b[2]=="w"){d.className+=" wait"}
   else{d.style.background=C[b[2]];d.style.opacity=".85";if(b[4])d.className+=" fail";var n=b[3]||0;for(var i=0;i<n;i++){var t=document.createElement("i");t.className="tick";t.style.left=(4+((i*37)%92))+"%";d.appendChild(t)}}
   tr.appendChild(d)});
  row.appendChild(nm);row.appendChild(tr);box.appendChild(row)});
 var sc=document.createElement("div");sc.className="scrub";sc.innerHTML="<b>14:03</b>";sc.style.left="calc(190px + (100% - 190px) * "+(p("14:03")/100)+")";box.appendChild(sc);
})();
