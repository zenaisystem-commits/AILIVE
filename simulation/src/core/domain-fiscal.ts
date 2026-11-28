/**
 * Canonical Stock-Flow-Consistent (SFC) multi-account fiscal ledger (DEV80).
 * Enforces strict separation across HOUSEHOLD, PERSONAL, ENTERPRISE and MUNICIPAL
 * accounts in integer cents. Every internal transfer sums to zero net change;
 * external inflows (newcomer capital, exports) and outflows (emigration, outside
 * purchases) are explicitly journaled so total holdings always equal:
 *   initialCents + externalInflowsCents - externalOutflowsCents
 * Zero phantom money creation; replay-deterministic.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';

export const FISCAL_ACCOUNT_KINDS = Object.freeze(['HOUSEHOLD', 'PERSONAL', 'ENTERPRISE', 'MUNICIPAL'] as const);
export type FiscalAccountKind = typeof FISCAL_ACCOUNT_KINDS[number];

export interface FiscalAccountV1 {
 id: string;
 kind: FiscalAccountKind;
 ownerId: string | null;
 label: string;
 balanceCents: number;
 openedAt: number;
}

export interface FiscalTransferV1 {
 id: string;
 kind: 'INTERNAL' | 'EXTERNAL_INFLOW' | 'EXTERNAL_OUTFLOW';
 from: string | null;
 to: string | null;
 amountCents: number;
 purpose: string;
 minute: number;
 ruleRef?: string;
}

export interface FiscalLedgerStateV1 {
 schemaVersion: 1;
 initialCents: number;
 externalInflowsCents: number;
 externalOutflowsCents: number;
 accounts: Record<string, FiscalAccountV1>;
 transfers: FiscalTransferV1[];
 archivedTransfers?: number;
}

export type FiscalAction =
 | { type: 'FISCAL_OPEN'; actorId: 'world'; initialCents?: number }
 | { type: 'FISCAL_OPEN_ACCOUNT'; actorId: 'world'; accountId: string; kind: FiscalAccountKind; ownerId: string | null; label: string }
 | { type: 'FISCAL_TRANSFER'; actorId: string; transferId: string; from: string; to: string; amountCents: number; purpose: string; ruleRef?: string }
 | { type: 'FISCAL_EXTERNAL_FLOW'; actorId: 'world'; transferId: string; direction: 'INFLOW' | 'OUTFLOW'; accountId: string; amountCents: number; purpose: string };

const MAX_ACCOUNTS = 128;
const MAX_TRANSFERS = 512;
const fail = (code: string): never => { throw new WorldError(code, code); };
const int = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): v is number =>
 Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const safeAccountId = (v: unknown): v is string =>
 typeof v === 'string' && /^[a-z][a-z0-9:_-]{2,63}$/.test(v) && !['__proto__', 'constructor', 'prototype'].includes(v);
const safeTransferId = (v: unknown): v is string =>
 typeof v === 'string' && /^fisc-[A-Za-z0-9_-]{6,64}$/.test(v);
const safeText = (v: unknown, max = 120): v is string =>
 typeof v === 'string' && v.trim().length >= 2 && v.length <= max && v.trim() === v;

export function fiscalAccountTotal(ledger: FiscalLedgerStateV1 | undefined | null): number {
 if (!ledger) return 0;
 return Object.values(ledger.accounts).reduce((sum, acc) => sum + acc.balanceCents, 0);
}

export function prepareFiscalAction(s: DomainStateV2, a: FiscalAction): Change {
 if (a.type === 'FISCAL_OPEN') {
  if (a.actorId !== 'world' || s.fiscalLedger) fail('FISCAL_ALREADY_OPEN');
  const opening = a.initialCents !== undefined ? a.initialCents : (s.household?.balanceCents ?? 0);
  if (!int(opening, 0, 100_000_000)) fail('FISCAL_INVALID_AMOUNT');
  const state: FiscalLedgerStateV1 = {
   schemaVersion: 1,
   initialCents: opening,
   externalInflowsCents: 0,
   externalOutflowsCents: 0,
   accounts: {
    'household:main': {
     id: 'household:main',
     kind: 'HOUSEHOLD',
     ownerId: null,
     label: 'Haupthaushalt',
     balanceCents: opening,
     openedAt: s.simMinute
    }
   },
   transfers: []
  };
  return { type: 'FiscalLedgerOpenedV1', actorId: null, affectedIds: [], visibility: 'INTERNAL', payload: { state } };
 }

 const ledger = s.fiscalLedger;
 if (!ledger) return fail('FISCAL_NOT_OPEN');

 if (a.type === 'FISCAL_OPEN_ACCOUNT') {
  if (a.actorId !== 'world' || !safeAccountId(a.accountId) || Object.hasOwn(ledger.accounts, a.accountId) ||
      Object.keys(ledger.accounts).length >= MAX_ACCOUNTS ||
      !FISCAL_ACCOUNT_KINDS.includes(a.kind) || !safeText(a.label, 80)) fail('FISCAL_ACCOUNT_INVALID');
  if (a.ownerId !== null && (typeof a.ownerId !== 'string' || !s.people[a.ownerId])) fail('FISCAL_OWNER_UNKNOWN');
  if (a.kind === 'PERSONAL' && a.ownerId === null) fail('FISCAL_PERSONAL_OWNER_REQUIRED');
  const account: FiscalAccountV1 = {
   id: a.accountId,
   kind: a.kind,
   ownerId: a.ownerId,
   label: a.label,
   balanceCents: 0,
   openedAt: s.simMinute
  };
  return {
   type: 'FiscalAccountOpenedV1',
   actorId: null,
   affectedIds: a.ownerId ? [a.ownerId] : [],
   visibility: 'PUBLIC',
   payload: { account }
  };
 }

 if (a.type === 'FISCAL_TRANSFER') {
  if (!safeTransferId(a.transferId) || !safeAccountId(a.from) || !safeAccountId(a.to) || a.from === a.to ||
      !int(a.amountCents, 1, 100_000_000) || !safeText(a.purpose, 120)) fail('FISCAL_TRANSFER_INVALID');
  if (ledger.transfers.some(t => t.id === a.transferId)) fail('FISCAL_DUPLICATE_TRANSFER');
  const src = ledger.accounts[a.from], dst = ledger.accounts[a.to];
  if (!src || !dst) fail('FISCAL_ACCOUNT_UNKNOWN');
  if (src.balanceCents < a.amountCents) fail('FISCAL_INSUFFICIENT_FUNDS');
  if (a.actorId !== 'world') {
   if (!s.people[a.actorId]) fail('FISCAL_ACTOR_UNKNOWN');
   if (src.kind === 'PERSONAL' && src.ownerId !== a.actorId) fail('FISCAL_TRANSFER_UNAUTHORIZED');
   if (src.kind === 'MUNICIPAL') {
    const f = s.founderAuthority;
    if (f && (!f.founderIds.includes(a.actorId) || ((f.mandates[a.actorId] as Record<string, number> | undefined)?.FINANCE ?? -1) <= s.simMinute)) {
     fail('FISCAL_MUNICIPAL_MANDATE_REQUIRED');
    }
   }
  }
  if (dst.kind === 'MUNICIPAL' && a.ruleRef !== undefined && !safeText(a.ruleRef, 80)) fail('FISCAL_INVALID_RULE_REF');
  const transfer: FiscalTransferV1 = {
   id: a.transferId,
   kind: 'INTERNAL',
   from: a.from,
   to: a.to,
   amountCents: a.amountCents,
   purpose: a.purpose,
   minute: s.simMinute,
   ...(a.ruleRef !== undefined ? { ruleRef: a.ruleRef } : {})
  };
  return {
   type: 'FiscalTransferRecordedV1',
   actorId: a.actorId === 'world' ? null : a.actorId,
   affectedIds: a.actorId === 'world' ? [] : [a.actorId],
   visibility: 'PUBLIC',
   payload: { transfer }
  };
 }

 if (a.type === 'FISCAL_EXTERNAL_FLOW') {
  if (a.actorId !== 'world' || !safeTransferId(a.transferId) || !safeAccountId(a.accountId) ||
      !['INFLOW', 'OUTFLOW'].includes(a.direction) || !int(a.amountCents, 1, 100_000_000) ||
      !safeText(a.purpose, 120)) fail('FISCAL_EXTERNAL_INVALID');
  if (ledger.transfers.some(t => t.id === a.transferId)) fail('FISCAL_DUPLICATE_TRANSFER');
  const acc = ledger.accounts[a.accountId];
  if (!acc) fail('FISCAL_ACCOUNT_UNKNOWN');
  if (a.direction === 'OUTFLOW' && acc.balanceCents < a.amountCents) fail('FISCAL_INSUFFICIENT_FUNDS');
  const transfer: FiscalTransferV1 = {
   id: a.transferId,
   kind: a.direction === 'INFLOW' ? 'EXTERNAL_INFLOW' : 'EXTERNAL_OUTFLOW',
   from: a.direction === 'OUTFLOW' ? a.accountId : null,
   to: a.direction === 'INFLOW' ? a.accountId : null,
   amountCents: a.amountCents,
   purpose: a.purpose,
   minute: s.simMinute
  };
  return {
   type: 'FiscalExternalFlowRecordedV1',
   actorId: null,
   affectedIds: acc.ownerId ? [acc.ownerId] : [],
   visibility: 'PUBLIC',
   payload: { transfer }
  };
 }

 return fail('FISCAL_INVALID_ACTION');
}

export function applyFiscalEvent(s: DomainStateV2, type: string, p: Record<string, any>): void {
 if (type === 'FiscalLedgerOpenedV1') { s.fiscalLedger = clone(p.state as FiscalLedgerStateV1); return; }
 const ledger = s.fiscalLedger!;
 if (type === 'FiscalAccountOpenedV1') {
  const acc = clone(p.account as FiscalAccountV1);
  ledger.accounts[acc.id] = acc;
  return;
 }
 const tx = clone(p.transfer as FiscalTransferV1);
 if (tx.kind === 'INTERNAL') {
  ledger.accounts[tx.from!].balanceCents -= tx.amountCents;
  ledger.accounts[tx.to!].balanceCents += tx.amountCents;
 } else if (tx.kind === 'EXTERNAL_INFLOW') {
  ledger.accounts[tx.to!].balanceCents += tx.amountCents;
  ledger.externalInflowsCents += tx.amountCents;
 } else {
  ledger.accounts[tx.from!].balanceCents -= tx.amountCents;
  ledger.externalOutflowsCents += tx.amountCents;
 }
 ledger.transfers.push(tx);
 if (ledger.transfers.length > MAX_TRANSFERS) {
  ledger.transfers.shift();
  ledger.archivedTransfers = (ledger.archivedTransfers ?? 0) + 1;
 }
}

export function validateFiscalLedger(s: DomainStateV2): void {
 const ledger = s.fiscalLedger;
 if (ledger === undefined) return;
 if (!ledger || typeof ledger !== 'object' || ledger.schemaVersion !== 1 ||
     !int(ledger.initialCents) || !int(ledger.externalInflowsCents) || !int(ledger.externalOutflowsCents) ||
     !ledger.accounts || typeof ledger.accounts !== 'object' || Array.isArray(ledger.accounts) ||
     Object.keys(ledger.accounts).length > MAX_ACCOUNTS ||
     !Array.isArray(ledger.transfers) || ledger.transfers.length > MAX_TRANSFERS) fail('FISCAL_STATE_INVALID');
 let total = 0;
 for (const [key, acc] of Object.entries(ledger.accounts)) {
  if (!safeAccountId(key) || acc.id !== key || !FISCAL_ACCOUNT_KINDS.includes(acc.kind) ||
      !int(acc.balanceCents) || !int(acc.openedAt, 0, s.simMinute) || !safeText(acc.label, 80)) fail('FISCAL_ACCOUNT_STATE_INVALID');
  total += acc.balanceCents;
 }
 const expected = ledger.initialCents + ledger.externalInflowsCents - ledger.externalOutflowsCents;
 if (total !== expected) fail('FISCAL_SFC_CONSERVATION_BROKEN');
 const seen = new Set<string>();
 let lastMin = 0;
 for (const tx of ledger.transfers) {
  if (!safeTransferId(tx.id) || seen.has(tx.id) || !int(tx.amountCents, 1) ||
      !int(tx.minute, lastMin, s.simMinute) || !safeText(tx.purpose, 120)) fail('FISCAL_TRANSFER_STATE_INVALID');
  if (tx.kind === 'INTERNAL' && (!tx.from || !tx.to || tx.from === tx.to || !ledger.accounts[tx.from] || !ledger.accounts[tx.to])) fail('FISCAL_TRANSFER_STATE_INVALID');
  if (tx.kind === 'EXTERNAL_INFLOW' && (tx.from !== null || !tx.to || !ledger.accounts[tx.to])) fail('FISCAL_TRANSFER_STATE_INVALID');
  if (tx.kind === 'EXTERNAL_OUTFLOW' && (!tx.from || tx.to !== null || !ledger.accounts[tx.from])) fail('FISCAL_TRANSFER_STATE_INVALID');
  seen.add(tx.id);
  lastMin = tx.minute;
 }
}
