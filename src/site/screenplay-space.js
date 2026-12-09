// SCREENPLAY (/screenplay): the scenario space — a 3D map of the world's possible states over the next year.
// The model and its drawing as written in the original page (scenario-space.html), run as a module: three.js and its
// orbit controls come from the site's own bundle (the site allows no outside scripts). It opens after sign-in, like
// CONTEXT and SITUATION; its texts stay in Ukrainian.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/* eslint-disable */
export function startScreenplay() {

const SRC={
 pmA:'Polymarket «Russia x Ukraine ceasefire agreement by…», знімок ≈26.11.2026: перехід до перемир\'я калібровано на ринок',
 kFed:'Kalshi: рішення ФРС 9.12.2026 і засідання 15.09.2027, знімки 3–4.12.2026',
 kRec:'Kalshi «Recession in 2027», 5.12.2026',
 eia:'EIA Short-Term Energy Outlook, листопад 2026 (базова траєкторія ціни)',
 tw:'Swift Centre (блокада до середини 2027) і Metaculus (вторгнення до 2028)',
 ep:'Європейська правда, 20.11.2026; засідання Ради ЄС 15.12.2026',
 rx:'Reaction, оновлення прогнозу BTC 7.12.2026 (модель волатильності)',
 iran:'Війна США та Ізраїлю з Іраном з 28.02.2026; CFR: «погіршується»',
 metN:'Metaculus «Any nuclear weapon used (non-test)»: 2% до 2027, 5% до 2030 (3.11.2026)',
 pmNK:'Polymarket «Will North Korea invade South Korea before 2027?»',
 cfr:'CFR Global Conflict Tracker (статус на 7.12.2026); переходи — оцінка Reaction',
 acled:'ACLED Conflict Index і Watchlist 2026; переходи — оцінка Reaction'};
const DOM=['Європа і Євразія','Близький Схід','Східна Азія','Південна і Центральна Азія','Африка','Америки','Світова економіка','Глобальні ризики'];
const STEPS=[{l:'грудень 2026',m:.8},{l:'I кв. 2027',m:3.8},{l:'II кв. 2027',m:6.8},{l:'III кв. 2027',m:9.8},{l:'IV кв. 2027',m:12.8}];
const DECS=.27;
const C=[
 {id:'ua',d:0,t:'Війна Росії проти України',k:'data',s:'pmA',n:'Ринок рахує, чи перемир\'я буде укладене до дати (до 30.11.2027 — 68%); точка показує, чи воно діє в цьому кварталі, з урахуванням можливого зриву.',st:['Мирна угода','Перемир\'я','Бойові дії','Ескалація, прорив фронту'],r:[3],s0:2,T:{'2>1':[.10,.18,.40,.15,.15],'1>0':.2,'1>2':.12,'2>3':.05,'3>2':.5,'3>1':.08,'0>2':.03}},
 {id:'eu',d:0,t:'Україна і ЄС',k:'est',s:'ep',st:['Переговори заблоковано','Кластери відкрито','Переговори просуваються'],s0:0,T:{'0>1':[.85,.1,.1,.1,.1],'1>2':.15,'1>0':.05,'2>1':.05}},
 {id:'nr',d:0,t:'НАТО–Росія',k:'est',s:'cfr',st:['Без зіткнень','Інцидент, обмежене зіткнення','Пряма війна'],r:[1,2],s0:0,T:{'0>1':.03,'1>0':.5,'1>2':.06,'2>1':.1},n:'28.10.2026 Polymarket давав 15,5% на зіткнення до кінця 2026; відтоді його не було.'},
 {id:'az',d:0,t:'Вірменія–Азербайджан',k:'est',s:'cfr',st:['Мирний договір','Переговори','Прикордонні бої'],r:[2],s0:1,T:{'1>0':.1,'1>2':.03,'2>1':.4,'0>1':.02},n:'CFR: «покращується».'},
 {id:'sk',d:0,t:'Сербія–Косово',k:'est',s:'acled',st:['Нормалізація','Напруга','Збройна ескалація'],r:[2],s0:1,T:{'1>0':.05,'1>2':.015,'2>1':.5,'0>1':.1}},
 {id:'ir',d:1,t:'США та Ізраїль — Іран',k:'est',s:'iran',st:['Угода','Перемир\'я, переговори','Обмежені удари','Повна війна, блокада Ормузу'],r:[3],s0:2,T:{'2>1':.2,'2>3':.05,'1>0':.25,'1>2':.2,'3>2':.35,'0>1':.05}},
 {id:'hz',d:1,t:'Ізраїль–Хезболла',k:'est',s:'cfr',st:['Перемир\'я тримається','Обмін ударами','Наземна операція в Лівані'],r:[2],s0:1,T:{'1>0':.15,'1>2':.08,'2>1':.35,'0>1':.15}},
 {id:'gz',d:1,t:'Газа',k:'est',s:'cfr',st:['Стабілізація з міжнародними силами','Крихке перемир\'я','Повномасштабні бої'],s0:1,T:{'1>0':.12,'1>2':.1,'2>1':.25,'0>1':.08},n:'CFR: «погіршується».'},
 {id:'ye',d:1,t:'Хусити і Червоне море',k:'est',s:'cfr',st:['Атаки припинено','Спорадичні атаки','Кампанія проти суден'],s0:2,T:{'2>1':.15,'1>0':.15,'1>2':.25,'0>1':.1}},
 {id:'sy',d:1,t:'Сирія',k:'est',s:'cfr',st:['Стабілізація','Локальні бої','Велика війна'],r:[2],s0:1,T:{'1>0':.08,'1>2':.06,'2>1':.3,'0>1':.15}},
 {id:'iq',d:1,t:'Ірак',k:'est',s:'cfr',st:['Поза війною','Удари по території','Втягнутий у війну'],s0:1,T:{'1>0':.2,'1>2':.06,'2>1':.3,'0>1':.15}},
 {id:'tk',d:1,t:'Туреччина–РПК',k:'est',s:'cfr',st:['Роззброєння завершено','Мирний процес','Відновлення боїв'],s0:1,T:{'1>0':.15,'1>2':.04,'2>1':.2},n:'CFR: «покращується».'},
 {id:'ly',d:1,t:'Лівія',k:'est',s:'cfr',st:['Єдиний уряд','Розкол','Бої за Тріполі'],s0:1,T:{'1>0':.03,'1>2':.06,'2>1':.35}},
 {id:'it',d:1,t:'Ізраїль–Туреччина',k:'est',s:'cfr',st:['Напруга','Військове зіткнення'],r:[1],s0:0,T:{'0>1':.015,'1>0':.6}},
 {id:'tw',d:2,t:'Тайвань',k:'data',s:'tw',st:['Статус-кво','Посилений тиск, навчання','Блокада','Вторгнення'],r:[2,3],s0:1,T:{'1>0':.15,'0>1':.3,'1>2':.045,'2>1':.3,'2>3':.12,'1>3':.008}},
 {id:'sc',d:2,t:'Китай–Філіппіни',k:'est',s:'cfr',st:['Спокій','Інциденти в морі','Збройне зіткнення'],s0:1,T:{'1>2':.04,'2>1':.6,'1>0':.1,'0>1':.4}},
 {id:'us',d:2,t:'США–Китай',k:'est',s:'cfr',st:['Розрядка','Конкуренція','Криза','Пряме зіткнення'],r:[3],s0:1,T:{'1>0':.1,'0>1':.2,'1>2':.08,'2>1':.4,'2>3':.05}},
 {id:'cj',d:2,t:'Китай–Японія',k:'est',s:'cfr',st:['Нормалізація','Напруга','Військове зіткнення'],r:[2],s0:1,T:{'1>0':.08,'0>1':.1,'1>2':.01,'2>1':.5}},
 {id:'kr',d:2,t:'Корейський півострів',k:'data',s:'pmNK',st:['Діалог','Напруга','Ядерне випробування','Війна'],r:[3],s0:1,T:{'1>0':.06,'0>1':.2,'1>2':.04,'2>1':.6,'1>3':[.015,.004,.004,.004,.004],'2>3':.03},n:'CFR: «розвивається».'},
 {id:'mm',d:2,t:'М\'янма',k:'est',s:'acled',st:['Переговори, перемир\'я','Громадянська війна','Розпад держави'],r:[2],s0:1,T:{'1>0':.03,'1>2':.02,'0>1':.3}},
 {id:'tc',d:2,t:'Таїланд–Камбоджа',k:'est',s:'acled',st:['Мир','Напруга','Прикордонні бої'],s0:1,T:{'1>0':.1,'1>2':.08,'2>1':.5,'0>1':.1}},
 {id:'ip',d:3,t:'Індія–Пакистан',k:'est',s:'cfr',st:['Діалог','Напруга','Обмежені удари','Війна'],r:[3],s0:1,T:{'1>0':.05,'0>1':.2,'1>2':.06,'2>1':.6,'2>3':.08}},
 {id:'pa',d:3,t:'Пакистан–Афганістан',k:'est',s:'cfr',st:['Переговори','Транскордонні бої','Повномасштабна війна'],s0:1,T:{'1>0':.12,'1>2':.06,'2>1':.3,'0>1':.25},n:'CFR: Пакистан оголосив війну Афганістану під владою талібів.'},
 {id:'ic',d:3,t:'Індія–Китай',k:'est',s:'cfr',st:['Деескалація','Напруга на кордоні','Збройне зіткнення'],r:[2],s0:0,T:{'0>1':.1,'1>0':.3,'1>2':.04,'2>1':.6}},
 {id:'sd',d:4,t:'Судан',k:'est',s:'cfr',st:['Мирна угода','Перемир\'я','Війна','Фактичний розкол країни'],s0:2,T:{'2>1':.08,'1>0':.15,'1>2':.3,'2>3':.05,'3>2':.05,'0>2':.05},n:'CFR: «погіршується».'},
 {id:'ss',d:4,t:'Південний Судан',k:'est',s:'cfr',st:['Крихкий мир','Локальні бої','Громадянська війна'],s0:1,T:{'1>0':.05,'1>2':.1,'2>1':.15,'0>1':.2},n:'CFR: «погіршується».'},
 {id:'ee',d:4,t:'Ефіопія–Еритрея',k:'est',s:'cfr',st:['Напруга','Прикордонні бої','Міждержавна війна'],r:[2],s0:0,T:{'0>1':.06,'1>0':.4,'1>2':.15,'2>1':.2}},
 {id:'cd',d:4,t:'ДРК–M23',k:'est',s:'cfr',st:['Угода виконується','Заморожений фронт','Наступ M23'],s0:1,T:{'1>0':.06,'1>2':.12,'2>1':.35,'0>1':.15}},
 {id:'sh',d:4,t:'Сахель',k:'est',s:'cfr',st:['Стабілізація','Джихадистське повстання','Падіння уряду Малі'],r:[2],s0:1,T:{'1>0':.02,'1>2':.04}},
 {id:'so',d:4,t:'Сомалі',k:'est',s:'acled',st:['Тиск на аш-Шабааб','Патова ситуація','Наступ аш-Шабааб'],r:[2],s0:0,T:{'0>1':.15,'1>0':.2,'1>2':.05,'2>1':.3},n:'ACLED: загибель у Могадішо від аш-Шабааб у 2026 — найнижча з середини 2000-х.'},
 {id:'cf',d:4,t:'ЦАР',k:'est',s:'cfr',st:['Мирна угода тримається','Насильство угруповань'],s0:1,T:{'1>0':.08,'0>1':.2}},
 {id:'ve',d:5,t:'Венесуела',k:'est',s:'cfr',st:['Стабілізація','Нестабільність','Військова операція США'],s0:1,T:{'1>0':.08,'1>2':.06,'2>1':.4,'0>1':.1}},
 {id:'mx',d:5,t:'Мексика',k:'est',s:'cfr',st:['Співпраця з США','Тиск США','Удари США по картелях'],r:[2],s0:1,T:{'1>0':.1,'0>1':.15,'1>2':.05,'2>1':.4}},
 {id:'ht',d:5,t:'Гаїті',k:'est',s:'cfr',st:['Стабілізація','Насильство банд','Колапс держави'],s0:1,T:{'1>0':.1,'1>2':.04,'2>1':.15},n:'CFR: «погіршується».'},
 {id:'oil',d:6,t:'Нафта Brent',k:'est',s:'eia',st:['Нижче $80','$80–100','Вище $100'],s0:{1:.5,2:.5},T:{'2>1':.35,'1>0':.22,'1>2':.1,'0>1':.15},n:'EIA: ≈$100 наприкінці 2026, у середньому $86 у 2027, $77 у IV кв.'},
 {id:'use',d:6,t:'Економіка США',k:'data',s:'kRec',st:['Зростання','Сповільнення','Рецесія'],s0:1,T:{'1>0':.12,'0>1':.15,'1>2':.08,'2>1':.25},n:'Ринок дає 24% на рецесію впродовж 2027.'},
 {id:'fed',d:6,t:'ФРС',k:'data',s:'kFed',st:['Зниження ставки','Пауза','Підвищення ставки'],s0:1,T:{'1>2':[.97,.04,.04,.04,.04],'2>1':.8,'1>0':.05,'0>1':.6}},
 {id:'btc',d:6,t:'Біткоїн',k:'data',s:'rx',st:['Нижче $40 тис.','$40–60 тис.','Вище $60 тис.'],s0:1,T:{'1>2':[.10,.2,.2,.2,.2],'1>0':[.12,.15,.15,.15,.15],'2>1':.25,'0>1':.3},n:'Зараз ≈$47,5 тис.'},
 {id:'nk',d:7,t:'Ядерна зброя',k:'data',s:'metN',st:['Не застосовано','Застосовано'],r:[1],s0:0,T:{'0>1':[.02,.004,.004,.004,.004]}}];
const LK=[['ir',3,'oil',2,2.5],['ir',3,'use',2,1],['ir',3,'btc',0,.8],['ir',3,'ye',2,1.5],['ir',3,'iq',2,1.5],['ir',3,'hz',2,.8],['ir',3,'nk',1,.8],
 ['ir',0,'oil',0,1.2],['ir',0,'ye',0,1.5],['ir',0,'iq',0,1.5],['ir',0,'hz',0,.8],['ir',1,'ye',1,.6],
 ['ua',0,'nr',0,1],['ua',1,'nr',1,-.6],['ua',0,'eu',2,1],['ua',1,'eu',2,.5],['ua',3,'nr',1,1.2],['ua',3,'nr',2,.8],['ua',0,'oil',0,.3],
 ['nr',2,'nk',1,2.5],['nr',2,'use',2,1.5],['nr',2,'btc',0,1],['nr',2,'ua',3,1.5],['nr',1,'ua',3,.5],['nr',1,'oil',2,.4],
 ['tw',2,'us',2,1.5],['tw',2,'us',3,1.2],['tw',2,'cj',2,1],['tw',2,'sc',2,1.2],['tw',2,'use',2,1.8],['tw',2,'btc',0,.6],['tw',2,'kr',2,.5],
 ['tw',3,'us',3,2.5],['tw',3,'cj',2,1.5],['tw',3,'use',2,2.5],['tw',3,'nk',1,1.2],['sc',2,'us',2,1],['us',3,'use',2,2],['us',3,'nk',1,1.5],
 ['kr',3,'nk',1,2],['kr',3,'use',2,.8],['kr',2,'cj',1,.3],['ip',3,'nk',1,2.5],['ip',3,'pa',2,.5],['pa',2,'ip',1,.6],['ic',2,'ip',1,.4],
 ['sd',2,'ss',2,.5],['sd',3,'ss',2,.6],['sd',0,'ss',0,.5],['ee',2,'ye',2,.4],['ee',2,'sd',2,.3],
 ['sy',2,'it',1,1],['tk',2,'sy',2,.6],['tk',0,'sy',0,.4],['hz',2,'sy',1,.5],['gz',2,'hz',2,.6],['gz',0,'hz',0,.4],
 ['ve',2,'mx',2,.6],['ve',2,'oil',2,.3],['use',2,'btc',0,1],['use',2,'fed',0,2],['use',2,'oil',0,1],
 ['oil',2,'use',2,.6],['oil',2,'fed',2,.5],['oil',0,'use',0,.3],['fed',2,'btc',0,.5],['fed',0,'btc',2,.5],['eu',1,'ua',1,.1]];
const CI={};C.forEach((c,i)=>CI[c.id]=i);
const TIME=[['15 хв',1],['1 година',2],['4 години',4],['1 день',5],['3 дні',7],['1 тиждень',8],['2 тижні',10],['1 місяць',11],['3 місяці',13]];
const DET=[['від 25%',.25],['від 10%',.10],['від 5%',.05],['від 1%',.01],['усе',0]];
const NODES=[{now:1}],NI={};
C.forEach((c,ci)=>{for(let k=0;k<5;k++)c.st.forEach((t,s)=>{NI[ci+':'+k+':'+s]=NODES.length;NODES.push({ci,k,s,m:STEPS[k].m,r:(c.r||[]).includes(s)})})});
const nid=(ci,k,s)=>NI[ci+':'+k+':'+s];
let A=[];
const init=c=>{const v=c.st.map(()=>0);if(typeof c.s0==='number')v[c.s0]=1;else for(const j in c.s0)v[+j]=c.s0[j];return v};
function matrix(ci,k){const c=C[ci],n=c.st.length,M=[...Array(n)].map((_,i)=>c.st.map((_,j)=>0));
 for(const key in c.T){const [i,j]=key.split('>').map(Number),v=c.T[key];M[i][j]=Array.isArray(v)?v[k]:(k===0?v*DECS:v)}
 const lm=c.st.map(()=>0);for(const a of A){if(a.g!=null||a.k>k)continue;for(const [f,fs,t,ts,w] of LK)if(f===C[a.c].id&&fs===a.s&&t===c.id)lm[ts]+=w}
 for(let i=0;i<n;i++){let off=0;for(let j=0;j<n;j++)if(j!==i)off+=M[i][j];M[i][i]=Math.max(0,1-off);let sum=0;for(let j=0;j<n;j++){M[i][j]*=Math.exp(lm[j]);sum+=M[i][j]}for(let j=0;j<n;j++)M[i][j]/=sum}
 return M}
function compute(){const Ms=C.map((c,ci)=>STEPS.map((_,k)=>matrix(ci,k)));const D=C.map((c,ci)=>{let d=init(c);const out=[];for(let k=0;k<5;k++){const M=Ms[ci][k];d=c.st.map((_,j)=>d.reduce((a,p,i)=>a+p*M[i][j],0));const a=A.find(a=>a.c===ci&&a.k===k);if(a)d=c.st.map((_,j)=>j===a.s?1:0);out.push(d)}return out});return {Ms,D}}
const BASE=compute();let CUR=BASE;

// ---- похідні сценарії (відкриваються при переході) ----
const CONS={
 refugees:['Хвиля біженців із зони «{X}»',.55,['border_tension','aid_fatigue','labor_host']],
 labor_host:['Біженці змінюють ринок праці країн прийому',.4,['border_tension']],
 border_tension:['Посилення прикордонного контролю в ЄС',.5,['unrest']],
 sanctions:['Нові санкції проти сторони конфлікту «{X}»',.45,['evasion','secondary','currency_fall']],
 evasion:['Обхід санкцій через треті країни',.7,['secondary']],
 secondary:['Вторинні санкції проти посередників',.3,['trade_war']],
 trade_war:['Торговельна ескалація між великими економіками',.25,['inflation','equities_down']],
 currency_fall:['Обвал національної валюти',.35,['inflation','unrest']],
 unrest:['Масові протести всередині країни',.3,['crackdown','government_change']],
 crackdown:['Силовий розгін протестів',.4,['sanctions','unrest']],
 government_change:['Зміна уряду',.15,['policy_shift']],
 policy_shift:['Різка зміна зовнішньої політики',.4,['mediation','tension_new']],
 tension_new:['Нова лінія напруги в регіоні «{R}»',.3,['incident','defbudget']],
 defbudget:['Сусіди збільшують оборонні бюджети',.6,['arms','regional_arms']],
 arms:['Нові постачання зброї сторонам',.5,['escal_risk','retaliation']],
 humanit:['Гуманітарна криза: голод, епідемії',.45,['aid','refugees']],
 aid:['Міжнародна гуманітарна операція',.5,['aid_fatigue','corruption']],
 aid_fatigue:['Скорочення донорської допомоги',.35,['humanit']],
 infra:['Удари по енергетиці й інфраструктурі',.5,['blackouts','retaliation']],
 blackouts:['Масові відключення електрики',.45,['refugees','unrest']],
 mediation:['Посередницькі переговори третіх країн',.4,['ceasefire_c','talks_fail']],
 talks_fail:['Переговори зриваються',.5,['escal_risk','retaliation']],
 ceasefire_c:['Тимчасове перемир\'я за посередництва',.3,['violations','monitors']],
 violations:['Порушення режиму тиші',.6,['retaliation','talks_fail']],
 monitors:['Місія спостерігачів',.3,['reconstruction_talks','violations']],
 reconstruction_talks:['Переговори про відбудову',.4,['reconstruction','corruption']],
 reconstruction:['Старт відбудови з міжнародним фінансуванням',.45,['investment','corruption']],
 corruption:['Корупційні скандали навколо коштів',.35,['aid_fatigue','government_change']],
 investment:['Повернення іноземних інвестицій',.35,['currency_up','labor']],
 currency_up:['Зміцнення валюти, падіння ризик-премії',.4,['inflation_down']],
 returns:['Повернення біженців',.35,['labor','elections']],
 labor:['Відновлення економіки й робочої сили',.4,['investment']],
 elections:['Повоєнні вибори',.5,['government_change','unrest']],
 sanctions_relief:['Часткове зняття санкцій',.3,['investment','evasion','oildown_c']],
 sanctions_relief_talks:['Торг навколо зняття санкцій',.45,['sanctions_relief','talks_fail']],
 prisoner:['Обмін полоненими',.55,['mediation']],
 retaliation:['Удар у відповідь',.5,['escal_risk','infra']],
 escal_risk:['Розширення війни на сусідні країни',.2,['foreignint','refugees','oil_spike']],
 foreignint:['Пряме втручання зовнішньої держави',.2,['retaliation','sanctions','escal_risk']],
 armedgroups:['Розпад на збройні угруповання',.5,['terror','humanit','foreignint']],
 terror:['Сплеск терактів',.35,['foreignint','unrest']],
 incident:['Небезпечний військовий інцидент',.4,['mediation','retaliation']],
 exercises:['Масштабні військові навчання',.6,['incident']],
 shipping_reroute:['Судна йдуть в обхід, фрахт дорожчає',.8,['inflation']],
 oil_spike:['Стрибок цін на нафту',.6,['inflation','em_crisis','opec_output']],
 insurance:['Страхові премії за ризик війни ростуть',.7,['shipping_reroute']],
 navalcoalition:['Морська коаліція для супроводу суден',.4,['incident','escal_risk']],
 foodprice:['Ціни на продовольство ростуть',.45,['unrest','humanit']],
 inflation:['Прискорення інфляції',.5,['rateup_c','unrest']],
 rateup_c:['Центробанки підвищують ставки',.35,['equities_down','em_crisis','dollar_up']],
 equities_down:['Падіння фондових ринків',.4,['btcdown_c','risk_off']],
 risk_off:['Втеча в долар і золото',.5,['em_crisis']],
 em_crisis:['Боргова криза на ринках, що розвиваються',.2,['currency_fall','unrest']],
 btcdown_c:['Біткоїн падає разом з ризиковими активами',.5,['etf_outflows']],
 etf_outflows:['Відтік з біткоїн-ETF',.5,['miner_capitulation']],
 miner_capitulation:['Капітуляція майнерів',.3,['btcbottom']],
 btcbottom:['Формування дна біткоїна',.35,['etf_inflows']],
 etf_inflows:['Приплив у біткоїн-ETF',.5,['altseason']],
 altseason:['Зростання альткоїнів',.35,['btcdown_c']],
 unemployment:['Зростання безробіття в США',.7,['fedcut','unrest']],
 fedcut:['ФРС знижує ставку',.6,['risk_on','dollar_down']],
 risk_on:['Попит на ризикові активи повертається',.5,['etf_inflows','investment']],
 dollar_down:['Долар слабшає',.5,['oilup_c']],
 dollar_up:['Долар зміцнюється',.55,['em_crisis']],
 oilup_c:['Нафта дорожчає',.4,['inflation']],
 opec_output:['ОПЕК+ збільшує видобуток',.4,['oildown_c']],
 oildown_c:['Нафта дешевшає',.45,['petrostate_budget','inflation_down']],
 petrostate_budget:['Дефіцит бюджетів нафтових держав, зокрема Росії',.55,['currency_fall','defbudget_cut']],
 defbudget_cut:['Скорочення військових витрат',.3,['mediation']],
 inflation_down:['Інфляція сповільнюється',.55,['fedcut']],
 un_sanctions:['Нові санкції Радбезу ООН',.3,['evasion']],
 regional_arms:['Регіональна гонка озброєнь',.45,['defbudget','exercises']],
 alliance_drills:['Спільні навчання союзників',.7,['incident']],
 global_panic:['Глобальна паніка на ринках',.8,['equities_down','risk_off']],
 emergency_un:['Екстрене засідання Радбезу ООН',.9,['mediation','sanctions']]};
const ROOT={war:['refugees','sanctions','defbudget','humanit','infra','mediation','foodprice','arms'],strike:['retaliation','mediation','escal_risk','insurance','defbudget','incident'],
 blockade:['shipping_reroute','oil_spike','insurance','navalcoalition','foodprice','sanctions'],collapse:['refugees','armedgroups','humanit','foreignint','terror'],
 ceasefire:['violations','monitors','reconstruction_talks','prisoner','sanctions_relief_talks'],peace:['reconstruction','sanctions_relief','returns','elections','investment'],
 tension:['incident','mediation','defbudget','exercises'],nuketest:['un_sanctions','regional_arms','alliance_drills'],nuclear:['global_panic','emergency_un','escal_risk','equities_down'],
 recession:['unemployment','fedcut','equities_down','em_crisis','btcdown_c'],oilup:['inflation','rateup_c','em_crisis','opec_output'],oildown:['petrostate_budget','inflation_down'],
 rateup:['dollar_up','em_crisis','equities_down'],ratedown:['risk_on','dollar_down'],btcdown:['miner_capitulation','etf_outflows'],btcup:['etf_inflows','altseason'],calm:['investment','inflation_down']};
function tagOf(ci,s){const c=C[ci],t=c.st[s];
 if(c.id==='use')return ['calm','calm','recession'][s];if(c.id==='oil')return ['oildown','calm','oilup'][s];if(c.id==='fed')return ['ratedown','calm','rateup'][s];if(c.id==='btc')return ['btcdown','calm','btcup'][s];if(c.id==='nk')return s?'nuclear':'calm';
 if(/Блокада|Ормуз/.test(t))return 'blockade';if(/Ядерне випробування/.test(t))return 'nuketest';if(/Розпад|Колапс|Падіння|розкол|Розкол/.test(t))return 'collapse';
 if(/війна|Війна|Вторгнення|Втягнутий|Повномасштаб/.test(t))return 'war';if(/Ескалація|Наступ|Наземна|Кампанія|зіткнення|Зіткнення|бої|Бої|удари|Удари|Інцидент|операція|Насильство/.test(t))return 'strike';
 if(/Перемир|Переговори|Крихк|процес|Патова|Заморожен/.test(t))return 'ceasefire';if(/Мирн|договір|Угода|Нормаліз|Стабіліз|Роззброєння|Єдиний|Діалог|Деескал|Розрядка|Співпраця|^Мир|Тиск на|просуваються|Кластери|виконується|тримається/.test(t))return 'peace';return 'tension'}
let gseed=7;const grnd=()=>{gseed=(gseed*16807)%2147483647;return gseed/2147483647};
const mOf=i=>NODES[i].m;
const rootCI=i=>{let n=NODES[i];while(n.gen)n=NODES[n.par];return n.ci};
function expand(idx,depth){const n=NODES[idx];if(n.done){if(depth>1)n.kids.forEach(c=>expand(c,depth-1));return}n.done=1;n.kids=[];
 let keys=n.gen?[...CONS[n.key][2]]:[...(ROOT[tagOf(n.ci,n.s)]||ROOT.tension)];const ALL=Object.keys(CONS),extra=[];while(extra.length<(n.gen?2:1)){const k=ALL[Math.floor(grnd()*ALL.length)];if(!keys.includes(k)&&!extra.includes(k)&&k!==n.key)extra.push(k)}keys=keys.concat(extra);const rc=n.gen?n.rc:n.ci;const pd=n.gen?n.dir:SD[idx];
 keys.forEach(key=>{const u=new THREE.Vector3(grnd()-.5,grnd()-.5,grnd()-.5).multiplyScalar(n.gen?.38:.5);const dir=pd.clone().add(u).normalize();
  const t=CONS[key][0].replace('{X}',C[rc].t).replace('{R}',DOM[C[rc].d]);const ci=NODES.length;
  NODES.push({gen:1,par:idx,key,t,p:CONS[key][1]*(extra.includes(key)?.35:1),side:extra.includes(key),m:n.m+2.5,dir,rc,depth:(n.depth||0)+1,done:0,kids:[]});n.kids.push(ci);
  const me=new THREE.Mesh(sph,new THREE.MeshBasicMaterial({color:0xd8d8d8}));me.userData.i=ci;scene.add(me);meshes.push(me);pos.push(new THREE.Vector3());dpos.push(new THREE.Vector3(NaN,0,0))});
 if(depth>1)n.kids.forEach(c=>expand(c,depth-1))}
const isAi=i=>{const n=NODES[i];if(n.now)return false;return n.gen?A.some(a=>a.g===i):A.some(a=>a.g==null&&a.c===n.ci&&a.k===n.k&&a.s===n.s)};
const aIdx=a=>a.g!=null?a.g:nid(a.c,a.k,a.s);
const posM=()=>A.length?Math.max(...A.map(a=>mOf(aIdx(a)))):0;
const curNode=()=>A.length?aIdx(A[A.length-1]):0;
// chain probability from nearest assumed ancestor (or base parent probability)
function chainP(i){let p=1,j=i;while(NODES[j].gen){if(isAi(j))return p;p*=NODES[j].p;j=NODES[j].par}return p*(isAi(j)?1:CUR.D[NODES[j].ci][NODES[j].k][NODES[j].s])}
function genAnc(i){const out=[];let j=i;while(NODES[j].gen){j=NODES[j].par;out.push(j)}return out}
const Pn=i=>{const n=NODES[i];if(n.now)return 1;if(n.gen)return chainP(i);return CUR.D[n.ci][n.k][n.s]},Bn=i=>{const n=NODES[i];if(n.now)return 1;if(n.gen)return Pn(i);return BASE.D[n.ci][n.k][n.s]};
const cv=document.getElementById('c'),side=document.getElementById('side'),lbl=document.getElementById('labels');
const dIn=document.getElementById('d'),qIn=document.getElementById('q'),stIn=document.getElementById('st');
dIn.value=8;
// on a phone the model is heavy (600+ points, more after clicks): start at «від 10%» detail
if(matchMedia('(max-width: 800px)').matches)qIn.value=1;
function past(i){const n=NODES[i];if(n.now||isAi(i))return false;if(n.m<posM()-0.01)return true;if(n.gen)return false;const ac=A.filter(a=>a.g==null&&a.c===n.ci);if(ac.some(a=>a.k>n.k))return true;if(ac.some(a=>a.k===n.k&&a.s!==n.s))return true;return false}
function vis(i){const n=NODES[i];if(n.now)return !A.length;if(isAi(i))return true;if(past(i))return false;if(n.m>posM()+TIME[+dIn.value][1])return false;
 if(n.gen&&!genAnc(i).some(j=>isAi(j)))return false;const p=Pn(i);if(p<1e-4)return false;if(n.r&&stIn.checked)return true;return p>=DET[+qIn.value][1]}
// geometry
const reg={};C.forEach((c,ci)=>(reg[c.d]=reg[c.d]||[]).push(ci));
const cAng=ci=>{const c=C[ci],arr=reg[c.d],i=arr.indexOf(ci),nc=arr.length;return c.d/DOM.length*Math.PI*2+(i-(nc-1)/2)*Math.min(.12,.74/nc)};
const ORD=[...C.keys()].sort((a,b)=>C[a].d-C[b].d||a-b);const DIR=[];ORD.forEach((ci,j)=>{const n=ORD.length,y=1-(j+.5)/n*2,rr=Math.sqrt(1-y*y),th=j*2.399963;DIR[ci]=new THREE.Vector3(Math.cos(th)*rr,y*.75,Math.sin(th)*rr).normalize()});
const SD=NODES.map(n=>{if(n.now)return null;const d=DIR[n.ci],u=new THREE.Vector3(0,1,0).cross(d).normalize(),v=d.clone().cross(u).normalize(),ns=C[n.ci].st.length,t=n.s/ns*Math.PI*2+n.ci;return d.clone().add(u.multiplyScalar(Math.cos(t)*.13)).add(v.multiplyScalar(Math.sin(t)*.13)).normalize()});
const pos=NODES.map(()=>new THREE.Vector3()),dpos=NODES.map(()=>new THREE.Vector3());let SEG=[],SCOL=[],LPP=[],LPN=[],anim=null,first=true;
const rOf=m=>9+m*3.2;
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x070707,.006);
const cam=new THREE.PerspectiveCamera(55,1,.1,1200);cam.position.set(68,56,84);
const ren=new THREE.WebGLRenderer({canvas:cv,antialias:true});ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.setClearColor(0x070707);
const ctl=new OrbitControls(cam,cv);ctl.enableDamping=true;ctl.dampingFactor=.08;ctl.minDistance=4;ctl.maxDistance=260;
const sph=new THREE.SphereGeometry(.22,14,10);
const meshes=NODES.map((n,i)=>{const me=n.now?new THREE.Mesh(new THREE.SphereGeometry(.6,20,14),new THREE.MeshBasicMaterial({color:0xffffff})):new THREE.Mesh(sph,new THREE.MeshBasicMaterial({color:0xffffff}));me.userData.i=i;scene.add(me);return me});
const ring=new THREE.Mesh(new THREE.RingGeometry(2.1,2.35,64),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));scene.add(ring);const halo=new THREE.Mesh(new THREE.SphereGeometry(1.7,24,18),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.1,depthWrite:false}));scene.add(halo);
const edgeGeo=new THREE.BufferGeometry(),edges=new THREE.LineSegments(edgeGeo,new THREE.LineBasicMaterial({vertexColors:true}));scene.add(edges);
const lpGeo=new THREE.BufferGeometry(),lp=new THREE.LineSegments(lpGeo,new THREE.LineDashedMaterial({color:0xdddddd,dashSize:.5,gapSize:.35}));scene.add(lp);
const lnGeo=new THREE.BufferGeometry(),ln=new THREE.LineSegments(lnGeo,new THREE.LineDashedMaterial({color:0x808080,dashSize:.12,gapSize:.3}));scene.add(ln);
const hoverLine=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineDashedMaterial({color:0xffffff,dashSize:.6,gapSize:.35}));scene.add(hoverLine);
const domLabels=DOM.map((t,d)=>{const e=document.createElement('div');e.className='lb dom';e.textContent=t;lbl.appendChild(e);return {e,v:new THREE.Vector3()}});
function layout(){const pm=posM(),c0=curNode();NODES.forEach((n,i)=>{if(n.now||(i===c0&&A.length)){pos[i].set(0,0,0);return}pos[i].copy(n.gen?n.dir:SD[i]).multiplyScalar(rOf(Math.max(0,n.m-pm)))});
 const R=rOf(Math.max(1,12.8-pm));domLabels.forEach((o,d)=>{const v=new THREE.Vector3();C.forEach((c,ci)=>{if(c.d===d)v.add(DIR[ci])});o.v.copy(v.normalize().multiplyScalar(R+7))})}
