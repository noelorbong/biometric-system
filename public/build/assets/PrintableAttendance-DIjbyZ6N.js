import{b as f,c as h,d as t,J as Y,f as N,t as u,y as B,e as x,F as T,r as $,G as S,v as rt,I as it,D as K,P as lt,W as st,B as at,k as dt,h as I,Y as mt}from"./app-CkBfZFty.js";import{_ as pt}from"./_plugin-vue_export-helper-DlAUqK2U.js";const ut=["src"],ct={class:"dtr-two-company"},gt={key:1,class:"dtr-two-office"},ft={key:2,class:"dtr-two-address"},ht={key:3,class:"dtr-two-department"},wt={class:"dtr-two-info"},bt={class:"dtr-two-name"},yt={class:"dtr-two-month"},xt={class:"dtr-two-grid"},vt={class:"dtr-two-total"},zt={class:"dtr-two-dated"},St={class:"dtr-two-employee"},kt={class:"dtr-two-footer"},Nt={class:"dtr-two-approved"},Tt={class:"dtr-two-signature"},$t=["src"],Mt={class:"dtr-two-keeper-signature"},Dt=["src"],_t={__name:"DtrTemplateTwo",props:{user:Object,layoutSettings:{type:Object,default:()=>({})},companyName:String,headerAddress:String,companyLogo:String,monthYear:String,days:Array,recordValue:Function,undertimeValue:Function,timekeeperName:String,timekeeperSignature:String,signatoryName:String,signatorySignature:String},setup(i){const v=i,p=S(()=>{const g=v.layoutSettings,o=(b,w)=>{const c=Number(g[`biometricDtrTemplate2${b}`]??w);return Number.isFinite(c)?Math.min(18,Math.max(1,c)):w};return{"--dtr-republic-size":`${o("RepublicFontSize",8)}pt`,"--dtr-department-size":`${o("DepartmentFontSize",8)}pt`,"--dtr-address-size":`${o("AddressFontSize",8)}pt`,"--dtr-title-size":`${o("TitleFontSize",13)}pt`,"--dtr-name-size":`${o("NameFontSize",10)}pt`,"--dtr-company-size":`${o("CompanyFontSize",8)}pt`,"--dtr-approved-size":`${o("ApprovedFontSize",10)}pt`,"--dtr-timekeeper-size":`${o("TimekeeperFontSize",10)}pt`,"--dtr-month-size":`${o("MonthFontSize",10)}pt`,"--dtr-table-content-size":`${o("TableContentFontSize",7)}pt`,"--dtr-table-header-size":`${o("TableHeaderFontSize",7)}pt`,"--dtr-employee-size":`${o("EmployeeFontSize",10)}pt`}}),P=S(()=>{const g=v.layoutSettings.biometricDtrTemplate2LogoPosition;return g==="center"?"top":["top","left","right","bottom"].includes(g)?g:"left"}),z=S(()=>{const g={Left:0,Right:4,Top:0,Bottom:3},o=w=>{const c=Number(v.layoutSettings[`biometricDtrTemplate2Logo${w}`]??g[w]);return Number.isFinite(c)?Math.max(0,Math.min(30,c)):g[w]},b=w=>{const c=Number(v.layoutSettings[`biometricDtrTemplate2Logo${w}`]??15);return`${Number.isFinite(c)?Math.max(1,Math.min(50,c)):15}mm`};return{translate:`${o("Right")-o("Left")}mm ${o("Bottom")-o("Top")}mm`,width:b("Width"),height:b("Height")}}),M=S(()=>{var g;return(g=v.layoutSettings.biometricDtrOfficeName)==null?void 0:g.trim()}),D=S(()=>{var g,o,b,w,c,y,O;return((o=(g=v.user)==null?void 0:g.department_ref)==null?void 0:o.department_name)||((w=(b=v.user)==null?void 0:b.departmentRef)==null?void 0:w.department_name)||(typeof((c=v.user)==null?void 0:c.department)=="string"?v.user.department:(O=(y=v.user)==null?void 0:y.department)==null?void 0:O.department_name)||""}),C=(g,o)=>{const b=o(g,"hrs"),w=o(g,"min");return b||w?`${b||"0"}:${String(w||"0").padStart(2,"0")}`:""};return(g,o)=>{var b,w;return f(),h("article",{class:B(["dtr-two",[`dtr-two-logo-${P.value}`,{"dtr-two-full":i.layoutSettings.biometricDtrTemplate2PerPage!==2}]]),style:Y(p.value)},[t("header",{class:B(["dtr-two-header",{"dtr-two-header-with-logo":i.companyLogo}])},[i.companyLogo?(f(),h("img",{key:0,src:i.companyLogo,style:Y(z.value),alt:"Company logo"},null,12,ut)):N("",!0),o[0]||(o[0]=t("div",{class:"dtr-two-republic"},"Republic of the Philippines",-1)),t("strong",ct,u(i.companyName),1),M.value?(f(),h("strong",gt,u(M.value),1)):N("",!0),i.headerAddress?(f(),h("div",ft,u(i.headerAddress),1)):N("",!0),i.layoutSettings.biometricDtrShowDepartment&&D.value?(f(),h("strong",ht,u(D.value),1)):N("",!0)],2),o[17]||(o[17]=t("h1",null,"DAILY TIME RECORD",-1)),t("div",wt,[t("span",bt,[o[1]||(o[1]=x("Name: ",-1)),t("strong",null,u((b=i.user)==null?void 0:b.name),1)]),t("span",yt,[o[2]||(o[2]=x("For the Month of: ",-1)),t("strong",null,u(i.monthYear),1)])]),t("div",xt,[t("table",null,[t("colgroup",null,[o[3]||(o[3]=t("col",null,null,-1)),(f(),h(T,null,$(6,c=>t("col",{key:c})),64)),o[4]||(o[4]=t("col",null,null,-1)),o[5]||(o[5]=t("col",null,null,-1)),o[6]||(o[6]=t("col",null,null,-1))]),t("thead",null,[o[7]||(o[7]=t("tr",null,[t("th",{rowspan:"2"},"DATE"),t("th",{colspan:"2"},"AM"),t("th",{colspan:"2"},"PM"),t("th",{colspan:"2"},[x("OVER"),t("wbr"),x("TIME")]),t("th",{rowspan:"2"},[x("UNDER"),t("br"),x("TIME")]),t("th",{rowspan:"2"},[x("OVER"),t("br"),x("TIME")]),t("th",{rowspan:"2"},"REMARKS")],-1)),t("tr",null,[(f(),h(T,null,$(["IN","OUT","IN","OUT","IN","OUT"],(c,y)=>t("th",{key:y},u(c),1)),64))])]),t("tbody",null,[(f(!0),h(T,null,$(i.days,c=>(f(),h("tr",{key:c},[t("td",null,u(c),1),(f(),h(T,null,$(["am_in","am_out","pm_in","pm_out"],y=>t("td",{key:y},u(i.recordValue(c,y)),1)),64)),o[8]||(o[8]=t("td",null,null,-1)),o[9]||(o[9]=t("td",null,null,-1)),t("td",null,u(C(c,i.undertimeValue)),1),o[10]||(o[10]=t("td",null,null,-1)),o[11]||(o[11]=t("td",null,null,-1))]))),128)),t("tr",vt,[o[12]||(o[12]=t("td",{colspan:"5"},"TOTAL",-1)),(f(),h(T,null,$(5,c=>t("td",{key:c})),64))])])])]),o[18]||(o[18]=t("p",{class:"dtr-two-certification"},"I CERTIFY on my honor that the above statement is correct and that the services were applied to the public service.",-1)),t("p",zt,"Dated at "+u([M.value||i.companyName,i.headerAddress].filter(Boolean).join(", "))+" on, __________________",1),t("div",St,[t("strong",null,u((w=i.user)==null?void 0:w.name),1),o[13]||(o[13]=t("div",null,"Signature",-1))]),t("div",kt,[t("div",Nt,[o[14]||(o[14]=t("p",null,[t("strong",null,"Approved:"),x(),t("em",null,"as certified and verified")],-1)),t("div",Tt,[i.signatorySignature?(f(),h("img",{key:0,src:i.signatorySignature,alt:"Signatory e-signature"},null,8,$t)):N("",!0),t("strong",null,u(i.signatoryName),1)])]),t("div",null,[o[15]||(o[15]=t("p",{class:"dtr-two-certification"},"I CERTIFY ON MY HONOR that the record of the hour of work was made daily at the time of arrival and departure from office and at beginning and ending of works.",-1)),t("div",Mt,[i.timekeeperSignature?(f(),h("img",{key:0,src:i.timekeeperSignature,alt:"Time keeper e-signature"},null,8,Dt)):N("",!0),t("strong",null,u(i.timekeeperName),1)]),o[16]||(o[16]=t("div",{class:"dtr-two-keeper"},"Time Keeper",-1))])])],6)}}},At=`.dtr-two { padding: 3mm; background: white; color: black; font-family: Arial, sans-serif; font-size: 8pt; }
.dtr-two-header { min-height: 12mm; position: relative; text-align: center; padding: 0 13mm; line-height: 1.3; }
.dtr-two-header img { position: absolute; left: 4mm; top: 0; width: 15mm; height: 15mm; object-fit: contain; }
.dtr-two-header strong { display: block; }
.dtr-two h1 { text-align: center; font-size: var(--dtr-title-size, 13pt); margin: 3mm 0; font-weight: bold; }
.dtr-two-info { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 3mm; margin: 4mm 0; font-size: 7pt; }
.dtr-two-info strong { border-bottom: 1px solid black; }
.dtr-two table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.dtr-two col:first-child { width: 6%; }
.dtr-two col:nth-child(n+2):nth-child(-n+7) { width: 9%; }
.dtr-two col:nth-child(8), .dtr-two col:nth-child(9) { width: 8%; }
.dtr-two th, .dtr-two td { border: 0.25mm solid black; text-align: center; padding: 0.35mm 0.1mm; font-size: 6pt; line-height: 1.15; overflow-wrap: anywhere; }
/* Keep all six time columns equal; rows expand with the chosen font size. */
.dtr-two th { font-weight: bold; overflow-wrap: normal; word-break: normal; vertical-align: middle; padding: 0.45em 0.2em; }
.dtr-two thead th[rowspan] { white-space: nowrap; }
.dtr-two td { padding: 0.2em 0.15em; }
.dtr-two tbody td:first-child { white-space: nowrap; }
.dtr-two tbody tr { height: 3.35mm; }
.dtr-two .dtr-two-total { height: auto; }
.dtr-two-total td { text-align: left; }
.dtr-two-certification, .dtr-two-dated { font-style: italic; font-size: 7pt; line-height: 1.2; margin: 1mm 0; }
.dtr-two-employee { width: 48%; margin: 3mm 0 1mm auto; text-align: center; font-size: 7pt; }
.dtr-two-employee strong { display: block; border-bottom: 1px solid black; }
.dtr-two-employee div { font-style: italic; }
.dtr-two-footer { display: grid; grid-template-columns: 42% 48%; justify-content: space-between; font-size: 7pt; }
.dtr-two-approved { display: flex; flex-direction: column; justify-content: flex-end; }
.dtr-two-signature { height: 10mm; border-bottom: 1px solid black; display: flex; align-items: center; justify-content: flex-end; flex-direction: column; position: relative; }
.dtr-two-signature img { position: absolute; bottom: 2mm; max-height: 9mm; max-width: 30mm; object-fit: contain; }
.dtr-two-signature strong { position: relative; }
.dtr-two-keeper-signature { height: 7mm; position: relative; display: flex; align-items: center; justify-content: flex-end; flex-direction: column; text-align: center; }
.dtr-two-keeper-signature img { position: absolute; bottom: 2mm; max-height: 9mm; max-width: 30mm; object-fit: contain; }
.dtr-two-keeper-signature strong { position: relative; }
.dtr-two-keeper { margin-top: 0; border-top: 1px solid black; text-align: center; font-style: italic; }

/* Variables live on the article so the isolated print document keeps customization. */
.dtr-two .dtr-two-company { font-size: var(--dtr-company-size, 8pt); overflow-wrap: anywhere; }
.dtr-two .dtr-two-name { font-size: var(--dtr-name-size, 10pt); }
.dtr-two .dtr-two-approved { font-size: var(--dtr-approved-size, 10pt); }
.dtr-two .dtr-two-keeper-signature, .dtr-two .dtr-two-keeper { font-size: var(--dtr-timekeeper-size, 10pt); }
.dtr-two .dtr-two-employee strong { font-size: var(--dtr-employee-size, 10pt); }
.dtr-two-logo-right .dtr-two-header img { left: auto; right: 4mm; }
.dtr-two-logo-top .dtr-two-header-with-logo { padding-top: 13mm; }
.dtr-two-logo-top .dtr-two-header img { left: 50%; transform: translateX(-50%); }

.dtr-two .dtr-two-month { font-size: var(--dtr-month-size, 10pt); }
.dtr-two thead th { font-size: var(--dtr-table-header-size, 7pt); font-weight: 700; }

.dtr-two-logo-bottom .dtr-two-header-with-logo { padding-bottom: 13mm; }
.dtr-two-logo-bottom .dtr-two-header img { left: 50%; top: auto; bottom: 0; transform: translateX(-50%); }

.dtr-two .dtr-two-republic { font-size: var(--dtr-republic-size, 8pt); overflow-wrap: anywhere; }

.dtr-two .dtr-two-office { font-size: var(--dtr-company-size, 8pt); overflow-wrap: anywhere; }
.dtr-two .dtr-two-department { font-size: var(--dtr-department-size, 8pt); overflow-wrap: anywhere; }

.dtr-two .dtr-two-address { font-size: var(--dtr-address-size, 8pt); overflow-wrap: anywhere; }

.dtr-two tbody td { font-size: var(--dtr-table-content-size, 7pt); font-weight: 400; }

/* Leave 1mm for print rounding inside the 5mm A4 margins. */
.dtr-two-full {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 286mm;
  padding: 5mm;
}
.dtr-two-full .dtr-two-grid { flex: 1; }
.dtr-two-full table { height: 100%; }
/* Only daily rows absorb the remaining table height. */
.dtr-two-full tbody tr { height: auto; }
.dtr-two-full tbody .dtr-two-total { height: 4mm; }
.dtr-two-full col:first-child { width: 5.5%; }
.dtr-two-full col:nth-child(n+2):nth-child(-n+7) { width: 8.6%; }
.dtr-two-full col:nth-child(8), .dtr-two-full col:nth-child(9) { width: 6.6%; }
.dtr-two-full .dtr-two-company { font-weight: normal; }
.dtr-two-full .dtr-two-office { font-size: calc(var(--dtr-company-size, 8pt) * 1.12); }
.dtr-two-full h1 { margin: 6mm 0; }
.dtr-two-full .dtr-two-info { font-weight: bold; margin: 1mm 0 7mm; }
.dtr-two-full .dtr-two-info strong { display: inline-block; min-width: 36mm; padding-inline: 2mm; }
.dtr-two-full .dtr-two-name strong { min-width: 60mm; }
.dtr-two-full .dtr-two-name strong, .dtr-two-full .dtr-two-employee strong { text-transform: uppercase; }
.dtr-two-full .dtr-two-certification, .dtr-two-full .dtr-two-dated { font-size: 9pt; margin: 0.7mm 0; }
.dtr-two-full > .dtr-two-certification { text-indent: 8mm; }
.dtr-two-full .dtr-two-employee { width: 45%; margin: 5mm 0 0 auto; font-size: 9pt; font-style: italic; }
.dtr-two-full .dtr-two-employee strong { font-style: normal; }
.dtr-two-full .dtr-two-footer { grid-template-columns: 40% 45%; }
.dtr-two-full .dtr-two-approved { padding-bottom: 4mm; }
.dtr-two-full .dtr-two-signature { height: 11mm; }
.dtr-two-full .dtr-two-keeper-signature { height: 14mm; }

/* Keep a 31-day month and signatures together on a landscape sheet. */
.dtr-two:not(.dtr-two-full) tbody td { padding-block: 0.05em; }
.dtr-two:not(.dtr-two-full) tbody tr:not(.dtr-two-total) td:nth-child(n+2):nth-child(-n+5) {
  padding-inline: 0;
  font-size: calc(var(--dtr-table-content-size, 7pt) * 0.8);
}
.dtr-two:not(.dtr-two-full) th { padding-block: 0.2em; }
.dtr-two:not(.dtr-two-full) h1 { margin: 1.5mm 0; }
.dtr-two:not(.dtr-two-full) .dtr-two-info { margin: 2mm 0; }
`,Ct=i=>`
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; background: white; color: black; }
  @page { size: A4 ${i===1?"portrait":"landscape"}; margin: 5mm; }
  .page-wrapper {
    display: flex;
    align-items: flex-start;
    width: ${i===1?200:287}mm;
    gap: 3mm;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .page-wrapper + .page-wrapper { break-before: page; page-break-before: always; }
  .form-copy { flex: 0 0 ${i===1?200:142}mm; break-inside: avoid; }
  ${At}
`,Ot={class:"space-y-3"},Pt={key:0,class:"flex flex-col justify-between gap-3 border border-slate-700 bg-[linear-gradient(135deg,_#0f172a_0%,_#1e293b_40%,_#0f766e_100%)] px-4 py-3 text-white md:flex-row md:items-center print:hidden"},Ft={class:"flex min-w-0 items-center gap-3"},Rt={class:"min-w-0"},Et={class:"mt-0.5 text-[11px] text-slate-300"},It={class:"flex flex-wrap items-center gap-x-3 gap-y-2"},Lt={class:"flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-slate-200"},Ut={class:"flex items-center gap-1.5"},jt=["value"],Ht={style:{"margin-top":"10px","border-bottom":"2px solid #111827",position:"relative"}},Vt={key:0,style:{position:"absolute",top:"0",right:"0",display:"flex","padding-right":"10px","justify-content":"center","align-items":"center","margin-bottom":"4px"}},Yt=["src"],Bt={style:{"text-align":"center","font-size":"6pt",color:"#4b5563",margin:"0",padding:"0"}},Kt={style:{"text-align":"center","font-size":"6pt",color:"#4b5563","margin-top":"8pt"}},Wt={style:{"text-align":"center","font-size":"12pt","font-weight":"700",color:"#111827","margin-top":"5px"}},qt={style:{display:"grid","grid-template-columns":"1fr 1fr","column-gap":"16px","row-gap":"10px","margin-bottom":"16px","font-size":"14px"}},Xt={style:{"line-height":"8pt","grid-column":"span 2",display:"flex","align-items":"center","margin-top":"10px"}},Gt={style:{"font-weight":"600","text-align":"center",color:"#111827",width:"100%","font-size":"10pt","line-height":"1.2","border-bottom":"1px solid #111827"}},Jt={style:{overflow:"visible","margin-bottom":"20px"}},Qt={style:{width:"100%","table-layout":"fixed","border-collapse":"collapse",border:"1px solid #111827","font-size":"14px"}},Zt={style:{border:"1px solid #111827","font-size":"6pt","text-align":"center",color:"#111827"}},te={style:{border:"1px solid #111827","font-size":"6pt","text-align":"center"}},ee={style:{border:"1px solid #111827","font-size":"6pt","text-align":"center"}},ne={style:{border:"1px solid #111827","font-size":"6pt","text-align":"center"}},oe={style:{border:"1px solid #111827","font-size":"6pt","text-align":"center"}},re={style:{border:"1px solid #111827","font-size":"6pt","text-align":"center"}},ie={style:{border:"1px solid #111827","font-size":"6pt","text-align":"center"}},le={style:{color:"#374151"}},se={style:{"margin-top":"32px"}},ae={style:{"margin-left":"auto",width:"50%","text-align":"center"}},de={key:0,style:{display:"flex","justify-content":"center","margin-bottom":"6px"}},me=["src"],pe={style:{"font-size":"7pt","text-transform":"uppercase"}},ue=`
                    * { box-sizing: border-box; margin: 0; padding: 0; }
                    body { font-family: Arial, sans-serif; background: white; color: black; }

                    @page {
                        size: 13in 8.5in landscape;
                        margin: 0;
                    }

                    .page-wrapper {
                        display: flex;
                        flex-direction: row;
                        align-items: flex-start;
                        width: 330.2mm;
                    }

                    .form-copy {
                        width: 82.55mm;
                        height: 215.9mm;
                        overflow: hidden;
                        page-break-inside: avoid;
                        flex-shrink: 0;
                        padding: 4px 3px 0 3px;
                    }

                    /* Horizontal cut line between rows */
                    .cut-line-h {
                        width: 330.2mm;
                        margin:  0;
                        border-top: 1px dashed #666;
                        text-align: center;
                        position: relative;
                    }
                    .cut-line-h span {
                        position: absolute;
                        top: -7px;
                        left: 50%;
                        transform: translateX(-50%);
                        background: white;
                        padding: 0px;
                        font-size: 7px;
                        color: #555;
                        letter-spacing: 1px;
                    }

                    h1 { font-size: 10px; font-weight: bold; }
                    p { font-size: 7px; }
                    table { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
                    th, td { border: 1px solid black; padding: 1.5px 2px; text-align: center; font-size: 6.5px; }
                    thead tr { background-color: #e5e7eb; }
                    th { font-weight: bold; }
                    .text-center { text-align: center; }
                    .text-left { text-align: left; }
                    .text-right { text-align: right; }
                    .font-bold { font-weight: bold; }
                    .font-semibold { font-weight: 600; }
                    .italic { font-style: italic; }
                    .grid { display: grid; }
                    .grid-cols-2 { grid-template-columns: 1fr 1fr; gap: 3px; margin-bottom: 4px; }
                    .grid-cols-3 { grid-template-columns: 1fr 1fr 1fr; gap: 6px; margin-top: 6px; }
                    .mb-1 { margin-bottom: 1px; }
                    .mb-2 { margin-bottom: 2px; }
                    .mb-6 { margin-bottom: 4px; }
                    .mb-8 { margin-bottom: 5px; }
                    .mt-8 { margin-top: 6px; }
                    .pb-4 { padding-bottom: 3px; }
                    .border-b-2 { border-bottom: 2px solid black; }
                    .border-t { border-top: 1px solid black; }
                    .h-12 { height: 14px; display: block; }
                    .text-xs { font-size: 6px; }
                    .text-sm { font-size: 7px; }
                    .text-2xl { font-size: 11px; }
                    .space-y-4 > * + * { margin-top: 4px; }
                    .overflow-x-auto { overflow: visible; }
                    .p-8 { padding: 5px; }
                    .p-2 { padding: 1.5px; }
                    .rounded-lg, .rounded { border-radius: 0; }
                    .space-y-4 { display: block; }
`,ce={__name:"PrintableAttendance",props:{settingsOverride:{type:Object,default:null},user:Object,selectedYear:Number,selectedMonth:Number,attendanceRecords:Array,companyName:{type:String,default:"Biometric System"},companyLogo:{type:String,default:""},showLogo:{type:Boolean,default:!1},showControls:{type:Boolean,default:!0},signatoryName:{type:String,default:""},signatorySignature:{type:String,default:""},signatorySignatureEnabled:{type:Boolean,default:!1},calculateUndertime:{type:Boolean,default:void 0},overrides:{type:Array,default:()=>[]}},setup(i,{expose:v}){const p=i,P=rt(),z=S(()=>p.settingsOverride??P),M=S(()=>z.value.biometricDtrTemplate==="template2"),D=S(()=>M.value?z.value.biometricDtrTemplate2PerPage===2?2:1:4),C=I(null),g=I(4);it(D,n=>{g.value=n},{immediate:!0});const o=I(!1),b=S(()=>typeof p.calculateUndertime=="boolean"?p.calculateUndertime:o.value),w=S(()=>!p.selectedMonth||!p.selectedYear?"N/A":new Date(p.selectedYear,p.selectedMonth-1).toLocaleDateString("en-US",{month:"long",year:"numeric"})),c=S(()=>{if(!p.selectedMonth||!p.selectedYear)return[];const n=new Date(p.selectedYear,p.selectedMonth,0).getDate();return Array.from({length:n},(e,l)=>l+1)}),y=n=>{if(!n)return null;if(n instanceof Date){const r=n.getTime();return Number.isNaN(r)?null:n.getHours()*60+n.getMinutes()}const e=String(n).trim();if(!e)return null;const l=e.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);if(l){let r=Number(l[1]);const m=Number(l[2]),k=(l[3]||"").toUpperCase();return Number.isNaN(r)||Number.isNaN(m)||(k==="AM"?r===12&&(r=0):k==="PM"&&r<12&&(r+=12),r<0||r>23||m<0||m>59)?null:r*60+m}const a=e.split(":");if(a.length<2)return null;const d=Number(a[0]),s=Number(a[1]);return Number.isNaN(d)||Number.isNaN(s)?null:d*60+s},O=n=>{if(!Number.isFinite(n)||n<=0)return"";const e=Math.floor(n/60),l=n%60;return{hours:e,minutes:l}},W=()=>{var d,s;const n=((d=p.user)==null?void 0:d.office_shift)||((s=p.user)==null?void 0:s.officeShift),l=(Array.isArray(n==null?void 0:n.schedules)?[...n.schedules]:[]).sort((r,m)=>(r.sequence||0)-(m.sequence||0));if(!l.length)return null;const a=l.reduce((r,m)=>{const k=y(m==null?void 0:m.time_in),A=y(m==null?void 0:m.time_out);return k===null||A===null||A<=k?r:r+(A-k)},0);return a>0?a:null},q=n=>{const e=y(n==null?void 0:n.am_in),l=y(n==null?void 0:n.am_out),a=y(n==null?void 0:n.pm_in),d=y(n==null?void 0:n.pm_out);let s=0;return e!==null&&l!==null&&l>e&&(s+=l-e),a!==null&&d!==null&&d>a&&(s+=d-a),s>0?s:null},X=n=>{var d,s;const e=String(n).padStart(2,"0"),l=String(p.selectedMonth).padStart(2,"0"),a=`${p.selectedYear}-${l}-${e}`;return((s=(d=p.attendanceRecords)==null?void 0:d.find)==null?void 0:s.call(d,r=>r.date===a))||null},G=n=>{const e=new Date(n);return Number.isNaN(e.getTime())?"":e.toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit",hour12:!0})},J=n=>{const e=new Date(n);if(Number.isNaN(e.getTime()))return null;const l=e.getFullYear(),a=String(e.getMonth()+1).padStart(2,"0"),d=String(e.getDate()).padStart(2,"0");return`${l}-${a}-${d}`},Q=n=>{const e=String((n==null?void 0:n.new_checktype)||"").trim().toUpperCase(),l=new Date(n==null?void 0:n.new_checktime);if(Number.isNaN(l.getTime()))return null;const a=l.getHours();return e==="I"?a<12?"am_in":"pm_in":e==="O"?a<=12?"am_out":"pm_out":null},L=(n,e)=>{if(!Array.isArray(p.overrides)||!p.overrides.length)return"";const l=String(n).padStart(2,"0"),a=String(p.selectedMonth).padStart(2,"0"),d=`${p.selectedYear}-${a}-${l}`,s=p.overrides.filter(r=>J(r==null?void 0:r.new_checktime)===d).filter(r=>Q(r)===e).sort((r,m)=>{const k=new Date((r==null?void 0:r.updated_at)||(r==null?void 0:r.created_at)||(r==null?void 0:r.new_checktime)).getTime();return new Date((m==null?void 0:m.updated_at)||(m==null?void 0:m.created_at)||(m==null?void 0:m.new_checktime)).getTime()-k});return s.length?G(s[0].new_checktime):""},Z=n=>{const e=X(n);if(!e)return null;const l=["am_in","am_out","pm_in","pm_out"],a={...e};return l.forEach(d=>{const s=L(n,d);s&&(a[d]=s)}),a},_=(n,e)=>{if(!p.attendanceRecords||!Array.isArray(p.attendanceRecords))return"";if(e==="am_in"||e==="am_out"||e==="pm_in"||e==="pm_out"){const r=L(n,e);if(r)return r}const l=String(n).padStart(2,"0"),a=String(p.selectedMonth).padStart(2,"0"),d=`${p.selectedYear}-${a}-${l}`,s=p.attendanceRecords.find(r=>r.date===d);if(!s)return"";switch(e){case"am_in":return s.am_in||"";case"am_out":return s.am_out||"";case"pm_in":return s.pm_in||"";case"pm_out":return s.pm_out||"";case"undertime_hrs":return s.undertimeHrs||"";case"undertime_min":return s.undertimeMin||"";default:return""}},F=(n,e)=>{const l=()=>{const k=_(n,"undertime_hrs"),A=_(n,"undertime_min"),j=String(k||"").trim(),R=String(A||"").trim(),E=Number(j),H=Number(R),V=j!==""&&!Number.isNaN(E)&&E>0,ot=R!==""&&!Number.isNaN(H)&&H>0;return!V&&!ot?"":e==="hrs"?V?String(E):"":R};if(!b.value)return l();const a=Z(n);if(!a)return"";const d=W(),s=q(a);if(d===null||s===null)return l();const r=Math.max(0,d-s);if(r<=0)return"";const m=O(r);return m?e==="hrs"?String(m.hours):String(m.minutes).padStart(2,"0"):""},tt=()=>{var n;return((n=C.value)==null?void 0:n.innerHTML)||""},et=(n,e)=>{const l=e||1,a=D.value;let d="";for(let s=0;s<l;s+=a){const r=[];for(let m=0;m<a;m++)s+m<l&&r.push(`<div class="form-copy">${n}</div>`);d+=`<div class="page-wrapper">${r.join("")}</div>`}return d},U=(n=g.value||1)=>{var l;const e=(l=C.value)==null?void 0:l.innerHTML;return e?{bodyHtml:et(e,n),styles:M.value?Ct(D.value):ue,formsPerPage:D.value}:null},nt=()=>{const n=U(g.value||1);if(!n)return;const e=window.open("","_blank");if(!e){window.alert("Allow pop-ups to open the print preview.");return}e.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <title>Daily Time Record</title>
        <style>
                    ${n.styles}
        </style>
      </head>
      <body>
                ${n.bodyHtml}
      </body>
    </html>
  `),e.document.close(),mt(e,{closeAfterPrint:!0})};return v({getPrintPayload:U,getPrintContent:tt}),(n,e)=>{var l,a,d,s;return f(),h("div",Ot,[i.showControls?(f(),h("div",Pt,[t("div",Ft,[e[5]||(e[5]=t("div",{class:"flex h-8 w-8 shrink-0 items-center justify-center border border-white/15 bg-white/5 text-cyan-200"},[t("svg",{class:"h-4 w-4",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.8","stroke-linejoin":"round","aria-hidden":"true"},[t("path",{d:"M6 9V3h12v6M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"}),t("path",{d:"M6 14h12v7H6zM17 12h1"})])],-1)),t("div",Rt,[e[4]||(e[4]=t("h3",{class:"text-sm font-semibold text-white"},"Daily Time Record",-1)),t("p",Et,[x(u(w.value)+" ",1),e[2]||(e[2]=t("span",{class:"mx-1 text-teal-300"},"·",-1)),e[3]||(e[3]=x(" Print preview",-1))])])]),t("div",It,[t("label",Lt,[K(t("input",{"onUpdate:modelValue":e[0]||(e[0]=r=>o.value=r),type:"checkbox",class:"h-3.5 w-3.5 border-white/30 bg-slate-900 text-teal-500 focus:ring-teal-400 focus:ring-offset-slate-900"},null,512),[[lt,o.value]]),e[6]||(e[6]=x(" Calculate Undertime ",-1))]),t("div",Ut,[e[7]||(e[7]=t("label",{for:"dtr-copies",class:"whitespace-nowrap text-[11px] font-medium text-slate-300"},"Copies",-1)),K(t("select",{id:"dtr-copies","onUpdate:modelValue":e[1]||(e[1]=r=>g.value=r),class:"h-7 border border-white/20 bg-slate-900 py-0 pl-2 pr-7 text-[11px] font-semibold text-white focus:border-teal-400 focus:outline-none focus:ring-1 focus:ring-teal-400"},[(f(),h(T,null,$(10,r=>t("option",{key:r,value:r},u(r),9,jt)),64))],512),[[st,g.value,void 0,{number:!0}]])]),t("button",{type:"button",onClick:nt,class:"inline-flex h-7 items-center gap-1.5 border border-cyan-300/30 bg-[linear-gradient(135deg,_#0891b2_0%,_#0f766e_100%)] px-3 text-[11px] font-semibold text-white shadow-sm transition hover:bg-[linear-gradient(135deg,_#0e7490_0%,_#115e59_100%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/50"},[...e[8]||(e[8]=[t("svg",{class:"h-3.5 w-3.5",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.8","stroke-linejoin":"round","aria-hidden":"true"},[t("path",{d:"M6 9V3h12v6M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"}),t("path",{d:"M6 14h12v7H6z"})],-1),x(" Print Record ",-1)])])])])):N("",!0),t("div",{ref_key:"printContainer",ref:C,style:{background:"white",padding:"0px",border:"1px solid #d1d5db","border-radius":"0",color:"#111827"}},[M.value?(f(),at(_t,{key:0,user:i.user,"company-name":i.companyName,"company-logo":i.showLogo?i.companyLogo:"","header-address":z.value.biometricDtrHeaderAddress,"layout-settings":z.value,"month-year":w.value,days:c.value,"record-value":_,"undertime-value":F,"timekeeper-name":z.value.biometricDtrTimekeeperUseDefault?z.value.biometricDtrTimekeeperName:"","timekeeper-signature":z.value.biometricDtrTimekeeperUseDefault&&z.value.biometricDtrTimekeeperSignatureEnabled?z.value.biometricDtrTimekeeperSignature:"","signatory-name":i.signatoryName,"signatory-signature":i.signatorySignatureEnabled?i.signatorySignature:""},null,8,["user","company-name","company-logo","header-address","layout-settings","month-year","days","timekeeper-name","timekeeper-signature","signatory-name","signatory-signature"])):(f(),h(T,{key:1},[t("div",Ht,[i.showLogo&&i.companyLogo?(f(),h("div",Vt,[t("img",{src:i.companyLogo,alt:"Company logo",style:{"max-height":"50px","object-fit":"contain"}},null,8,Yt)])):N("",!0),e[9]||(e[9]=t("p",{style:{"font-size":"8px","font-weight":"600",color:"#374151","margin-bottom":"4px","padding-left":"10px"}},"CSC Form No. 48",-1)),e[10]||(e[10]=t("h1",{style:{"text-align":"center","font-size":"8pt","font-weight":"700",color:"#111827",margin:"0",padding:"0"}}," DAILY TIME RECORD",-1)),t("p",Bt,u(i.companyName||"Company / School Name"),1),t("p",Kt,u(((l=i.user)==null?void 0:l.department)||((d=(a=i.user)==null?void 0:a.department_ref)==null?void 0:d.department_name)||""),1),t("h1",Wt,u((s=i.user)==null?void 0:s.name),1)]),t("div",qt,[t("div",Xt,[e[11]||(e[11]=t("p",{style:{color:"#4b5563","font-size":"7.5pt","white-space":"nowrap","padding-right":"5px"}},"For the Month of",-1)),t("p",Gt,u(w.value),1)]),e[12]||(e[12]=dt('<div style="line-height:2pt;display:flex;align-items:center;" data-v-bf2be1c2><p style="color:#4b5563;font-size:7.5pt;" data-v-bf2be1c2>Official Hours</p><p style="font-weight:600;color:#111827;" data-v-bf2be1c2></p></div><div style="line-height:8pt;display:flex;align-items:center;" data-v-bf2be1c2><span style="color:#4b5563;font-size:7.5pt;white-space:nowrap;padding-right:5px;" data-v-bf2be1c2> Regular Days </span><span style="flex:1;font-weight:600;color:#111827;border-bottom:1px solid #111827;" data-v-bf2be1c2></span></div><div style="line-height:8pt;display:flex;align-items:center;" data-v-bf2be1c2><p style="color:#4b5563;font-size:7.5pt;" data-v-bf2be1c2>Arrival and Departure</p><p style="font-weight:600;color:#111827;border-bottom:1px solid #111827;" data-v-bf2be1c2></p></div><div style="line-height:8pt;display:flex;align-items:center;" data-v-bf2be1c2><p style="color:#4b5563;font-size:7.5pt;padding-right:10px;" data-v-bf2be1c2>Saturdays</p><p style="width:100%;font-weight:600;color:#111827;border-bottom:1px solid #111827;" data-v-bf2be1c2></p></div>',4))]),t("div",Jt,[t("table",Qt,[t("colgroup",null,[e[13]||(e[13]=t("col",{style:{width:"10%"}},null,-1)),(f(),h(T,null,$(6,r=>t("col",{key:r,style:{width:"15%"}})),64))]),e[15]||(e[15]=t("thead",null,[t("tr",{style:{background:"#f3f4f6"}},[t("th",{rowspan:"2",style:{"font-size":"8.5pt",border:"1px solid #111827",padding:"8px 0","text-align":"center","vertical-align":"middle","white-space":"nowrap","font-weight":"700",color:"#111827"}}," DAY "),t("th",{colspan:"2",style:{"font-size":"8.5pt",border:"1px solid #111827",padding:"8px","text-align":"center","font-weight":"700",color:"#111827"}}," A.M. "),t("th",{colspan:"2",style:{"font-size":"8.5pt",border:"1px solid #111827",padding:"8px","text-align":"center","font-weight":"700",color:"#111827"}}," P.M. "),t("th",{colspan:"2",style:{"font-size":"8.5pt",border:"1px solid #111827",padding:"8px","text-align":"center","font-weight":"700",color:"#111827"}}," UNDERTIME ")]),t("tr",{style:{background:"#f3f4f6"}},[t("th",{style:{"font-weight":"300",border:"1px solid #111827","text-align":"center",color:"#111827","font-size":"8.5pt"}}," IN"),t("th",{style:{"font-weight":"300",border:"1px solid #111827","text-align":"center",color:"#111827","font-size":"8.5pt"}}," OUT"),t("th",{style:{"font-weight":"300",border:"1px solid #111827","text-align":"center",color:"#111827","font-size":"8.5pt"}}," IN"),t("th",{style:{"font-weight":"300",border:"1px solid #111827","text-align":"center",color:"#111827","font-size":"8.5pt"}}," OUT"),t("th",{style:{"font-weight":"300",border:"1px solid #111827","text-align":"center",color:"#111827","font-size":"8.5pt"}}," Hrs."),t("th",{style:{"font-weight":"300",border:"1px solid #111827","text-align":"center",color:"#111827","font-size":"8.5pt"}}," Min.")])],-1)),t("tbody",null,[(f(!0),h(T,null,$(c.value,r=>(f(),h("tr",{key:r},[t("td",Zt,u(r),1),t("td",te,u(_(r,"am_in")),1),t("td",ee,u(_(r,"am_out")),1),t("td",ne,u(_(r,"pm_in")),1),t("td",oe,u(_(r,"pm_out")),1),t("td",re,u(F(r,"hrs")),1),t("td",ie,u(F(r,"min")),1)]))),128)),e[14]||(e[14]=t("tr",{style:{background:"#f3f4f6","font-weight":"700"}},[t("td",{colspan:"7",style:{border:"1px solid #111827",padding:"8px","text-align":"left",color:"#111827"}}," TOTAL ")],-1))])])]),t("div",le,[e[20]||(e[20]=t("p",{style:{"font-style":"italic","margin-bottom":"16px","font-size":"8pt"}},"     I CERTIFY on my honor that the above is a true and correct report of the hours of work performed, a record of which was made daily at the time of arrival at and departure from office. ",-1)),t("div",se,[e[18]||(e[18]=t("div",{style:{"margin-left":"auto",width:"50%","text-align":"center"}},[t("div",{style:{"border-top":"1px solid #111827"}})],-1)),e[19]||(e[19]=t("div",{style:{}},[t("p",{style:{"font-style":"italic","margin-bottom":"16px","font-size":"8pt"}},"     Verified as to the prescribed office hours. ")],-1)),t("div",ae,[i.signatorySignatureEnabled&&i.signatorySignature?(f(),h("div",de,[t("img",{src:i.signatorySignature,alt:"Signatory e-signature",style:{"max-height":"40px","max-width":"160px","object-fit":"contain"}},null,8,me)])):N("",!0),t("p",pe,u(i.signatoryName),1),e[16]||(e[16]=t("div",{style:{"border-top":"1px solid #111827"}},null,-1)),e[17]||(e[17]=t("p",{style:{color:"#111827","margin-top":"0px","font-style":"italic","font-size":"8pt"}},"In-Charge",-1))])])])],64))],512)])}}},he=pt(ce,[["__scopeId","data-v-bf2be1c2"]]);export{he as P};
