(function(){
 // tab number -> [section id, title, page]; nav is identical on both pages, remote tabs navigate across
 var TABS=[
  [1,"v1","Inbox","mocks.html"],[2,"v2","Board of runs","mocks.html"],[3,"v3","Mission control","mocks.html"],
  [4,"v4","Env","mocks.html"],[5,"v5","Repo timeline","mocks.html"],[6,"v6","Day timeline","mocks.html"],
  [7,"v7","Replay","mocks.html"],[8,"v8","The room","mocks.html"],[9,"v9","Project dashboard","mocks.html"],
  [10,"v10","Gallery","mocks-surfaces.html"],[11,"v11","Canvas","mocks-surfaces.html"],[12,"v12","Traces","mocks-surfaces.html"],
  [13,"v13","Decisions","mocks-surfaces.html"],[14,"v14","Plans and todos","mocks-surfaces.html"],[15,"v15","Knowledge graph","mocks-surfaces.html"],
  [16,"v16","Calendar and mail","mocks-surfaces.html"],[17,"v17","Voice-first","mocks-surfaces.html"],[18,"v18","Terminal tiling","mocks-surfaces.html"],
  [19,"v19","Ambient","mocks-surfaces.html"]
 ];
 var nav=document.getElementById("nav");
 var here=location.pathname.split("/").pop()||"mocks.html";
 var local={};TABS.forEach(function(t){if(t[3]==here)local[t[0]]=document.getElementById(t[1])});
 var firstLocal=TABS.filter(function(t){return local[t[0]]})[0][0];
 function go(n){var t=TABS[n-1];if(!t)return;if(t[3]==here)location.hash="tab"+n;else location.href=t[3]+"#tab"+n}
 TABS.forEach(function(t){var b=document.createElement("button");b.innerHTML="<b>"+t[0]+"</b>"+t[2];b.onclick=function(){go(t[0])};nav.appendChild(b)});
 var btns=[].slice.call(nav.querySelectorAll("button"));
 function current(){var m=/^#tab(\d+)$/.exec(location.hash);var n=m?+m[1]:firstLocal;return (n<1||n>19)?firstLocal:n}
 function show(){
  var n=current();var t=TABS[n-1];
  if(t&&t[3]!=here){location.replace(t[3]+"#tab"+n);return}
  TABS.forEach(function(t2,i){if(local[t2[0]])local[t2[0]].classList.toggle("on",t2[0]==n);btns[i].classList.toggle("on",t2[0]==n)});
  window.scrollTo(0,0)
 }
 window.addEventListener("hashchange",show);show();
 document.addEventListener("keydown",function(e){if(e.target.tagName=="INPUT")return;var n=current();if(e.key=="ArrowRight"&&n<19)go(n+1);if(e.key=="ArrowLeft"&&n>1)go(n-1)});
})();