const pct=p=>p>=.995?'≈100%':(p<.005?'<1%':(p*100).toFixed(p<.1?1:0).replace('.',',')+'%');
const when=m=>{if(m<=STEPS[4].m+.01){const s=STEPS.find(s=>Math.abs(s.m-m)<.01);if(s)return s.l}const q=Math.floor((m+0.2)/3);const y=2027+Math.floor((q-1)/4);return ['I','II','III','IV'][((q-1)%4+4)%4]+' кв. '+y};
const name=i=>{const n=NODES[i];if(n.now)return 'Сьогодні';if(n.gen)return when(n.m)+' · '+n.t;return C[n.ci].t+' · '+STEPS[n.k].l+': '+C[n.ci].st[n.s]};
const combos=Math.round(C.reduce((a,c)=>a+5*Math.log10(c.st.length),0));
let hov=null;
function paths(ci,k,s){const c=C[ci],n=c.st.length;let k0=-1,start=init(c);const as=A.filter(a=>a.g==null&&a.c===ci&&a.k<=k).sort((x,y)=>x.k-y.k);if(as.length){const a=as[as.length-1];k0=a.k;start=c.st.map((_,j)=>j===a.s?1:0)}
 let list=[];start.forEach((p,i)=>{if(p>0)list.push({seq:[i],p})});
 for(let kk=k0+1;kk<=k;kk++){const M=CUR.Ms[ci][kk];const nl=[];for(const x of list){const i=x.seq[x.seq.length-1];for(let j=0;j<n;j++){const q=M[i][j];if(q>1e-7)nl.push({seq:[...x.seq,j],p:x.p*q})}}list=nl}
 list=list.filter(x=>x.seq[x.seq.length-1]===s).sort((a,b)=>b.p-a.p);const tot=list.reduce((a,b)=>a+b.p,0)||1;return {k0,top:list.slice(0,3).map(x=>({seq:x.seq,share:x.p/tot})),count:list.length}}
