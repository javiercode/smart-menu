import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut as fbSignOut, 
  onAuthStateChanged as fbOnAuthStateChanged, 
  type User as FirebaseUser 
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc 
} from 'firebase/firestore';
import { auth as fbAuth, db as fbDb } from '../core/firebase/config';
import { MenuService } from './MenuService';
import type { UserProfile, Restaurant } from '../core/types';
import { getLocalDateString } from '../core/utils/dateUtils';

export interface IAuthService {
  signIn(email: string, password: string): Promise<UserProfile>;
  signUp(email: string, password: string, restaurantName: string, inviteCode: string): Promise<UserProfile>;
  /** Creates the restaurant of a signed-in account that has none. */
  completeRegistration(restaurantName: string, inviteCode: string): Promise<UserProfile>;
  signOut(): Promise<void>;
  /** `error` is set when there is a session but its profile could not be read. */
  onAuthStateChanged(callback: (user: UserProfile | null, error?: string) => void): () => void;
}

export const generateSlug = (name: string): string => {
  return name
    .toLowerCase()
    .normalize("NFD") // Remove accents/diacritics
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "") // Keep only alphanumeric, spaces, and hyphens
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-"); // Replace double hyphens
};

// ---------------------------------------------------------
// Seed initial B2B authorization codes if they do not exist
// ---------------------------------------------------------
export const seedAuthorizationCodes = async () => {
  if (!fbDb) return;
  try {
    const demoCodeRef = doc(fbDb, 'authorization_codes', 'DEMO-CODE-2026');
    const snap = await getDoc(demoCodeRef);
    if (!snap.exists()) {
      console.log('Seeding initial B2B authorization codes in Cloud Firestore...');
      const initialCodes = [
        'DEMO-CODE-2026',
        'SMART-INVITE-1',
        'SMART-INVITE-2',
        'SMART-INVITE-3',
        'SMART-INVITE-4'
      ];
      for (const code of initialCodes) {
        await setDoc(doc(fbDb, 'authorization_codes', code), {
          used: false,
          expirationDate: '2030-12-31'
        });
      }
    }
  } catch (error) {
    console.warn('Could not seed authorization codes (perhaps rules are restrictive yet):', error);
  }
};

// ---------------------------------------------------------
// Concrete Firebase Implementation
// ---------------------------------------------------------
class FirebaseAuthService implements IAuthService {
  constructor() {
    // Attempt seeding when instantiated
    seedAuthorizationCodes();
  }

  async signIn(email: string, password: string): Promise<UserProfile> {
    if (!fbAuth || !fbDb) throw new Error('Firebase no está inicializado.');
    
    const userCredential = await signInWithEmailAndPassword(fbAuth, email, password);
    const user = userCredential.user;
    
    // Fetch profile from Firestore
    const profileDoc = await getDoc(doc(fbDb, 'users', user.uid));
    if (profileDoc.exists()) {
      return profileDoc.data() as UserProfile;
    }
    
    // Fallback if document doesn't exist
    return {
      uid: user.uid,
      email: user.email || email,
      role: 'admin'
    };
  }

  /** Checks the invitation code and returns its document, to mark it as used at the end. */
  private async verifyInviteCode(inviteCode: string) {
    if (!fbDb) throw new Error('Firebase no está inicializado.');
    const codeRef = inviteCode.trim();
    if (!codeRef) {
      throw new Error('Se requiere un código de invitación para registrarse.');
    }
    const codeDocRef = doc(fbDb, 'authorization_codes', codeRef);
    const codeSnap = await getDoc(codeDocRef);
    if (!codeSnap.exists()) {
      throw new Error('Código de invitación inválido. Por favor contáctese con el administrador.');
    }
    const codeData = codeSnap.data();
    if (codeData.used) {
      throw new Error('Este código de invitación ya ha sido utilizado.');
    }
    const todayStr = getLocalDateString();
    if (codeData.expirationDate && codeData.expirationDate < todayStr) {
      throw new Error('Este código de invitación ha expirado.');
    }
    return codeDocRef;
  }

