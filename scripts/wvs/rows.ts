import { DATABASE, pct, familyDuty, intimacyOpenness, religiosity, genderTraditional, foreignTrust, sameSexDisapproval, familyApproval, pdaTolerance, taboosFor, denominations, countryPosition } from '../../src/core/wvs';
import data from '../../src/data/wvs.json';
const r = (x?: number) => x === undefined ? null : Math.round(x * 100);
const out: any = {};
for (const c of DATABASE) {
  const d: any = (data as any).countries[c];
  const den = denominations(c); const top = Object.entries(den).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([k,v])=>`${k} ${Math.round(v*100)}%`).join(', ');
  out[c] = { pda: pdaTolerance(c), fam: familyApproval(c), taboos: taboosFor(c), familyDuty: +familyDuty(c).toFixed(2), openness: +intimacyOpenness(c).toFixed(2), religiosity: +religiosity(c).toFixed(2), gender: +genderTraditional(c).toFixed(2), trust: r(foreignTrust(c)), sameSex: +sameSexDisapproval(c).toFixed(2),
    Q1: r(pct(c,'Q1')), Q6: r(pct(c,'Q6')), Q27: r(pct(c,'Q27')), Q37: r(pct(c,'Q37')), Q38: r(pct(c,'Q38')), Q33: r(pct(c,'Q33')), Q35: r(pct(c,'Q35')), Q200: r(pct(c,'Q200')), Q22: r(pct(c,'Q22')), Q25: r(pct(c,'Q25')), Q185: d.Q185?.mean ?? null, Q186: d.Q186?.mean ?? null, year: d.year ?? null, n: d.n ?? null, faith: top, pos: countryPosition(c) };
}
console.log(JSON.stringify(out));