function hoverPts(i){const n=NODES[i],pm=posM();const pts=[pos[curNode()]];
 if(n.gen){const ch=[i];let j=i;while(NODES[j].gen&&!isAi(NODES[j].par)){j=NODES[j].par;ch.unshift(j)}ch.forEach(x=>pts.push(pos[x]));return pts}
 const {k0,top}=paths(n.ci,n.k,n.s);if(!top.length)return null;top[0].seq.forEach((s,j)=>{const k=k0+j;if(k<0||STEPS[k].m<pm-.01)return;const id=nid(n.ci,k,s);if(id!==curNode())pts.push(pos[id])});return pts}
function applyPos(){meshes.forEach((m,i)=>m.position.copy(dpos[i]));const fill=(arr,geo)=>{const f=new Float32Array(arr.length*3);arr.forEach((i,j)=>{f[j*3]=dpos[i].x;f[j*3+1]=dpos[i].y;f[j*3+2]=dpos[i].z});geo.setAttribute('position',new THREE.BufferAttribute(f,3));geo.computeBoundingSphere()};fill(SEG,edgeGeo);fill(LPP,lpGeo);lp.computeLineDistances();fill(LPN,lnGeo);ln.computeLineDistances();ring.position.copy(dpos[curNode()]);halo.position.copy(dpos[curNode()])}
function draw(){CUR=compute();layout();NODES.forEach((n,i)=>{if(isNaN(dpos[i].x)){let j=n.par;while(isNaN(dpos[j].x))j=NODES[j].par;dpos[i].copy(dpos[j])}});if(first){NODES.forEach((_,i)=>dpos[i].copy(pos[i]));first=false}if(NODES.some((_,i)=>dpos[i].distanceToSquared(pos[i])>1e-4))anim={from:dpos.map(v=>v.clone()),t:0};
 document.getElementById('dv').textContent=TIME[+dIn.value][0];const h=TIME[+dIn.value][1];document.getElementById('hz').textContent='горизонт: до '+when(Math.min(posM()+h,99)>12.8?Math.floor((posM()+h+.2)/3)*3+.8:(STEPS.filter(s=>s.m<=posM()+h).pop()||STEPS[0]).m);document.getElementById('qv').textContent=DET[+qIn.value][0];
 const V=NODES.map((_,i)=>vis(i));
 const c0=curNode();NODES.forEach((n,i)=>{const m=meshes[i];m.visible=V[i];if(!V[i])return;if(n.now){m.scale.setScalar(1.1);return}const as=isAi(i),p=Pn(i),b=Bn(i);
  m.scale.setScalar(i===c0&&A.length?3.2:as?2.2:.7+Math.sqrt(p)*1.3);const sup=!n.gen&&b>.01&&p<b*.8,up=!n.gen&&p>b*1.25&&p-b>.02;m.material.color.setHex(as||up?0xffffff:(sup?0x5e5e5e:0xd8d8d8))});
 const pm=posM();SEG=[];SCOL=[];const focusN=[...(A.length?[c0]:[]),...(hov!=null&&!NODES[hov].now?[hov]:[])];const seg=(a,b,g)=>{if(!focusN.includes(a)&&!focusN.includes(b))return;const v=Math.max(.55,g);SEG.push(a,b);SCOL.push(v,v,v,v,v,v)};
 const firstK=STEPS.findIndex(s=>s.m>=pm-.01);
 C.forEach((c,ci)=>{const n=c.st.length;for(let k=0;k<5;k++)for(let s=0;s<n;s++){const b=nid(ci,k,s);if(!V[b])continue;
  if(A.length&&k===firstK&&!isAi(b)&&!A.some(a=>a.g==null&&a.c===ci&&a.k===k)){const f=CUR.D[ci][k][s];if(f>=.03)seg(c0,b,.1+.45*Math.sqrt(f));continue}
  if(k===0){if(A.length)continue;const d0=init(c);for(let i=0;i<n;i++){const f=d0[i]*CUR.Ms[ci][0][i][s];if(f>=.03)seg(0,b,.14+.5*Math.sqrt(f))}}
  else for(let i=0;i<n;i++){const a=nid(ci,k-1,i);if(!V[a])continue;const q=CUR.Ms[ci][k][i][s];if(q<.03)continue;seg(a,b,.12+.62*Math.sqrt(CUR.D[ci][k-1][i]*q))}}});
 for(let k=0;k<4;k++)for(const [f,fs,t,ts,w] of LK){const a=nid(CI[f],k,fs),b=nid(CI[t],k+1,ts);if(V[a]&&V[b])seg(a,b,w>0?.26:.17)}
 NODES.forEach((n,i)=>{if(n.gen&&V[i]&&V[n.par])seg(n.par,i,n.par===c0?.95:.2+.6*Math.sqrt(n.p))});
 edgeGeo.setAttribute('color',new THREE.Float32BufferAttribute(SCOL,3));edgeGeo.computeBoundingSphere();
 const PP=[],PN=[];for(const a of A){if(a.g!=null||aIdx(a)!==c0)continue;for(const [f,fs,t,ts,w] of LK){if(f!==C[a.c].id||fs!==a.s)continue;const b=nid(CI[t],Math.min(a.k+1,4),ts);if(!V[b])continue;(w>0?PP:PN).push(aIdx(a),b)}}
 LPP=PP;LPN=PN;applyPos();

 hoverLine.visible=false;if(hov!=null&&!NODES[hov].now&&V[hov]&&!isAi(hov)){const pts=hoverPts(hov);if(pts&&pts.length>1){hoverLine.geometry.dispose();hoverLine.geometry=new THREE.BufferGeometry().setFromPoints(pts);hoverLine.computeLineDistances();hoverLine.visible=true}}
 sideInfo(hov,V)}