  private async generateUniqueSlug(restaurantName: string): Promise<string> {
    const baseSlug = generateSlug(restaurantName);
    if (!baseSlug) {
      throw new Error('El nombre del restaurante debe contener letras o números.');
    }
    let uniqueSlug = baseSlug;
    let counter = 1;
    while (await MenuService.getRestaurantBySlug(uniqueSlug)) {
      uniqueSlug = `${baseSlug}-${counter}`;
      counter++;
    }
    return uniqueSlug;
  }

  private async createRestaurant(user: FirebaseUser, name: string, slug: string): Promise<void> {
    if (!fbDb) throw new Error('Firebase no está inicializado.');
    const restaurantData: Restaurant = {
      id: `rest_${user.uid}`,
      slug,
      name,
      email: user.email || '',
      primaryColor: '#1976d2', // Default MUI blue
      secondaryColor: '#dc004e' // Default MUI pink
    };
    await setDoc(doc(fbDb, 'restaurants', restaurantData.id), restaurantData);
  }

  private async createProfile(user: FirebaseUser): Promise<UserProfile> {
    if (!fbDb) throw new Error('Firebase no está inicializado.');
    const profileData: UserProfile = {
      uid: user.uid,
      email: user.email || '',
      restaurantId: `rest_${user.uid}`,
      role: 'admin'
    };
    await setDoc(doc(fbDb, 'users', user.uid), profileData);
    return profileData;
  }

  async signUp(email: string, password: string, restaurantName: string, inviteCode: string): Promise<UserProfile> {
    if (!fbAuth || !fbDb) throw new Error('Firebase no está inicializado.');

    const codeDocRef = await this.verifyInviteCode(inviteCode);
    const slug = await this.generateUniqueSlug(restaurantName);
    const { user } = await createUserWithEmailAndPassword(fbAuth, email, password);
    await this.createRestaurant(user, restaurantName, slug);
    const profile = await this.createProfile(user);
    await setDoc(codeDocRef, { used: true }, { merge: true });
    return profile;
  }

  async completeRegistration(restaurantName: string, inviteCode: string): Promise<UserProfile> {
    const user = fbAuth?.currentUser;
    if (!user) throw new Error('Tu sesión ha expirado. Inicia sesión nuevamente.');

    const codeDocRef = await this.verifyInviteCode(inviteCode);
    // An interrupted sign-up may have created the restaurant already: link it, never overwrite it
    if (!(await MenuService.getRestaurant(`rest_${user.uid}`))) {
      await this.createRestaurant(user, restaurantName, await this.generateUniqueSlug(restaurantName));
    }
    const profile = await this.createProfile(user);
    await setDoc(codeDocRef, { used: true }, { merge: true });
    return profile;
  }

  async signOut(): Promise<void> {
    if (!fbAuth) throw new Error('Firebase no está inicializado.');
    await fbSignOut(fbAuth);
  }

  onAuthStateChanged(callback: (user: UserProfile | null, error?: string) => void): () => void {
    if (!fbAuth || !fbDb) {
      callback(null);
      return () => {};
    }
    
    return fbOnAuthStateChanged(fbAuth, async (user: FirebaseUser | null) => {
      if (user) {
        try {
          const profileDoc = await getDoc(doc(fbDb!, 'users', user.uid));
          if (profileDoc.exists()) {
            callback(profileDoc.data() as UserProfile);
          } else {
            callback({
              uid: user.uid,
              email: user.email || '',
              role: 'admin'
            });
          }
        } catch (error) {
          console.error('Error fetching user profile during auth state change:', error);
          // Not the same as having no profile: it must not lead to registering a new restaurant
          callback(null, 'No se pudo cargar tu perfil. Revisa tu conexión e inicia sesión nuevamente.');
        }
      } else {
        callback(null);
      }
    });
  }
}

export const AuthService: IAuthService = new FirebaseAuthService();
