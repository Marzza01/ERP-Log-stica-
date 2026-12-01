import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateReleaseEvidence} from './f484-production-evidence-gate.mjs';
const sha='a'.repeat(40);
const clock = new Date('2026-11-16T00:10:00Z');
const evaluate = evidence => evaluateReleaseEvidence(evidence, clock);
const pass={
  mainSha:sha, renderLiveSha:sha, vercelProductionSha:sha,
  renderBranch:'main',vercelProductionBranch:'main',
  gitMainProtected:true,prodNeonTargetIndependentlyVerified:true,
  prodNeonBranchProtected:true,
  productionBackupRestoredToIsolatedDatabase:true,
  renderSecretsRestorable:true,vercelSecretsRestorable:true,
  activeWritersQuiescedOrFenced:true,rollbackRunbookValidated:true,
  paymentsRemainDisabled:true,stagingDatabaseIndependent:true,
  explicitOwnerProductionAuthorization:true,
  artifactId:'F484-SYNTHETIC-ONLY',evidenceCapturedAtUtc:'2026-11-16T00:00:00Z',
  productionBackendReachable:true,productionFrontendReachable:true
};
assert.equal(evaluate(pass).status,'READY_FOR_MANUAL_REVIEW');
assert.equal(evaluate({...pass,evidenceCapturedAtUtc:'2026-11-15T23:10:00Z'}).status,'READY_FOR_MANUAL_REVIEW');
for(const [date,marker] of [
  ['2026-11-15T22:00:00Z','release evidence expired'],
  ['2026-11-16T00:20:00Z','release evidence from the future'],
  ['2026-02-30T00:00:00Z','evidenceCapturedAtUtc'],
  ['2026-11-16T00:00:00+00:00','evidenceCapturedAtUtc'],
  ['2026-11-16T00:00:00.000Z','evidenceCapturedAtUtc']
]) {
  const result=evaluate({...pass,evidenceCapturedAtUtc:date});
  assert.equal(result.status,'NO_GO',date);
  assert.ok(result.missing.includes(marker),date);
}
for(const [key,value] of [
  ['renderLiveSha','b'.repeat(40)],
  ['vercelProductionSha','c'.repeat(40)],
  ['renderBranch','integracion/main-reconciliacion-20261102'],
  ['vercelProductionBranch','development'],
  ['prodNeonTargetIndependentlyVerified',false],
  ['prodNeonBranchProtected',false],
  ['productionBackupRestoredToIsolatedDatabase',false],
  ['renderSecretsRestorable',false],
  ['vercelSecretsRestorable',false],
  ['activeWritersQuiescedOrFenced',false],
  ['rollbackRunbookValidated',false],
  ['paymentsRemainDisabled',false],
  ['stagingDatabaseIndependent',false],
  ['gitMainProtected',false],
  ['explicitOwnerProductionAuthorization',false],
  ['artifactId',''],
  ['evidenceCapturedAtUtc',''],
  ['productionBackendReachable',false]
]) {
  const invalid={...pass,[key]:value};
  const result=evaluate(invalid);
  assert.equal(result.status,'NO_GO',key);
  assert.ok(result.missing.length>0,key);
}
// Known *partial* public inventory of actual infrastructure: mismatched Render
// commit and historical branch MUST be NO_GO even when other fields are true.
const observed={
  ...pass, mainSha:'8325ccec0bee1eaf30511f4c190804fcb073c769',
  renderLiveSha:'77e9a16ea2b9d7d7cdd3c83c65bf9bb1b4e81d1d',
  renderBranch:'integracion/main-reconciliacion-20261102',
  vercelProductionSha:'b'.repeat(40),vercelProductionBranch:'unknown'
};
assert.equal(evaluate(observed).status,'NO_GO');
assert.equal(evaluate({}).status,'NO_GO');

const observedFromConnectedProviders = JSON.parse(
  readFileSync(new URL('../docs/F486_PRODUCTION_NO_GO_PUBLIC_EVIDENCE.json',import.meta.url),'utf8'));
const verified = evaluateReleaseEvidence(
  observedFromConnectedProviders,
  new Date(observedFromConnectedProviders.evidenceCapturedAtUtc));
assert.equal(verified.status,'NO_GO');
assert.ok(verified.missing.includes('Render SHA does not equal main'));
for (const blocker of [
  'prodNeonTargetIndependentlyVerified',
  'prodNeonBranchProtected',
  'renderSecretsRestorable',
  'vercelSecretsRestorable',
  'activeWritersQuiescedOrFenced',
  'rollbackRunbookValidated',
  'paymentsRemainDisabled',
  'explicitOwnerProductionAuthorization'
]) assert.ok(verified.missing.includes(blocker), blocker);
for (const alreadyVerified of [
  'Render production branch must be main',
  'Vercel public production alias must be main',
  'Vercel public alias SHA does not equal main',
  'both production health checks required',
  'release evidence expired',
  'release evidence from the future'
]) assert.ok(!verified.missing.includes(alreadyVerified), alreadyVerified);
const releaseWorkflow = readFileSync(
  new URL('../.github/workflows/erp-production-release-gate.yml',import.meta.url),'utf8');
assert.ok(releaseWorkflow.includes('NEON_TARGET_VERIFIED: ${{ vars.ERP_RELEASE_NEON_TARGET_VERIFIED }}'));
assert.ok(releaseWorkflow.includes('NEON_BRANCH_PROTECTED: ${{ vars.ERP_RELEASE_NEON_BRANCH_PROTECTED }}'));
assert.ok(releaseWorkflow.includes("fail 'Production Neon target is not independently verified'"));
assert.ok(releaseWorkflow.includes("fail 'Production Neon Main branch is not protected'"));
console.log('F484_PRODUCTION_EVIDENCE_GATE_PASS readOnly=true deploy=false');