const genCount=()=>NODES.filter(n=>n.gen).length;
function sideInfo(i,V){let h='';
 if(i!=null&&!NODES[i].now&&NODES[i].gen){const n=NODES[i],p=Pn(i),par=NODES[n.par];
  h+='<h2>'+n.t+'</h2><div class="mute">'+when(n.m)+'</div><div class="big" style="margin-top:6px">'+pct(p)+'</div><div class="mute">від вашої позиції; після «'+(par.gen?par.t:C[par.ci].st[par.s])+'» — '+pct(n.p)+'</div>';
  h+='<p><span class="tag">похідний сценарій</span>'+(n.side?'<span class="tag">побічний зв\'язок</span>':'')+'<span class="tag">'+DOM[C[n.rc].d]+'</span></p>';
  const ch=[i];let j=i;while(NODES[j].gen){j=NODES[j].par;ch.unshift(j)}h+='<p class="mute" style="margin-bottom:2px">Ланцюг:</p><p>'+ch.map(x=>NODES[x].gen?NODES[x].t:C[NODES[x].ci].t+': '+C[NODES[x].ci].st[NODES[x].s]).join(' → ')+'</p>';
  h+='<p class="mute">Похідні сценарії відкриваються, коли ви доходите до точки: кожен крок відкриває нові. Імовірності — шаблон наслідків Reaction, не дані.</p>';
  if(!isAi(i)&&V[i])h+='<p class="mute">Клік — перейти сюди і відкрити наслідки.</p>'}
 else if(i!=null&&!NODES[i].now){const n=NODES[i],c=C[n.ci],p=Pn(i),b=Bn(i);
  h+='<h2>'+c.t+'</h2><div class="mute">'+STEPS[n.k].l+'</div><p style="margin:6px 0 2px;font-size:14px">'+c.st[n.s]+'</p><div class="big">'+pct(p)+'</div><div class="mute">'+(Math.abs(p-b)>=.005?'базова '+pct(b)+' → '+(p>b?'зростає':'падає')+' через ваші кроки':'базова ймовірність')+'</div>';
  h+='<p><span class="tag">'+(c.k==='data'?'дані':'оцінка Reaction')+'</span>'+(n.r?'<span class="tag">рідкісний</span>':'')+'<span class="tag">'+DOM[c.d]+'</span></p>';
  if(!isAi(i)&&!past(i)){const {k0,top,count}=paths(n.ci,n.k,n.s);h+='<p class="mute" style="margin-bottom:2px">Найімовірніші шляхи ('+count+' можливих):</p>';
   h+=top.map(x=>'<div class="ch"><span>'+x.seq.map((s,j)=>(k0+j<0?'зараз: ':'')+c.st[s]).join(' → ')+'</span><span>'+pct(x.share)+'</span></div>').join('');
   if(top[0]&&top[0].seq.slice(1,-1).some(x=>x!==top[0].seq[0]&&x!==n.s))h+='<p class="mute">Найімовірніше — обхідним шляхом через інші стани.</p>'}
  h+='<p class="mute">Джерело: '+SRC[c.s]+'</p>'+(c.n?'<p>'+c.n+'</p>':'');
  const inc=[];for(const a of A){if(a.g!=null)continue;for(const [f,fs,t,ts,w] of LK)if(f===C[a.c].id&&fs===a.s&&t===c.id&&ts===n.s)inc.push(C[a.c].t+': '+C[a.c].st[a.s]+' ('+(w>0?'+':'−')+')')}if(inc.length)h+='<p class="mute">Впливає: '+inc.join('; ')+'</p>';
  if(past(i))h+='<p class="mute">Позаду в часі відносно позиції — недосяжно.</p>';else if(!V[i])h+='<p class="mute">Поза полем: '+(n.m>posM()+TIME[+dIn.value][1]?'збільште час розрахунку':'нижче порогу деталізації')+'.</p>';else if(!isAi(i))h+='<p class="mute">Клік — перейти в цей стан і відкрити його наслідки.</p>'}
 else{h+='<h2>'+(A.length?'Ваш шлях':'Позиція: сьогодні')+'</h2>';
  if(!A.length)h+='<p class="mute">'+C.length+' конфліктів і ринків, у кожного 2–4 стани на 5 кроків часу; траєкторій світу ≈ 10<sup>'+combos+'</sup>. Клік на точку відкриває її похідні наслідки, а клік на наслідок — наступні: простір росте без кінця.</p>';
  else{h+=A.map(a=>'<div class="ch"><span>'+name(aIdx(a))+'</span><span></span></div>').join('');
   const ch=[];NODES.forEach((n,j)=>{if(n.now||n.gen||isAi(j)||past(j))return;const d=Pn(j)-Bn(j);if(Math.abs(d)>=.02&&!A.some(a=>a.g==null&&a.c===n.ci))ch.push({j,d,key:n.ci+':'+n.s})});{const best={};ch.forEach(x=>{if(!best[x.key]||Math.abs(x.d)>Math.abs(best[x.key].d))best[x.key]=x});ch.length=0;ch.push(...Object.values(best))}ch.sort((a,b)=>Math.abs(b.d)-Math.abs(a.d));
   const kids=NODES[curNode()].kids||[];h+='<p class="mute" style="margin-top:10px">Відкрилося наслідків: '+kids.length+' прямих, '+kids.reduce((a,k)=>a+(NODES[k].kids||[]).length,0)+' наступних.</p>';
   if(ch.length)h+='<p class="mute" style="margin-top:6px">Що змінилося в інших конфліктах:</p>'+ch.slice(0,8).map(x=>'<div class="ch"><span>'+name(x.j)+'</span><span>'+pct(Bn(x.j))+' → '+pct(Pn(x.j))+'</span></div>').join('')}
  h+='<p class="mute" style="margin-top:10px">У полі видно: '+V.filter((v,j)=>v&&!NODES[j].now).length+' точок; відкрито похідних сценаріїв: '+genCount()+'</p>'}
 side.innerHTML=h}
