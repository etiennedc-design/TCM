const K='#191916', R='#ed3d29', Y='#ffbf0b', B='#1749cf', W='#f8f6ee';
const circle=(x,y,r,f)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'"/>',
box=(x,y,w,h,f)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+f+'"/>',
draw=(d,f)=>'<path d="'+d+'" fill="'+f+'"/>',
many=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join(''),
tile=(x,y,n,m,w,f)=>many(n*m,i=>box(x+i%n*w,y+Math.floor(i/n)*w,w,w,(i%n+Math.floor(i/n))%2?W:f)),
bowl=(x,y,r,f)=>draw('M'+(x-r)+' '+y+'a'+r+' '+r+' 0 0 0 '+r*2+' 0Z',f);
const pictures=[
 draw('M30 90A62 62 0 0 1 92 28v62Z',Y)+circle(151,95,48,Y)+
 draw('M110 57Q59 28 43 85Q30 137 91 164L110 156L128 164Q187 133 177 85Q161 28 110 57Z',R)+
 draw('M108 60Q99 21 70 16L74 5Q111 10 116 59Z',K)+draw('M114 44Q115 0 167 9Q159 45 114 44Z',K)+
 box(17,89,16,42,K)+many(3,i=>box(17+6*i,54,4,36,K))+box(23,125,5,39,K)+
 draw('M196 60Q179 74 182 118H190V165H196Z',K)+
 draw('M30 123H189Q179 184 110 184Q43 184 30 123',B)+box(80,184,60,8,B)+
 tile(44,192,11,2,12,K),
 circle(109,108,88,Y)+circle(109,108,65,W)+circle(109,108,52,B)+circle(109,108,35,W)+circle(109,108,24,R)+box(14,79,6,98,K)+box(7,74,20,20,K)+many(3,i=>box(7+i*8,43,4,35,K))+draw('M211 47Q186 75 193 119H203V177H211Z',K),
 box(36,16,148,185,B)+box(36,16,148,39,Y)+circle(59,35,10,K)+circle(89,35,10,W)+box(132,31,37,8,K)+circle(110,127,61,K)+circle(110,127,50,W)+draw('M60 127Q80 98 110 127T160 127A50 50 0 0 1 60 127',R),
 draw('M71 23H149L211 77L176 115L156 99V196H64V99L44 115L9 77Z',B)+bowl(110,23,36,Y)+bowl(110,23,22,W)+box(64,142,92,23,R)+box(64,174,92,10,Y)+box(116,80,30,18,W)+bowl(131,98,15,W),
 draw('M31 126L31 184H187V126Z',B)+bowl(109,176,32,B)+circle(66,72,48,Y)+circle(130,100,47,R)+draw('M162 0Q162 48 215 48Q162 48 162 95Q162 48 116 48Q162 48 162 0',K)+many(3,i=>box(50+i*44,137,19,32,W)),
 box(39,81,143,115,Y)+box(136,29,25,48,K)+draw('M9 96L110 7L211 96Z',R)+box(60,125,51,71,B)+circle(148,140,21,K)+box(19,196,182,8,K),
 draw('M16 40L108 65V202L16 177Z',B)+draw('M204 40L112 65V202L204 177Z',R)+circle(110,36,29,Y)+many(4,i=>draw('M36 '+(85+i*20)+'l53 14v6l-53-14Z',W))+box(139,91,36,50,K),
 circle(79,58,43,R)+draw('M6 185A73 73 0 0 1 152 185Z',B)+circle(161,97,32,Y)+draw('M110 185A51 51 0 0 1 212 185Z',K)+bowl(80,116,22,W),
 circle(110,110,96,R)+box(85,43,50,134,W)+box(43,85,134,50,W),
 draw('M10 73L110 10L210 73Z',B)+circle(110,49,13,Y)+many(4,i=>box(33+i*44,83,23,83,i===3?R:K))+box(20,174,180,13,K)+box(10,193,200,9,K),
 circle(132,73,62,Y)+draw('M5 133L68 41L139 133Z',R)+draw('M81 133L144 68L214 133Z',K)+many(4,i=>box(18+7*i,142+15*i,184-14*i,9,B)),
 circle(70,76,48,R)+circle(150,76,48,B)+draw('M31 104L110 198L189 104Z',Y)+draw('M110 49A48 48 0 0 1 110 103A48 48 0 0 1 110 49',K)
];
function wheelArt(m){
 const pt=(r,d)=>[220+r*Math.sin(d*Math.PI/180),220-r*Math.cos(d*Math.PI/180)].join(' ');
 const sectors=many(12,i=>{
 const d=((i-m+12)%12)*30, a=d-15,b=d+15;
 const [x,y]=pt(187,d).split(' ');
 return '<path data-m="'+i+'" stroke="'+K+'" stroke-width="2.4" fill="'+(i===m?R:W)+'" d="M'+pt(217,a)+'A217 217 0 0 1 '+pt(217,b)+'L'+pt(158,b)+'A158 158 0 0 0 '+pt(158,a)+'Z"/><text x="'+x+'" y="'+y+'" dy=".35em" text-anchor="middle" '+(i===m?'style="fill:white"':'')+'>'+String(i+1).padStart(2,'0')+'</text>'});
 return '<svg viewBox="0 0 440 440" aria-hidden="true">'+sectors+'</svg>'
}

// Illustrations du questionnaire de départ
const householdArt={
 pet:draw('M26 112V24L86 62H134L194 24V112Z',Y)+bowl(110,110,84,Y)+draw('M26 24L86 62H26Z',R)+draw('M134 62L194 24V62Z',B)+circle(76,106,17,K)+circle(144,106,17,K)+circle(80,102,5,W)+circle(148,102,5,W)+draw('M95 132H125L110 149Z',R)+box(5,139,70,4,K)+box(12,154,65,4,K)+box(145,139,70,4,K)+box(143,154,65,4,K),
 car:circle(160,64,43,Y)+draw('M28 117L65 56H140L180 117Z',B)+draw('M48 109L74 67H95V109ZM106 109V67H133L159 109Z',W)+box(9,112,202,52,R)+box(193,118,18,14,Y)+[58,164].map(x=>circle(x,161,29,K)+circle(x,161,12,W)).join(''),
 garden:circle(166,48,38,Y)+box(67,90,14,100,K)+circle(74,76,58,B)+draw('M111 190A77 77 0 0 1 188 113V190Z',R)+box(12,184,196,10,K)+many(6,i=>box(13+i*19,150,9,34,Y)),
 baby:circle(165,168,26,K)+circle(58,168,26,K)+circle(165,168,10,W)+circle(58,168,10,W)+bowl(110,83,91,R)+draw('M19 78A84 84 0 0 1 103  8V78Z',Y)+box(19,79,182,12,K)+circle(147,57,23,B),
 dish:box(34,12,152,196,B)+box(34,12,152,34,Y)+circle(55,29,8,K)+box(120,25,48,7,K)+many(4,i=>circle(90+i*18,123,46,W)+circle(90+i*18,123,40,i===3?R:K))+box(43,155,134,8,K),
 host:box(39,81,143,115,Y)+draw('M9 96L110 7L211 96Z',R)+box(44,125,133,18,K)+circle(75,134,40,B)+circle(75,134,17,W)+box(135,135,13,28,K)+box(164,135,13,28,K)
};
