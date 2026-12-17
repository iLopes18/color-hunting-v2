import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { WHEEL_COLOR_IDS, type WheelColor } from './lib/wheel';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface SpinRecord {
  id: string;
  participantName: string;
  color: WheelColor;
  createdAt: Date | null;
}

function generateValidSpinId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `spin_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function saveSpinRecord(
  rawName: string,
  color: WheelColor,
): Promise<string> {
  const participantName = rawName.trim().slice(0, 80);
  if (!participantName) {
    throw new Error('O nome da equipa ou pessoa é obrigatório.');
  }
  if (!WHEEL_COLOR_IDS.includes(color)) {
    throw new Error('Cor inválida.');
  }

  const spinId = generateValidSpinId();
  const path = `spins/${spinId}`;

  try {
    await setDoc(doc(db, 'spins', spinId), {
      participantName,
      color,
      createdAt: serverTimestamp(),
    });
    return spinId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapSnapshotDoc(id: string, data: Record<string, unknown>): SpinRecord {
  const rawTs = data.createdAt as Timestamp | undefined;
  const rawColor = String(data.color ?? 'red');
  const color: WheelColor = WHEEL_COLOR_IDS.includes(rawColor as WheelColor)
    ? (rawColor as WheelColor)
    : 'red';

  return {
    id,
    participantName: String(data.participantName ?? ''),
    color,
    createdAt: rawTs && typeof rawTs.toDate === 'function' ? rawTs.toDate() : null,
  };
}

export async function fetchSpinRecords(): Promise<SpinRecord[]> {
  const path = 'spins';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(500),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => mapSnapshotDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeSpinRecords(
  onData: (records: SpinRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'spins';
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(500),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs.map((d) => mapSnapshotDoc(d.id, d.data()));
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function deleteSpinRecord(spinId: string): Promise<void> {
  const path = `spins/${spinId}`;
  try {
    await deleteDoc(doc(db, 'spins', spinId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllSpinRecords(spinIds: string[]): Promise<void> {
  if (spinIds.length === 0) return;
  const path = 'spins';
  try {
    const chunkSize = 400;
    for (let i = 0; i < spinIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = spinIds.slice(i, i + chunkSize);
      for (const id of chunk) {
        batch.delete(doc(db, 'spins', id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