let tween=null;const focus=(v,dist)=>{tween={from:ctl.target.clone(),to:v.clone(),t:0,d0:cam.position.distanceTo(ctl.target),d1:dist||null}};
const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();let down=null;
function pickAt(ev){const r=cv.getBoundingClientRect();mouse.set((ev.clientX-r.left)/r.width*2-1,-(ev.clientY-r.top)/r.height*2+1);ray.setFromCamera(mouse,cam);const h=ray.intersectObjects(meshes.filter(m=>m.visible));return h.length?h[0].object.userData.i:null}
cv.addEventListener('pointermove',ev=>{if(down)return;const i=pickAt(ev);if(i!==hov){hov=i;cv.style.cursor=i!=null?'pointer':'grab';draw()}});
cv.addEventListener('pointerdown',ev=>{down=[ev.clientX,ev.clientY]});
cv.addEventListener('pointerup',ev=>{if(!down)return;const mv=Math.hypot(ev.clientX-down[0],ev.clientY-down[1]);down=null;if(mv>5)return;const i=pickAt(ev);if(i==null)return;const n=NODES[i];if(n.now||isAi(i)||past(i))return;
 A.push(n.gen?{g:i}:{c:n.ci,k:n.k,s:n.s});expand(i,2);hov=null;draw();focus(new THREE.Vector3(),60)});
