// ISO 3166-1 codes from the IANA time zone distribution, plus Kosovo.
const codes = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW XK'.split(' ');
const names = new Intl.DisplayNames('en', {type:'region'});
const aliases = {
  US:['United States of America','USA','U.S.A.','U.S.','US'], GB:['UK','U.K.','Great Britain'],
  KR:['Republic of Korea'], KP:["Democratic People's Republic of Korea"], AE:['UAE','U.A.E.'],
  CZ:['Czech Republic'], CD:['Democratic Republic of the Congo','DR Congo'], CG:['Republic of the Congo'],
  CI:["Ivory Coast"], TR:['Türkiye','Republic of Turkey'], GE:['Republic of Georgia','country of Georgia'],
  CN:['China'], HK:['Hong Kong'], MO:['Macao','Macau'], VA:['Vatican City']
};
// Bare names with common non-country meanings require an explicit contextual alias.
const ambiguous = new Set(['GE','TR','JO','TD','JE','CG','CD']);
aliases.JO=['Kingdom of Jordan']; aliases.TD=['Republic of Chad'];
aliases.MM=['Myanmar','Burma']; aliases.PS=['Palestine'];
const phrases=new Map();
for (const code of codes) {
  const labels=[...(aliases[code] || [])];
  if (!ambiguous.has(code)) labels.push(names.of(code));
  for (const label of [...labels,...labels.filter(name=>name.includes(' & ')).map(name=>name.replaceAll(' & ',' and '))]) phrases.set(label.toLowerCase(),{label,code});
}
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const alternatives=[...phrases.values()].map(x=>x.label).sort((a,b)=>b.length-a.length).map(escape);
const pattern=new RegExp('(?<![\\p{L}\\p{N}])(?:'+alternatives.join('|')+')(?![\\p{L}\\p{N}])','giu');
export function detectCountries(...fields) {
  const found=new Set();
  for(const field of fields) {
    if(typeof field!=='string') continue;
    for(const [match] of field.normalize('NFC').matchAll(pattern)) {
      const {label,code}=phrases.get(match.toLowerCase());
      if (/^[A-Z.]{2,6}$/.test(label) && match!==label) continue;
      found.add(code);
    }
  }
  return [...found].sort();
}
