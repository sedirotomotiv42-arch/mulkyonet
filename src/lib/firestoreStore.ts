import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AppState,
  FormerTenant,
  NoteStatus,
  PromissoryNote,
  Property,
  PropertyStatus,
  PropertyType,
  RentPeriodRow,
} from '../types/domain';
import { OperationType, db, handleFirestoreError } from './firebase';
import {
  isAdminEmail,
  isValidEmail,
  normalizeEmail,
  sanitizeAccessNote,
} from './accessControl';

const VALID_PROP_TYPES: PropertyType[] = ['Daire', 'İşyeri', 'Depo', 'Diğer'];
const VALID_PROP_STATUS: PropertyStatus[] = ['Dolu', 'Boş'];
const VALID_NOTE_STATUS: NoteStatus[] = ['Bekliyor', 'Ödendi', 'Karşılıksız'];

export function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

export function clampNum(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(1_000_000_000, Math.round(n * 100) / 100);
}

export function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function sanitizePaymentRow(r: RentPeriodRow) {
  return {
    id: sanitizeId(r.id, 'OD'),
    label: clampStr(r.label, 100),
    dueDate: clampStr(r.dueDate, 20),
    amount: clampNum(r.amount),
    paidAmount: clampNum(r.paidAmount),
    paymentMethod: clampStr(r.paymentMethod ?? '', 30),
    paymentDate: clampStr(r.paymentDate ?? '', 20),
    note: clampStr(r.note ?? '', 300),
  };
}