[dIn,qIn].forEach(x=>x.addEventListener('input',draw));stIn.addEventListener('change',draw);
document.getElementById('back').onclick=()=>{A.pop();draw();focus(new THREE.Vector3())};
document.getElementById('reset').onclick=()=>{A=[];draw();focus(new THREE.Vector3())};
document.getElementById('center').onclick=()=>focus(new THREE.Vector3());
function size(){const w=cv.clientWidth,h=cv.clientHeight;ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
new ResizeObserver(size).observe(cv);
const red=matchMedia('(prefers-reduced-motion: reduce)').matches;const tv=new THREE.Vector3();
function place(e,v){tv.copy(v).project(cam);if(tv.z>1||Math.abs(tv.x)>1.1||Math.abs(tv.y)>1.1){e.style.display='none';return}e.style.display='';e.style.left=((tv.x+1)/2*cv.clientWidth)+'px';e.style.top=((1-tv.y)/2*cv.clientHeight)+'px'}
const EIO=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function loop(){requestAnimationFrame(loop);if(anim){anim.t=Math.min(1,anim.t+(red?1:.0055));const e=EIO(anim.t);dpos.forEach((v,i)=>{if(anim.from[i])v.copy(anim.from[i]).lerp(pos[i],e);else v.copy(pos[i])});applyPos();if(anim.t>=1)anim=null}if(tween){tween.t=Math.min(1,tween.t+(red?1:(tween.d1?.0055:.02)));const e=tween.d1?EIO(tween.t):1-Math.pow(1-tween.t,3);const nt=tween.from.clone().lerp(tween.to,e);cam.position.add(nt.clone().sub(ctl.target));ctl.target.copy(nt);if(tween.d1){const dir=cam.position.clone().sub(ctl.target).normalize();cam.position.copy(ctl.target).add(dir.multiplyScalar(tween.d0+(tween.d1-tween.d0)*e));const da=(e-(tween.pe||0))*0.55;tween.pe=e;cam.position.sub(ctl.target).applyAxisAngle(new THREE.Vector3(0,1,0),da).add(ctl.target)}if(tween.t>=1)tween=null}
 ring.lookAt(cam.position);ctl.update();ren.render(scene,cam);domLabels.forEach(o=>place(o.e,o.v))}
draw();size();loop();

}