export function buildPropertyPayload(prop: Property, ownerId: string, isCreate: boolean) {
  const type: PropertyType = VALID_PROP_TYPES.includes(prop.type) ? prop.type : 'Daire';
  const status: PropertyStatus = VALID_PROP_STATUS.includes(prop.status) ? prop.status : 'Boş';
  const base = {
    ownerId,
    name: clampStr(prop.name.trim() || 'Mülk', 100),
    type,
    address: clampStr(prop.address, 300),
    status,
    tenantName: clampStr(prop.tenantName, 150),
    tenantPhone: clampStr(prop.tenantPhone, 50),
    tenantIdNo: clampStr(prop.tenantIdNo, 50),
    leaseStart: clampStr(prop.leaseStart, 20),
    leaseEnd: clampStr(prop.leaseEnd, 20),
    monthlyRent: clampNum(prop.monthlyRent),
    deposit: clampNum(prop.deposit),
    tenantNote: clampStr(prop.tenantNote, 1000),
    payments: prop.payments.slice(0, 120).map(sanitizePaymentRow),
    fixtures: prop.fixtures.slice(0, 50).map((f) => ({
      id: sanitizeId(f.id, 'DMB'),
      name: clampStr(f.name, 120),
      quantity: Math.max(1, clampNum(f.quantity)),
      date: clampStr(f.date ?? '', 20),
      note: clampStr(f.note ?? '', 300),
    })),
    expenses: prop.expenses.slice(0, 100).map((e) => ({
      id: sanitizeId(e.id, 'MSR'),
      date: clampStr(e.date, 20),
      description: clampStr(e.description, 200),
      amount: clampNum(e.amount),
      note: clampStr(e.note ?? '', 300),
    })),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
}

export function buildNotePayload(note: PromissoryNote, ownerId: string, isCreate: boolean) {
  const status: NoteStatus = VALID_NOTE_STATUS.includes(note.status) ? note.status : 'Bekliyor';
  const base = {
    ownerId,
    propertyId: sanitizeId(note.propertyId, 'M'),
    tenantName: clampStr(note.tenantName, 150),
    serialNo: clampStr(note.serialNo.trim() || 'SN', 60),
    issueDate: clampStr(note.issueDate, 20),
    dueDate: clampStr(note.dueDate, 20),
    amount: clampNum(note.amount),
    status,
    note: clampStr(note.note ?? '', 500),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
}

export function buildFormerPayload(f: FormerTenant, ownerId: string, isCreate: boolean) {
  const base = {
    ownerId,
    propertyId: sanitizeId(f.propertyId, 'M'),
    propertyName: clampStr(f.propertyName.trim() || 'Mülk', 100),
    tenantName: clampStr(f.tenantName.trim() || 'Eski Kiracı', 150),
    tenantPhone: clampStr(f.tenantPhone, 50),
    tenantIdNo: clampStr(f.tenantIdNo, 50),
    leaseStart: clampStr(f.leaseStart, 20),
    vacatedDate: clampStr(f.vacatedDate, 20),
    monthlyRent: clampNum(f.monthlyRent),
    deposit: clampNum(f.deposit),
    totalAccrued: clampNum(f.totalAccrued),
    totalPaid: clampNum(f.totalPaid),
    remainingDebt: clampNum(f.remainingDebt),
    note: clampStr(f.note, 1000),
    paymentsSnapshot: f.paymentsSnapshot.slice(0, 120).map(sanitizePaymentRow),
    notesSnapshot: f.notesSnapshot.slice(0, 50).map((n) => ({
      id: sanitizeId(n.id, 'SNT'),
      propertyId: sanitizeId(n.propertyId, 'M'),
      tenantName: clampStr(n.tenantName, 150),
      serialNo: clampStr(n.serialNo, 60),
      issueDate: clampStr(n.issueDate, 20),
      dueDate: clampStr(n.dueDate, 20),
      amount: clampNum(n.amount),
      status: VALID_NOTE_STATUS.includes(n.status) ? n.status : 'Bekliyor',
      note: clampStr(n.note ?? '', 500),
    })),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const email = clampStr(user.email || 'kullanici@yerel.local', 200);
    const displayName = clampStr(user.displayName || '', 120);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      if (data.email !== email || data.displayName !== displayName) {
        await updateDoc(ref, {
          email,
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserState(
  uid: string,
  callbacks: {
    onProperties: (items: Property[]) => void;
    onNotes: (items: PromissoryNote[]) => void;
    onFormer: (items: FormerTenant[]) => void;
    onError: (err: Error) => void;
  }
): () => void {
  const propPath = `users/${uid}/properties`;
  const notePath = `users/${uid}/notes`;
  const formerPath = `users/${uid}/formerTenants`;

  const unsubProps = onSnapshot(
    query(collection(db, propPath), where('ownerId', '==', uid), limit(200)),
    (snap) => {
      const items: Property[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            type: (data.type as PropertyType) ?? 'Daire',
            address: String(data.address ?? ''),
            status: (data.status as PropertyStatus) ?? 'Boş',
            tenantName: String(data.tenantName ?? ''),
            tenantPhone: String(data.tenantPhone ?? ''),
            tenantIdNo: String(data.tenantIdNo ?? ''),
            leaseStart: String(data.leaseStart ?? ''),
            leaseEnd: String(data.leaseEnd ?? ''),
            monthlyRent: Number(data.monthlyRent ?? 0),
            deposit: Number(data.deposit ?? 0),
            tenantNote: String(data.tenantNote ?? ''),
            payments: Array.isArray(data.payments) ? (data.payments as RentPeriodRow[]) : [],
            fixtures: Array.isArray(data.fixtures) ? data.fixtures : [],
            expenses: Array.isArray(data.expenses) ? data.expenses : [],
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
      callbacks.onProperties(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, propPath);
      } catch (wrapped) {
        callbacks.onError(wrapped as Error);
      }
    }
  );

  const unsubNotes = onSnapshot(
    query(collection(db, notePath), where('ownerId', '==', uid), limit(500)),
    (snap) => {
      const items: PromissoryNote[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          propertyId: String(data.propertyId ?? ''),
          tenantName: String(data.tenantName ?? ''),
          serialNo: String(data.serialNo ?? ''),
          issueDate: String(data.issueDate ?? ''),
          dueDate: String(data.dueDate ?? ''),
          amount: Number(data.amount ?? 0),
          status: (data.status as NoteStatus) ?? 'Bekliyor',
          note: String(data.note ?? ''),
        };
      });
      callbacks.onNotes(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, notePath);
      } catch (wrapped) {
        callbacks.onError(wrapped as Error);
      }
    }
  );

  const unsubFormer = onSnapshot(
    query(collection(db, formerPath), where('ownerId', '==', uid), limit(200)),
    (snap) => {
      const items: FormerTenant[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            propertyId: String(data.propertyId ?? ''),
            propertyName: String(data.propertyName ?? ''),
            tenantName: String(data.tenantName ?? ''),
            tenantPhone: String(data.tenantPhone ?? ''),
            tenantIdNo: String(data.tenantIdNo ?? ''),
            leaseStart: String(data.leaseStart ?? ''),
            vacatedDate: String(data.vacatedDate ?? ''),
            monthlyRent: Number(data.monthlyRent ?? 0),
            deposit: Number(data.deposit ?? 0),
            totalAccrued: Number(data.totalAccrued ?? 0),
            totalPaid: Number(data.totalPaid ?? 0),
            remainingDebt: Number(data.remainingDebt ?? 0),
            note: String(data.note ?? ''),
            paymentsSnapshot: Array.isArray(data.paymentsSnapshot) ? data.paymentsSnapshot : [],
            notesSnapshot: Array.isArray(data.notesSnapshot) ? data.notesSnapshot : [],
          };
        })
        .sort((a, b) => b.vacatedDate.localeCompare(a.vacatedDate));
      callbacks.onFormer(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, formerPath);
      } catch (wrapped) {
        callbacks.onError(wrapped as Error);
      }
    }
  );

  return () => {
    unsubProps();
    unsubNotes();
    unsubFormer();
  };
}

export async function createPropertyCloud(uid: string, prop: Property): Promise<void> {
  const path = `users/${uid}/properties/${prop.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'properties', prop.id), buildPropertyPayload(prop, uid, true));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePropertyCloud(uid: string, prop: Property): Promise<void> {
  const path = `users/${uid}/properties/${prop.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'properties', prop.id), buildPropertyPayload(prop, uid, false));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePropertyCloud(
  uid: string,
  propertyId: string,
  noteIds: string[]
): Promise<void> {
  const path = `users/${uid}/properties/${propertyId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'properties', propertyId));
    for (const noteId of noteIds) {
      batch.delete(doc(db, 'users', uid, 'notes', noteId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createNoteCloud(uid: string, note: PromissoryNote): Promise<void> {
  const path = `users/${uid}/notes/${note.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notes', note.id), buildNotePayload(note, uid, true));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNoteStatusCloud(
  uid: string,
  noteId: string,
  status: NoteStatus
): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notes', noteId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNoteCloud(uid: string, noteId: string): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteFormerCloud(uid: string, formerId: string): Promise<void> {
  const path = `users/${uid}/formerTenants/${formerId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'formerTenants', formerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function vacatePropertyCloud(
  uid: string,
  resetProp: Property,
  archived: FormerTenant,
  noteIdsToRemove: string[]
): Promise<void> {
  const path = `users/${uid}/formerTenants/${archived.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'users', uid, 'formerTenants', archived.id),
      buildFormerPayload(archived, uid, true)
    );
    batch.update(
      doc(db, 'users', uid, 'properties', resetProp.id),
      buildPropertyPayload(resetProp, uid, false)
    );
    for (const noteId of noteIdsToRemove) {
      batch.delete(doc(db, 'users', uid, 'notes', noteId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Two-phase import (properties first, then notes & formerTenants) so Firestore rules
 * `exists()` check on note.propertyId passes reliably.
 */
export async function importStateToCloud(uid: string, source: AppState): Promise<void> {
  const basePath = `users/${uid}`;
  try {
    if (source.properties.length > 0) {
      const propBatch = writeBatch(db);
      for (const prop of source.properties) {
        const cleanProp = { ...prop, id: sanitizeId(prop.id, 'M') };
        propBatch.set(
          doc(db, 'users', uid, 'properties', cleanProp.id),
          buildPropertyPayload(cleanProp, uid, true)
        );
      }
      await propBatch.commit();
    }

    const validPropIds = new Set(source.properties.map((p) => sanitizeId(p.id, 'M')));
    const secondary = writeBatch(db);
    let hasSecondary = false;

    for (const note of source.notes) {
      const pId = sanitizeId(note.propertyId, 'M');
      if (!validPropIds.has(pId)) continue;
      const cleanId = sanitizeId(note.id, 'SNT');
      secondary.set(
        doc(db, 'users', uid, 'notes', cleanId),
        buildNotePayload({ ...note, id: cleanId, propertyId: pId }, uid, true)
      );
      hasSecondary = true;
    }

    for (const former of source.formerTenants) {
      const cleanId = sanitizeId(former.id, 'ESK');
      secondary.set(
        doc(db, 'users', uid, 'formerTenants', cleanId),
        buildFormerPayload({ ...former, id: cleanId }, uid, true)
      );
      hasSecondary = true;
    }

    if (hasSecondary) {
      await secondary.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, basePath);
  }
}

export interface AllowedUserRecord {
  email: string;
  note: string;
  addedBy: string;
  createdAtMs: number;
}

export async function checkUserAllowed(user: User): Promise<boolean> {
  const email = normalizeEmail(user.email);
  if (!isValidEmail(email)) return false;
  if (isAdminEmail(email)) return true;
  const path = `allowedUsers/${email}`;
  try {
    const snap = await getDoc(doc(db, 'allowedUsers', email));
    return snap.exists();
  } catch (error) {
    console.warn('Allowlist check denied for', path, error);
    return false;
  }
}

export function subscribeSelfAllowed(
  emailRaw: string,
  onAllowedChange: (allowed: boolean) => void
): () => void {
  const email = normalizeEmail(emailRaw);
  if (isAdminEmail(email)) {
    onAllowedChange(true);
    return () => {};
  }
  if (!isValidEmail(email)) {
    onAllowedChange(false);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'allowedUsers', email),
    (snap) => {
      onAllowedChange(snap.exists());
    },
    () => {
      onAllowedChange(false);
    }
  );
}

export function subscribeAllowedUsers(
  onUpdate: (items: AllowedUserRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'allowedUsers';
  return onSnapshot(
    query(collection(db, path), limit(100)),
    (snap) => {
      const items: AllowedUserRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            email: normalizeEmail(String(data.email ?? d.id)),
            note: sanitizeAccessNote(String(data.note ?? '')),
            addedBy: String(data.addedBy ?? ''),
            createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
          };
        })
        .sort((a, b) => a.email.localeCompare(b.email, 'tr'));
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function addAllowedUserCloud(
  adminUid: string,
  rawEmail: string,
  rawNote: string
): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    throw new Error('Geçerli bir e-posta adresi girin.');
  }
  if (isAdminEmail(email)) {
    throw new Error('Yönetici adresi zaten kalıcı olarak yetkilidir.');
  }
  const path = `allowedUsers/${email}`;
  try {
    await setDoc(doc(db, 'allowedUsers', email), {
      email,
      note: sanitizeAccessNote(rawNote),
      addedBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAllowedUserCloud(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email) || isAdminEmail(email)) return;
  const path = `allowedUsers/${email}`;
  try {
    await deleteDoc(doc(db, 'allowedUsers', email));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

